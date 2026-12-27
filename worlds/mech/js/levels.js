/*
 * 《潮心防线》七颗星球，三十五关。
 *
 * 四十年前，归灯号从很远的地方回来，一路上留下七座灯站，每座里烧着一小片潮心。蚀只追潮心，
 * 灯亮着，它就围着灯转，四十年没有找到地球。现在灯一盏一盏地灭了。长明号带着夜航队出潮门，去把灯点回来。
 * 灯一亮，蚀就会来：所以每颗星球的首领都在点灯之后。
 * 每座灯站原来有一个守灯的人，是归灯号上自己留下来的船员。蚀说的话，都是从他们的日志里剪下来的。
 *
 * 敌人是一层一层加上来的：1-1 先是会飞的，最后一处是三台蚀役（搬运机，最弱的机甲兵），从这里教近战；1-2 第一台拿刀的（蚀刃）；1-3 锈蟹；1-4 盾鲎；2-1 蚀钉；2-2 塔盾（蚀盾）；2-3 蚀锤；3-1 狙击（蚀铳）；2-5 起是同级的蚀影。
 * 蚀役 / 蚀钉 / 蚀锤 是每关都有的机甲杂兵，成群围上来；K.camp 让战斗从一处废弃设施打到下一处，不总在原地。
 * 每关 = 若干阶段（生成器）。失败后从当前阶段重来。K = 编排工具（missions.js + stages.js）。
 */
import { POI, mate } from "./poi.js";

export const WORLDS = [
  { id: "sea", w: 1, name: "澄海", en: "CLEAR SEA", lamp: "一号灯", keeper: "何渡", sub: "没有陆地，只有水和石头", haz: "雷暴", boss: "巨锚" },
  { id: "dunes", w: 2, name: "赤漠", en: "RED WASTE", lamp: "二号灯", keeper: "苏黎", sub: "两颗太阳，一堵沙墙", haz: "沙卷", boss: "蚀影" },
  { id: "lava", w: 3, name: "熔原", en: "CINDER PLAIN", lamp: "三号灯", keeper: "段铁山", sub: "石柱之间流着岩浆", haz: "喷发", boss: "掘星者" },
  { id: "crystal", w: 4, name: "晶雾", en: "CRYSTAL FOG", lamp: "四号灯", keeper: "林听", sub: "雾里的水晶会响", haz: "共振", boss: "蚀影 · 燧" },
  { id: "ice", w: 5, name: "寒渊", en: "COLD DEEP", lamp: "五号灯", keeper: "裴寒", sub: "冰下面有东西在游", haz: "寒潮", boss: "潜蛟" },
  { id: "wreck", w: 6, name: "铁坟", en: "IRON GRAVE", lamp: "六号灯", keeper: "顾望", sub: "护航舰队沉在这里", haz: "坠落", boss: "掘星者 · 复" },
  { id: "rift", w: 7, name: "归墟", en: "THE HOLLOW", lamp: "七号灯", keeper: "", sub: "碎掉的星球，黑掉的太阳", haz: "重力井", boss: "归墟" },
];

/** 主页右上角的通讯：按正在打的那颗星球换；第 8 组是七盏灯全亮之后 */
export const HUBSAY = [
  [["xi", "前面那颗星球没有陆地。灯站是海上唯一站着的东西。"], ["deng", "何渡的日志我看过。他从不写自己，只写浪有多高。"], ["ran", "脚下是水，推进别停。一停就往下沉。"], ["ji", "雷暴有规律。地上先亮，再响。看见亮就走。"]],
  [["xi", "两颗太阳，每样东西都有两个影子。别打错了。"], ["deng", "苏黎给这颗星球画了一本地图，每块石头都有名字。"], ["ran", "沙墙跑得比人快。别跟它比腿，变形。"], ["ji", "那台黑的，动作和我们一样。像照镜子。"]],
  [["ran", "段铁山修的机器，四十年了还在转。这才叫手艺。"], ["xi", "地缝发红，就是下一口要喷了。别站在上面。"], ["deng", "段铁山脾气比岩浆大。他骂过的人，都还活着。"], ["ji", "石柱能挡炮。烧红的那几根，别靠。"]],
  [["xi", "雾里雷达不准。听声音，水晶会先响。"], ["deng", "林听留下来，是想听见地球。她听了很多年。"], ["ran", "雾里那台，扛的炮和我一样。我可不喜欢这个。"], ["ji", "雾越浓，越别直着飞。"]],
  [["xi", "寒潮一来，机体会慢下来。站到热泉口边上去。"], ["deng", "裴寒的日志大半是数字。最后一页也是。"], ["ran", "冰下面有东西在游。比长明号的吊臂还长。"], ["ji", "冰面反光。先看影子，再看它。"]],
  [["deng", "那支舰队出发的时候，我在码头上。四百一十二个人。"], ["xi", "残骸一直在往下掉。听见响，别抬头，先走。"], ["ran", "我拆过船。没拆过这么大的，也不想拆。"], ["ji", "雷达上全是铁。跟着红框打。"]],
  [["xi", "这里的地是碎的。重力井会拽人，绕着边走。"], ["deng", "第七座灯站没有人守。到了你们就知道了。"], ["ran", "最后一盏了。打完回来，我请吃饭。"], ["ji", "它会很快。我也是。"]],
  [["xi", "七盏灯连成一条线了。归灯号在那头，一直在回话。"], ["ran", "灯都亮着，路也认得了。再跑一趟？"], ["ji", "深渊难度，它们在等我们。"], ["deng", "四十年了。路是亮的，回来吃饭。"]],
];

const [LX, , LZ] = POI.lamp;
const RAW = [
  // ———————————————— 一 · 澄海 ————————————————
  {
    title: "起潮", en: "RISING TIDE", type: "扫荡", place: "一号灯站外沿", time: "05:40", threat: 1, par: 205, foes: ["jelly", "ray", "yi"],
    text: ["长明号第一次开出潮门。海图上写着：前方七座灯站，四十年前由归灯号点亮。", "第一座在澄海。三天前，它灭了。", "灯站周围的巡逻机、测绘机全都自己飞起来了，排着队往灯底下去。先把它们拦住。"],
    goals: ["拦住机群", "打下剪鳐", "打倒蚀役"],
    stages: [
      function* (K) { K.tut("move"); K.heat(8, 0); K.pack(8, "front"); K.say("xi", "落点确认。正面有一群，别站着，动起来！"); K.goal("拦住机群", "一枪一架，推进能直接撞碎"); yield 5; K.tut("aim"); K.spawn("jelly", 3, { w: 1.4 }); yield* K.kills(26, "拦住机群"); K.heat(11, 0.7); K.say("deng", "听声音，是炮。有东西在远处朝我们开火。"); K.say("xi", "红圈是落点！炮弹追着你打，一直跑就追不上。"); K.spawn("jelly", 3, { w: 1.6 }); yield 5; K.spawn("jelly", 3, { a: 0.8 }); K.goal("穿过炮火", "把天上的哨母清掉"); yield* K.clear(1); K.pack(8, "back"); yield* K.clear(); },
      function* (K) { K.heal(0.3); K.goal("打下剪鳐", "水面上出现红线，就是它要俯冲，横着闪"); K.tut("mis"); K.heat(9, 0.5); K.say("xi", "上面有大的，剪鳐！它绕着你飞，导弹能咬住它。"); K.spawn("ray", 2, { w: 1.6 }); yield 8; K.pack(8, "back"); K.spawn("jelly", 3, { a: 2.4 }); yield* K.clear(1); K.heal(0.25); K.goal("最后一批", "带头的那台不一样"); K.say("deng", "带头那台，眼睛的颜色不对。小心点。"); K.heat(12, 0.8); K.spawn("ray", 1, { elite: true }); K.spawn("jelly", 4, { a: -1.2 }); yield 6; K.pack(8, "sky"); yield* K.clear(); K.cool(); K.heal(0.25); },
      function* (K) { K.heat(4, 0); K.say("xi", "还有几个信号，贴着水面，不会飞。过去看看。"); yield* K.camp("查看废弃设施", "有东西趴在旁边", [["yi", 3]], { on: function* () { K.tut("melee"); K.goal("打倒蚀役", "刀举起来就要砍，闪开再还手"); K.say("ran", "会走路的！那是灯站搬货的机器，怎么拎着刀？"); } }); K.calm(); yield* K.talk([["xi", "拆开看过了。它的控制舱里没有程序，只有一个信号，一直在重复。"], ["deng", "什么信号？"], ["xi", "听不懂。不过它每重复一次，就朝灯站偏一度。"]]); },
    ],
    after: [["ran", "它们大老远跑来，就为了一盏灯？"], ["deng", "你们不知道灯里烧的是什么。"]],
  },
  {
    title: "信使", en: "THE COURIER", type: "追击", place: "石林水道", time: "07:12", threat: 1, par: 290, foes: ["ray", "jelly", "wing", "blade", "yi"],
    text: ["灯站的灯座是空的，灯芯被人拆走了。拆得很干净。", "两架剪鳐带着灯芯的碎片往外海飞。它们飞得很快，变形才追得上。"],
    goals: ["追上第一架信使", "打倒蚀刃", "追上第二架信使"],
    stages: [
      function* (K) { K.goal("追上信使", "它在往外海逃"); K.heat(6, 0.3); K.tut("jet"); K.say("xi", "它掉头跑了！变形，飞过去追！"); const ok = yield* K.chase("信使", [[70, -190], [-90, -290], [-270, -220], [-330, -40], [-220, 110], [-30, 150], [150, 60], [230, -130], [330, -290]], { hpK: 1.2 }); K.cool(); yield 0.8; if (ok) K.prize(K.G.pl.p, 0); K.say("xi", ok ? "拿到一片。还有一架，在云里。" : "跑掉了。没关系，还有一架带着更大的那片。"); yield 3; },
      function* (K) { K.heat(3, 0); yield* K.camp("循着信号过去", "碎片是从那里拆下来的", [["yi", 3]]); K.heal(0.2); K.goal("打倒蚀刃", "地上出现红线就横着闪；它砍空了，上去还它一刀"); K.say("xi", "等等，有脚步声。……是灯站自己的守卫机，手里拎着拆船刀。"); yield 1.6; K.spawn("blade", 1, { d: 95 }); yield 3.4; K.tut("melee"); K.say("ji", "它横着刀挡枪。别光开枪，等它砍空，上去砍它。"); yield* K.clear(0, 100); K.heal(0.25); K.say("deng", "那是归灯号留给何渡看门的。……一共三台。"); yield 2.2; K.spawn("blade", 2, { w: 1.2, d: 100 }); yield 5; K.spawn("yi", 3, { a: 2.2 }); yield* K.clear(0, 110); K.cool(); K.say("xi", "灯座上的切口，和这把刀对得上。灯芯是它拆的。"); yield 2.6; K.heal(0.35); },
      function* (K) { K.goal("追上第二架信使", "它知道你会来，会绕着石柱飞"); K.heat(8, 0.5); K.pack(6, "sky"); K.spawn("wing", 2, { a: 2.8, d: 280 }); K.G.later(5, () => K.G.mode === "play" && K.say(mate(K.G), "后面！有战机咬住你了！甩开它，咬回去！")); const ok = yield* K.chase("信使", [[-60, 150], [-240, 200], [-380, 60], [-300, -140], [-120, -260], [100, -330], [300, -230], [390, -20], [250, 160], [60, 60], [-140, -80]], { hpK: 1.9 }); K.cool(); yield 1; yield* K.talk(ok ? [["xi", "拿回来了。只有指甲盖那么大一片，温度计却顶到头了。"], ["zhi", "像心跳。"], ["deng", "……就是心跳。"]] : [["xi", "跑了。不过海面上还漂着些碎的，我标出来。"], ["deng", "够了。灯芯认得自己，凑一凑就能亮。"]]); },
    ],
    after: [["ji", "它为什么要拆，不直接砸？"], ["xi", "它要的不是灯灭。它要里面那一片。"]],
  },
  {
    title: "孤机", en: "TWO ENGINES", type: "据守", place: "灯站发电机组", time: "11:30", threat: 2, par: 210, unlock: "charge", foes: ["jelly", "urchin", "crab", "ray", "blade", "yi"],
    text: ["灯站靠两台发电机供电，四十年没停过。第一任守灯人何渡，每天给它们擦一遍油。", "蚀现在冲着发电机来。至少保住一台，灯才点得起来。"],
    goals: ["守住发电机"],
    stages: [
      function* (K) {
        K.tut("charge"); K.goal("守住发电机", "哪根光柱变红，就去救哪台"); yield* K.talk([["xi", "两台都还在转。它们一轮一轮地来。"]]);
        const n = yield* K.guard([[-70, 40, "发电机 一"], [95, 20, "发电机 二"]], { need: 1, hp: 4200, waves: [
          (A) => { K.heat(8, 0.2); K.spawn("yi", 3, { at: [-190, 60], r: 26, goal: A[0] }); K.spawn("jelly", 3, { at: [200, 60], r: 40, goal: A[1] }); },
          (A) => { K.heat(10, 0.5); K.say("xi", "水下有大家伙，锈蟹！它一趴低就是要冲过来。"); K.G.later(7, () => K.G.mode === "play" && K.say("deng", "没人打它的时候，你站旁边，它自己会修。")); K.spawn("crab", 1, { at: [210, -40], goal: A[1] }); K.spawn("urchin", 5, { at: [-180, 120], r: 30, goal: A[0] }); K.spawn("ray", 2, { at: [-40, 230], r: 50, y: 45 }); },
          (A) => { K.heat(12, 0.8); K.say(mate(K.G), "我在后面，数到三，趴下。"); K.support(mate(K.G), 4); K.spawn("crab", 1, { at: [-200, 20], goal: A[0] }); K.spawn("yi", 3, { at: [-170, -40], r: 24, goal: A[0] }); K.spawn("jelly", 3, { at: [210, 60], r: 40, goal: A[1] }); K.spawn("urchin", 5, { at: [20, 230], r: 40, goal: A[1] }); },
          (A) => { K.heat(13, 0.8); K.say("xi", "还有一轮！带头那台很硬！"); K.spawn("crab", 1, { at: [-210, 60], goal: A[0], elite: true }); K.spawn("blade", 1, { at: [190, 60], goal: A[1] }); K.spawn("ray", 3, { at: [0, 240], r: 50, y: 45 }); K.spawn("yi", 3, { at: [-180, -60], r: 26, goal: A[0] }); } ] });
        yield* K.talk(n > 1 ? [["xi", "两台都保住了。"], ["deng", "老何要是知道，能高兴一晚上。"]] : [["xi", "剩一台。够用。"], ["deng", "够用。那时候他也只剩一台。"]]);
      },
    ],
    after: [["xi", "日志里翻到一段，何渡写的。「第四千天。这片海里没有鱼。我还是每天放钩，总得有件事是等出来的。」"], ["ran", "……四千天。"]],
  },
  {
    title: "雷潮", en: "THUNDER TIDE", type: "打捞", place: "雷区浅滩", time: "15:05", threat: 2, par: 190, unlock: "skill", foes: ["ray", "limu", "urchin", "jelly", "blade", "yi"],
    text: ["灯芯碎成几片，散在雷区里。每一片都招雷。", "地上亮起白圈就离开。闪电不认人，蚀站进去也一样挨劈。"],
    goals: ["找回灯芯碎片", "冲出雷区"],
    stages: [
      function* (K) { K.tut("skill"); K.hazard("storm", 1); K.heat(8, 0); K.say("xi", "雷是冲着碎片来的。拿了就走，别停。"); yield* K.salvage("找回灯芯碎片", "core", K.scatter(5, 120, 400, 10), { name: "灯芯碎片", on: (g) => { if (g === 1) K.spawn("yi", 3, { w: 1.6 }); if (g === 2) { K.say("deng", "拿稳了。别用手直接碰。"); K.spawn("urchin", 5, { w: 2.4, d: 100 }); } if (g === 3) { K.spawn("ray", 3, { a: 0.8 }); K.pack(7, "back"); } if (g === 4) { K.spawn("blade", 1, { a: -0.6, d: 80 }); K.spawn("yi", 2, { a: 0.6 }); } } }); yield* K.clear(1, 40); },
      function* (K) { K.heal(0.3); K.hazard("storm", 1.4); K.heat(10, 0.4); K.goal("清掉堵路的", "盾鲎正面打不穿，绕到背后"); K.say("xi", "出口被堵了。前面是盾鲎，正面装甲太厚，绕过去打背上的炉心。"); K.spawn("limu", 1, { d: 95 }); K.spawn("yi", 3, { w: 2.2 }); yield* K.clear(); K.calm(); K.cool(); yield* K.talk([["xi", "五片都在，拼得上。"], ["deng", "拼好它，灯就能亮。灯一亮，这片海里所有的蚀都会往这边来。"], ["zhi", "那就让它们来。"]]); },
    ],
    after: [["ran", "点了灯会把它们全招来，那还点？"], ["deng", "它们围着灯转，就不会去别的地方。"]],
  },
  {
    title: "一号灯", en: "LAMP ONE", type: "灯站", boss: 1, place: "一号灯站", time: "19:20", threat: 3, par: 200, start: [30, 190, 0.34], foes: ["jelly", "crab", "urchin", "wing", "blade", "yi"],
    text: ["灯芯装回去了。站到灯站脚下，机体里的潮心会替它点火。", "点火需要一会儿。这一会儿里，它们会来。"],
    goals: ["重启一号灯", "击败巨锚"],
    stages: [
      function* (K) { K.heat(9, 0.3); yield* K.relight("一号灯", { T: 13, mid: () => { K.spawn("yi", 4, { a: 1.4 }); K.spawn("blade", 1, { a: 2.6, w: 0.9, d: 90 }); K.pack(7, "back"); K.say("xi", "一半了。它们过来了，别离开圈子太久！"); } }); yield* K.talk([["deng", "……亮了。四十年了，还是这个颜色。"]]); yield* K.clear(1, 40); K.cool(); },
      function* (K) { K.G.music("boss"); K.heal(1, ""); K.say("xi", "海面在抬。底下那台，比刚才的锈蟹大两圈。"); yield 2.4; yield* K.king("crab", "巨锚", { sig: 1, k: 2.1, hpK: 10, sub: "一号灯站的深水采矿机", goal: ["击败巨锚", "它趴低就是要冲，举钳就是要砸"], heat: [7, 0.4], on: (p) => { K.heal(0.2); if (p === 1) { K.spawn("crab", 1, { a: 1.6 }); K.spawn("yi", 3, { w: 3 }); K.say("xi", "它在叫别的机器来！"); } else { K.spawn("jelly", 4, { a: -1.4 }); K.pack(8, "sea"); K.support(mate(K.G), 3); } } }); K.G.music("calm"); yield* K.talk([["shi", "……没有……鱼……"], ["ran", "谁？谁在说话？"], ["xi", "不是无线电。所有频道，同时。"], ["deng", "那是老何的声音。"]]); },
    ],
    after: [["xi", "它把日志里的字拆开，再拼起来说话。"], ["zhi", "它想说什么？"], ["xi", "不知道。它现在只会说：没有鱼。"]],
  },
  // ———————————————— 二 · 赤漠 ————————————————
  {
    title: "落日线", en: "SUNSET LINE", type: "竞速", place: "沙墙前沿", time: "13:15", threat: 2, par: 260, start: [-300, -230, 0.9], foes: ["urchin", "jelly", "limu", "wing", "blade", "yi", "ding"],
    text: ["二号灯在一堵沙墙后面。沙墙一小时推进四十公里，被它盖住就什么都看不见了。", "沿着旧路标跑过去，每过一个，长明号就能多替你压住一会儿风。"],
    goals: ["赶在沙墙前面", "清掉埋伏"],
    stages: [
      function* (K) { K.hazard("dust", 0.8); K.heat(7, 0.6); K.say("xi", "沙墙在你背后，别回头看，跑！变形也行。"); yield* K.race("赶在沙墙前面", [[-190, -120], [-90, -230], [70, -150], [180, -250], [330, -140], [260, 30], [120, 120]], { T: 30, add: 13, why: "被沙墙追上了", at: { 1: () => K.pack(8, "front"), 3: () => { K.spawn("yi", 4, { d: 100 }); K.say(mate(K.G), "左边有东西埋在沙里，绕开！"); }, 5: () => K.pack(9, "back") } }); K.say("xi", "过来了！沙墙停在外面了。"); },
      function* (K) { K.hazard("dust", 0.6); K.heal(0.35); K.goal("清掉埋伏", "它们早就等在这里"); K.heat(10, 0.6); K.spawn("limu", 1, { d: 90 }); K.spawn("yi", 3, { a: 1.2 }); yield 9; K.spawn("ding", 2, { a: 2.6 }); K.spawn("wing", 2, { a: 0.5 }); K.say("ji", "后排那两台在打钉子。先过去砍掉。"); yield* K.clear(); K.heal(0.3); yield* K.camp("端掉它们的窝", "剩下的都躲在那里", [["yi", 3], ["ding", 2]]); K.cool(); yield* K.talk([["xi", "二号灯的守灯人叫苏黎。她在这里立了三座供氧塔。"], ["ran", "一个人要三座？"], ["xi", "日志里写了：「一座就够我喘气。可万一有人来呢。」"]]); },
    ],
    after: [["ji", "来过人吗？"], ["xi", "没有。四十年，我们是第一批。"]],
  },
  {
    title: "供氧塔", en: "THREE TOWERS", type: "据守", place: "东侧供氧站", time: "15:40", threat: 2, par: 180, start: [235, 15, 1.57], unlock: "guard", foes: ["jelly", "crab", "urchin", "ray", "shield", "blade", "yi", "ding"],
    text: ["三座供氧塔还在转。灯站点火要抽掉它们存了四十年的氧。", "敌人会直接冲着塔去。守住它们，至少保住两座。"],
    goals: ["守住供氧塔", "追回滤芯"],
    stages: [
      function* (K) {
        K.tut("guard"); yield* K.talk([["xi", "三座塔都在转。它们从沙里来，分三轮。"], ["ran", "一个人守三座？行，跑快点就行。"]]);
        yield* K.guard(POI.pumps.map(([x, z], i) => [x, z, "供氧塔 " + "一二三"[i]]), { fixed: 1, need: 2, label: "守住供氧塔", tmax: 80, waves: [
          (P) => { K.heat(9, 0.35); K.say("xi", "第一轮冲着一号和二号塔！看光柱，变红的那座先去救！"); K.spawn("urchin", 6, { at: [390, -80], r: 30, goal: P[0] }); K.spawn("yi", 3, { at: [390, 10], r: 26, goal: P[1] }); },
          (P) => { K.heat(11, 0.6); K.say("xi", "第二轮，南北两头同时来！守一号和三号！"); K.spawn("crab", 1, { at: [385, -110], goal: P[0] }); K.spawn("blade", 1, { at: [365, 130], goal: P[2] }); K.spawn("ding", 2, { at: [395, 120], r: 24, goal: P[2] }); K.spawn("ray", 3, { at: [430, 20], r: 60, y: 45 }); },
          (P) => { K.heat(13, 0.9); K.say(mate(K.G), "我在后面，数到三，趴下。"); K.support(mate(K.G), 4); K.spawn("shield", 1, { at: [365, 10], goal: P[1] }); K.spawn("crab", 1, { at: [395, 30], goal: P[1] }); K.G.later(4.5, () => K.G.mode === "play" && K.say("xi", "举着塔盾的那台，正面打不动！绕到侧面，或者把盾砍碎。")); K.spawn("urchin", 6, { at: [410, 40], r: 45, goal: P[1], gap: 0.5 }); K.spawn("ray", 3, { at: [430, -60], r: 60, y: 48 }); K.spawn("yi", 3, { at: [400, 90], r: 26, goal: P[2] }); } ] });
      },
      function* (K) { K.heal(0.4); K.goal("追回滤芯", "信使叼走了滤芯"); K.heat(10, 0.8); K.say("xi", "滤芯被叼走了！没有它，塔撑不过今晚。追！"); const ok = yield* K.chase("信使", [[250, -170], [120, -280], [-70, -230], [-170, -80], [-60, 60], [90, 170], [270, 210], [390, 80], [420, -120]], { hpK: 1.9 }); K.cool(); yield 1.2; yield* K.talk(ok ? [["xi", "拿回来了。塔还在转。"], ["deng", "它知道哪里疼就往哪里打。机器不会这么想。"]] : [["xi", "跑掉了。我用备用的先顶上。"], ["deng", "它知道哪里疼就往哪里打。机器不会这么想。"]]); },
    ],
    after: [["xi", "塔底下的门开着。里面有三张床，铺好的，没人睡过。"]],
  },
  {
    title: "沙下", en: "UNDER THE SAND", type: "拆巢", place: "台地背风面", time: "17:25", threat: 3, par: 365, unlock: "finisher", foes: ["jelly", "urchin", "crab", "limu", "blade", "yi", "ding", "chui"],
    text: ["沙子底下长出了四个巢。蚀把散落的零件叼回来，在里面拼成新的机器。", "巢不拆，增援就不会停。"],
    goals: ["拆掉四个蚀巢"],
    stages: [
      function* (K) { K.tut("finisher"); K.hazard("dust", 1); K.heat(8, 0.4); K.say("xi", "红光就是巢。巢里会不停地往外爬东西，先近后远。"); const F = K.scatter(4, 140, 400, 16).map((q) => K.G.spawn("nest", q.x, 0, q.z, 0)); yield* K.raze("拆掉蚀巢", F, { gap: 11, waves: [() => K.spawn("yi", 4, { w: 2 }), () => K.spawn("blade", 2, { d: 95, w: 1 }), () => K.spawn("ding", 3, { a: 1.5 }), () => K.spawn("limu", 1, { d: 100 }), () => K.spawn("urchin", 6, { a: 2.6, d: 100 })], on: (d, n) => { K.heal(0.25); if (n === 3) { K.spawn("chui", 1, { d: 90 }); K.say("ran", "那个两只锤子的，地上一红就跳！"); } if (n === 2) K.say("deng", "看见里面拼的是什么了吗？……像是半条胳膊。"); if (n === 1) { K.support(mate(K.G), 4); K.say(mate(K.G), "剩一个，我压住这边，你去！"); } } }); yield* K.clear(1, 50); K.cool(); K.calm(); yield* K.talk([["xi", "巢里那些零件，是照着我们的机体拼的。"], ["ran", "它在造我们？"], ["zhi", "它在学我们。"]]); },
    ],
    after: [["xi", "还有一件事。四个巢里，两个是空的。"], ["ji", "拼好的那两台，走了。"]],
  },
  {
    title: "第三张床", en: "THE THIRD BED", type: "护送", place: "供氧站至二号灯", time: "20:10", threat: 3, par: 220, start: [230, -40, 0], foes: ["urchin", "crab", "jelly", "ray", "wing", "blade", "shield", "yi"],
    text: ["点灯要用的氧，装在一条四十年前的运输艇上。它只会走一条路，走得很慢。", "把它送到二号灯脚下。它坏了，这盏灯就点不起来了。"],
    goals: ["护送运氧艇"],
    stages: [
      function* (K) { K.hazard("dust", 0.6); K.heat(7, 0.3); K.say("xi", "它认得路，就是胆子小。你在旁边，它才肯走。"); yield* K.escort("运氧艇", [[240, 10], [210, -140], [60, -190], [-90, -80], [-60, 90], [LX - 10, LZ - 50]], { label: "护送运氧艇", to: "二号灯", hp: 5600, sp: 19, at: [
        [0.08, (S) => { K.spawn("yi", 3, { at: [S.p.x - 100, S.p.z + 40], r: 24, goal: S }); }], [0.28, (S) => { K.heat(9, 0.5); K.spawn("crab", 1, { at: [S.p.x + 110, S.p.z + 30], goal: S }); K.spawn("jelly", 3, { at: [S.p.x, S.p.z + 120], r: 30, goal: S }); K.say(mate(K.G), "右边有大的！"); }], [0.5, (S) => { K.spawn("ray", 2, { a: 0.6 }); K.spawn("blade", 2, { at: [S.p.x + 20, S.p.z + 110], r: 26, goal: S }); }], [0.72, (S) => { K.heat(11, 0.6); K.spawn("wing", 2, { a: 0.4 }); K.spawn("shield", 1, { at: [S.p.x - 100, S.p.z], goal: S }); K.support(mate(K.G), 3); }], [0.9, (S) => K.spawn("yi", 4, { at: [S.p.x, S.p.z + 90], r: 36, goal: S })]] }); K.say("xi", "到了！接管子，三十秒。"); K.goal("清掉追兵", "别让它们靠近运氧艇"); yield* K.clear(1, 50); K.cool(); K.calm(); yield* K.talk([["deng", "苏黎上船那年二十六。她说第三张床是给我留的。"], ["zhi", "你没去。"], ["deng", "我没去。"]]); },
    ],
    after: [["deng", "归灯号上每个留下来的人，都是自己举的手。"]],
  },
  {
    title: "二号灯", en: "LAMP TWO", type: "灯站", boss: 1, place: "二号灯站", time: "21:48", threat: 3, par: 200, start: [30, 190, 0.34], foes: ["jelly", "urchin", "limu", "rival", "blade", "shield", "yi"],
    text: ["氧已经灌进灯座了。点火吧。", "阿汐在赤漠上空听到一个很熟的信号。是我们自己机体的识别码。"],
    goals: ["重启二号灯", "击败蚀影"],
    stages: [
      function* (K) { K.hazard("dust", 0.7); K.heat(10, 0.5); yield* K.relight("二号灯", { T: 14, mid: () => { K.spawn("shield", 1, { d: 85 }); K.spawn("yi", 4, { a: 2.4, w: 1.4 }); K.pack(8, "front"); } }); yield* K.clear(1, 40); K.cool(); K.calm(); },
      function* (K) { K.heal(1, ""); K.G.music("boss"); K.say("xi", "还有一个反应，很快。识别码是……「澜」？"); yield 3.2; yield* K.rival("lan", { sig: 1, hpK: 2, intro: ["蚀影", "照着「澜」拼出来的机体"], goal: ["击败蚀影", "它会冲刺、会连斩、会变成飞机，和你一样"] }); K.G.music("calm"); yield* K.talk([["ran", "它连出刀都一样。"], ["xi", "驾驶舱打开了。里面是空的，座椅上摆着一只供氧面罩。"], ["shi", "……万一……有人……来呢……"], ["zhi", "它在念苏黎的日志。"]]); },
    ],
    after: [["xi", "两盏了。海图上那条线，开始像一条路。"], ["deng", "本来就是一条路。回家的路。"]],
  },
  // ———————————————— 三 · 熔原 ————————————————
  {
    title: "火线", en: "FIRELINE", type: "突围", place: "岩柱外环", time: "09:30", threat: 3, par: 195, start: [-240, -260, 0.75], unlock: "awaken", foes: ["jelly", "crab", "urchin", "wing", "gunner", "blade", "yi", "ding", "chui"],
    text: ["三号灯在火山口后面。蚀把整片高地都架上了炮。", "没有绕开的路。冲过去。"],
    goals: ["冲过炮击区", "拿下高地"],
    stages: [
      function* (K) { K.tut("awaken"); K.hazard("jets", 0.7); K.goal("冲过炮击区", "别停，一口气冲过去"); K.say("ran", "整片高地都在朝你开火！跑！"); K.pack(8, "back"); const P = [[-120, -190], [30, -240], [150, -140], [222, -40]]; for (let i = 0; i < 4; i++) { const q = K.spot(P[i][0], P[i][1], 16); yield* K.run(q.x, q.z, 24, "突破口", 13 + i, 1.6 + i * 0.25); if (i === 1) { K.heal(0.25); K.say("xi", "一半了，别回头！"); K.spawn("wing", 2, { a: 0.3 }); } if (i === 2) K.pack(10, "front"); } K.heal(0.25); },
      function* (K) { K.hazard("jets", 0.8); K.heat(11, 0.8); K.goal("拿下高地", "炮就架在这里"); K.spawn("gunner", 2, { w: 1.6, d: 120 }); K.say("ji", "红线是狙击。它最怕贴身，追上去，一刀就倒。"); yield 6; K.spawn("blade", 1, { a: 1.2, d: 90 }); K.spawn("yi", 4, { w: 3 }); yield* K.clear(1); K.heal(0.25); K.pack(9, "back"); yield* K.camp("压过去", "炮阵后面还有一处", [["chui", 1], ["ding", 2], ["yi", 2]], { on: function* () { K.say("ran", "锤子我来挡！……好吧，你来挡。"); } }); K.cool(); yield* K.talk([["deng", "三号灯的段铁山，归灯号的轮机长。脾气比岩浆还大。"], ["xi", "他的日志只有一种内容：骂机器。每天骂，骂了三十年。"]]); },
    ],
    after: [["ran", "我喜欢这个人。"]],
  },
  {
    title: "缚潮塔", en: "TIDE BINDERS", type: "拆除", place: "岩浆河两岸", time: "12:44", threat: 3, par: 335, start: [-60, -230, 0.3], foes: ["pylon", "crab", "urchin", "jelly", "limu", "shield", "gunner", "yi", "ding", "chui"],
    text: ["河两岸立起了几座塔，光束会锁定你。光束停下不动的那一刻，就是它要开火了。", "塔底下还有巢。先拆哪个，你来定。"],
    goals: ["拆掉塔和巢"],
    stages: [
      function* (K) { const G = K.G; K.hazard("jets", 0.7); K.heat(9, 0.5); K.say("xi", "花瓣张开的时候打镜头。合着的时候打不动。"); const A = [["pylon", -180, -90], ["nest", -330, 130], ["pylon", 170, 90], ["nest", 320, -130], ["pylon", 40, 300]].map(([t, x, z]) => { const q = K.spot(x, z, 15); return G.spawn(t, q.x, 0, q.z, 0); }); yield* K.raze("拆掉塔和巢", A, { gap: 12, waves: [() => K.spawn("yi", 4, { w: 2 }), () => { K.spawn("shield", 1, { d: 90 }); K.spawn("gunner", 1, { a: 0.6, d: 130 }); }, () => K.spawn("limu", 1, { d: 95 }), () => K.spawn("ding", 3, { a: -1 }), () => K.spawn("chui", 1, { elite: true })], on: (d, n) => { K.heal(0.2); if (n === 3) K.say(mate(G), "河对岸那座在瞄我，你快点。"); if (n === 1) K.support(mate(G), 5); } }); yield* K.clear(1, 50); K.cool(); K.calm(); yield* K.talk([["xi", "塔底下压着一台报废的采矿机。没有蚀，就是普通的机器。"], ["ran", "它身上有字。「小四，左履带第三次修。段。」"]]); },
    ],
    after: [["deng", "他给每台机器都起了名字。二十六台。"]],
  },
  {
    title: "冷却阀", en: "COOLING VALVES", type: "占领", place: "三号灯冷却管线", time: "15:18", threat: 3, par: 340, start: [0, -62, 0], foes: ["crab", "jelly", "urchin", "ray", "limu", "blade", "yi", "ding", "chui"],
    text: ["三号灯的灯座太烫了，一点火就会熔掉。段铁山修了三个冷却阀，把火山的热引走。", "每打开一个，地面就会安静一点。"],
    goals: ["打开三个冷却阀"],
    stages: [
      function* (K) { const G = K.G; K.hazard("jets", 1.5); K.heat(9, 0.4); K.goal("打开冷却阀", "站进光圈，直到进度充满。圈里有敌人时进度会停"); K.say("xi", "喷得最凶的时候别硬站，退出来再进去，进度掉得很慢。");
        const P = [[-230, 80], [210, 190], [80, -310]], N = ["冷却阀 一", "冷却阀 二", "冷却阀 三"], M = [() => { K.spawn("yi", 4, { w: 3 }); }, () => { K.spawn("blade", 2, { w: 2, d: 90 }); K.pack(8, "back"); }, () => { K.spawn("chui", 1, { d: 90 }); K.spawn("ding", 3, { w: 2 }); K.support(mate(G), 4); }];
        for (let i = 0; i < 3; i++) { yield* K.capture(N[i], P[i][0], P[i][1], { kind: "valve", T: 11 + i, mid: M[i] }); K.hazard("jets", [1, 0.6, 0.3][i]); K.heal(0.25); if (i === 0) K.say("xi", "压力下来了，喷口少了一半。"); if (i === 1) { K.say("deng", "阀门上缠着布。他怕后来的人烫手。"); K.heat(11, 0.6); } yield* K.clear(2, 30); }
        yield* K.clear(0, 50); K.cool(); K.calm(); yield* K.talk([["xi", "三个都开了，灯座降到安全线以下。"], ["xi", "火山口里有东西在动。很大。"]]); },
    ],
    after: [["deng", "二十六台机器，最大的那台叫老大。"], ["deng", "段铁山教过它一件事：天黑了，就朝着灯走。"]],
  },
  {
    title: "猎单", en: "THE LIST", type: "猎杀", place: "碎柱平原", time: "17:50", threat: 4, par: 305, start: [0, -62, 0], foes: ["crab", "limu", "ray", "pylon", "jelly", "urchin", "blade", "yi", "ding"],
    text: ["熔原上有四台被蚀占得最深的机器。它们不排队，自己找猎物。", "阿汐给它们起了代号，列了一张单子。每划掉一个，都能拆出好东西。"],
    goals: ["划掉单子上的四个名字"],
    stages: [
      function* (K) { K.hazard("jets", 0.6); K.heat(7, 0.4); K.say("xi", "单子发过去了。先打哪台都行，别一次惹两台。"); const F = [K.wanted("limu", "铁砧", -330, 70, { hpK: 1.2 }), K.wanted("crab", "断钳", 320, 110, { hpK: 1.4 }), K.wanted("ray", "剃刀", 90, 370, { hpK: 2.2 }), K.wanted("pylon", "独眼", 130, -350, { hpK: 1.2 })]; yield* K.raze("猎单", F, { gap: 14, waves: [() => K.spawn("yi", 4, { w: 2 }), () => K.spawn("ding", 3, { a: 1 }), () => K.pack(9, "back"), () => K.spawn("blade", 2, { a: 2.4, w: 1, d: 95 })], on: (d, n) => { K.heal(0.35, "拆下可用零件：装甲修复"); K.prize(K.G.pl.p, d % 2 ? 1 : 0); if (n === 2) K.say(mate(K.G), "两个了？给我也留一个。"); if (n === 1) K.heat(10, 0.7); } }); K.cool(); K.calm(); yield* K.clear(1, 40); yield* K.talk([["xi", "名字都划掉了。四台身上都刻着字，段铁山起的名。"], ["ran", "他给它们起名，我们给它们划名。"], ["zhi", "……走吧。"]]); },
    ],
    after: [["ji", "以后我的机体坏了，也有人在上面刻字吗？"], ["ran", "我给你刻。刻丑一点。"]],
  },
  {
    title: "掘星者", en: "THE EXCAVATOR", type: "灯站", boss: 1, place: "三号灯站", time: "20:02", threat: 4, par: 330, start: [30, 190, 0.34], foes: ["jelly", "crab", "limu", "urchin", "boss", "shield", "blade", "yi"],
    text: ["段铁山的最后一台机器，老大，高二十七米。他死后它停在火山口里，等人来叫它。", "蚀先到了。灯一亮，它就会朝灯走过来。"],
    goals: ["重启三号灯", "击毁掘星者"],
    stages: [
      function* (K) { K.hazard("jets", 0.5); K.heat(10, 0.6); yield* K.relight("三号灯", { T: 14, mid: () => { K.spawn("shield", 1, { d: 90 }); K.spawn("yi", 4, { a: 2.2, w: 1.4 }); K.pack(9, "back"); } }); yield* K.clear(1, 40); K.cool(); K.calm(); yield* K.talk([["deng", "脚底下在震。它看见灯了。"]]); },
      function* (K) { K.G.music("boss"); K.heal(1, ""); yield* K.boss("boss", 20, 40, { heat: [9, 0.45], hpK: 2.2, name: "掘星者" }); },
      function* (K) { K.G.music("calm"); yield 0.8; yield* K.talk([["shi", "……天黑了……朝着……灯……"], ["ran", "它不是来打我们的。它是来找灯的。"], ["deng", "……回来。都先回来。"]]); },
    ],
    after: [["xi", "它的铲斗里有东西。一把椅子，焊死的，朝着灯站的方向。"], ["deng", "他晚年走不动了，就坐在它上面看灯。"]],
  },
  // ———————————————— 四 · 晶雾 ————————————————
  {
    title: "回声", en: "ECHO", type: "打捞", place: "水晶林入口", time: "03:20", threat: 3, par: 255, start: [-120, -200, 0.5], foes: ["ray", "jelly", "urchin", "crab", "blade", "yi", "ding", "chui"],
    text: ["林听留在晶雾，是为了听地球。她把录音机挂满了整片林子。", "水晶会把声音放大几千倍，每隔一会儿就震出一圈光浪。跳起来，或者飞起来。"],
    goals: ["找回六台录音机"],
    stages: [
      function* (K) { K.hazard("pulse", 0.9); K.heat(8, 0.2); K.say("xi", "雾很大。跟着光柱走，每台录音机里都可能有东西。"); const S = ["第一年。今天听见地球在播天气。晴。", "第三年。有个孩子在唱歌，唱错了两句，我替他改过来。", "第五年。信号越来越小了。我把天线又加高了一截。", "第九年。今天没有声音。可能是我这边坏了。", "第九年。不是我这边坏了。", "第三十年。我自己唱给林子听。它记得住。"]; yield* K.salvage("找回录音机", "box", K.scatter(6, 110, 400, 10), { name: "录音机", on: (g, n) => { K.G.say("xi", S[g - 1], 4.2); if (g === 1) K.spawn("yi", 3, {}); if (g === 2) K.spawn("urchin", 5, { w: 2.6, d: 100 }); if (g === 3) { K.spawn("ding", 2, { a: 1 }); K.spawn("yi", 2, {}); K.heat(10, 0.4); } if (g === 4) K.spawn("chui", 1, { a: -1 }); if (g === 5) { K.spawn("blade", 2, { w: 1.8, d: 90 }); K.pack(8, "back"); } } }); K.goal("清掉追来的", "声音把它们引过来了"); yield* K.clear(0, 70); K.cool(); K.calm(); yield* K.talk([["ran", "第九年……那年地球上怎么了？"], ["deng", "那年电网全灭了。不是没人说话，是话传不出来。"]]); },
    ],
    after: [["ji", "没人告诉她。"], ["deng", "没人能告诉她。"]],
  },
  {
    title: "中继塔", en: "THE LISTENERS", type: "占领", place: "西侧高地", time: "04:35", threat: 3, par: 350, start: [-225, -240, -0.48], foes: ["jelly", "crab", "ray", "limu", "pylon", "urchin", "shield", "gunner", "yi", "ding", "chui"],
    text: ["三座中继塔，四十年来只朝一个方向：地球。", "把它们转回来，对准晶雾，就能找到蚀藏在哪里。"],
    goals: ["重启三座中继塔"],
    stages: [
      function* (K) { const [a] = POI.relays; K.hazard("pulse", 0.6); K.heat(8, 0.4); K.goal("重启中继塔", "站进光圈，直到进度充满"); K.say("xi", "站在塔下，剩下的我来。"); yield* K.capture("中继塔 一", a[0], a[1], { fixed: 1, T: 10, mid: () => { K.spawn("ray", 2, {}); K.spawn("yi", 4, { at: a, r: 60 }); } }); yield* K.clear(1, 50); K.cool(); yield* K.talk([["xi", "一号塔上线。有回音了，很深。"]]); },
      function* (K) { const G = K.G, [, b] = POI.relays; K.hazard("pulse", 0.6); K.heal(0.3); K.heat(11, 0.7); K.pack(8, "back"); const f = G.spawn("pylon", b[0] + 8, 0, b[1] - 62, 0); K.say(mate(G), "看见那座塔了吗？它一直在盯着你。"); yield* K.raze("拔掉缚潮塔", [f], { gap: 4, waves: [() => K.spawn("shield", 1, { at: b, r: 34 })] }); K.goal("重启中继塔", "圈里有敌人时进度会停"); yield* K.capture("中继塔 二", b[0], b[1], { fixed: 1, T: 12, mid: () => { K.spawn("limu", 1, { d: 90 }); K.spawn("ding", 3, { w: 2.4 }); } }); yield* K.clear(1, 50); K.cool(); yield* K.talk([["shi", "……晴……今天……晴……"], ["xi", "它在播天气。四十年前的天气。"]]); },
      function* (K) { const G = K.G, [, , c] = POI.relays; K.hazard("pulse", 0.7); K.heal(0.35); G.spawn("pylon", c[0] - 62, 0, c[1] + 6, 0); G.spawn("pylon", c[0] + 34, 0, c[1] - 66, 0); K.heat(12, 0.9); K.pack(8, "back"); K.goal("最后一座", "两座缚潮塔交叉封锁"); yield* K.capture("中继塔 三", c[0], c[1], { fixed: 1, T: 14, mid: () => { K.support(mate(G, 1), 4); K.spawn("chui", 1, { at: c, r: 60 }); K.spawn("gunner", 2, { at: c, r: 90 }); K.spawn("yi", 3, { at: c, r: 66 }); } }); yield* K.clear(0, 80); K.cool(); K.calm(); yield* K.talk([["xi", "三座塔都转过来了。蚀的信号有规律，每一段都一样长。"], ["xi", "像在点名。零，一，二……一直数到四十。"], ["deng", "…………"]]); },
    ],
    after: [["zhi", "老灯，你知道它在数什么。"], ["deng", "……等灯都亮了，我告诉你。"]],
  },
  {
    title: "棱镜", en: "PRISM", type: "拆除", place: "水晶林深处", time: "06:10", threat: 4, par: 325, start: [0, -230, 0], foes: ["pylon", "ray", "crab", "jelly", "limu", "blade", "gunner", "yi", "ding", "chui"],
    text: ["四座缚潮塔围成一圈，光束在水晶之间来回折。圈子中间就是四号灯的线路。", "水晶能挡光束。躲在后面，等它停下来。"],
    goals: ["拆掉四座缚潮塔"],
    stages: [
      function* (K) { const G = K.G; K.hazard("pulse", 1); K.heat(10, 0.5); K.say("xi", "它们轮流开火，中间有空档。一座一座来。"); const F = [[-200, -100], [210, -80], [230, 260], [-230, 250]].map(([x, z]) => { const q = K.spot(x, z, 13); return G.spawn("pylon", q.x, 0, q.z, 0); }); yield* K.raze("拆掉缚潮塔", F, { gap: 9, waves: [() => K.spawn("yi", 4, {}), () => K.spawn("blade", 2, { w: 1.6, d: 95 }), () => { K.spawn("ding", 3, { a: 1.2 }); K.spawn("gunner", 1, { d: 130 }); }, () => K.spawn("limu", 2, { w: 2, d: 100 }), () => { K.spawn("chui", 1, { a: 2 }); K.spawn("yi", 3, { a: 1.6 }); }], on: (d, n) => { K.heal(0.25); if (n === 3) K.say(mate(G), "一座下去了，光路断了一条！"); if (n === 2) { K.support(mate(G), 5); K.heat(12, 0.8); } if (n === 1) K.say("shi", "……别……关……我还在……听……"); } }); yield* K.clear(1, 60); K.cool(); K.calm(); yield* K.talk([["ran", "它刚才那句，听着像真的。"], ["xi", "是真的。那是林听最后一天说的。"]]); },
    ],
    after: [["ji", "她说给谁听的？"], ["xi", "录音机没关。大概是说给我们听的。"]],
  },
  {
    title: "雾上", en: "ABOVE THE FOG", type: "空战", place: "晶雾上空", time: "08:00", threat: 4, par: 210, start: [0, -62, 0], foes: ["wing", "ray", "jelly", "pylon"],
    text: ["雾顶上是蚀的航道。它们把从各处拆来的零件往归墟运。", "变形升空，把这条线切断。"],
    goals: ["切断航道", "追上运输机"],
    stages: [
      function* (K) { K.tut("jet"); K.goal("夺下天空", "变形升空，把蚀翼打下来"); K.say("ji", "雾上面很干净。我喜欢这里。"); K.heat(6, 0.2); K.spawn("wing", 3, { w: 1.4 }); yield 6; yield* K.clear(1, 80); K.spawn("wing", 3, { a: 2.6 }); K.say("xi", "六点钟方向又来三架！"); yield* K.clear(1, 80); K.heal(0.35); K.spawn("wing", 4, { a: 1 }); K.spawn("ray", 2, { elite: true, a: -0.6 }); K.support(mate(K.G), 3); yield* K.clear(1, 90); K.heal(0.3); },
      function* (K) { K.goal("追上运输机", "它装得满，飞得慢，但是很硬"); K.heat(8, 0.6); K.pack(8, "sky"); const ok = yield* K.chase("运输机", [[-160, -120], [-320, 40], [-240, 240], [-20, 300], [200, 230], [360, 60], [280, -190], [40, -310], [-200, -300], [-380, -120]], { hpK: 2.6 }); K.cool(); yield 1; if (ok) { K.prize(K.G.pl.p, 1); yield* K.talk([["xi", "货舱里全是机体零件。编号从零一到三九，每样都差一点。"], ["zhi", "差一点什么？"], ["xi", "差一颗能让它动起来的东西。"]]); } else yield* K.talk([["xi", "让它钻进潮门了。不过航线我记下来了。"], ["deng", "归墟。果然是那里。"]]); },
    ],
    after: [["deng", "那地方四十年前还有个名字。后来没人叫了。"]],
  },
  {
    title: "四号灯", en: "LAMP FOUR", type: "灯站", boss: 1, place: "四号灯站", time: "10:26", threat: 4, par: 240, start: [30, 190, 0.34], foes: ["jelly", "ray", "limu", "urchin", "rival.sui", "shield", "gunner", "yi"],
    text: ["四号灯只有巴掌大，藏在一整块水晶里。它亮的时候，整片林子都会响。", "蚀影又来了一台。这回走得很慢，每一步都很重。"],
    goals: ["重启四号灯", "击败蚀影 · 燧"],
    stages: [
      function* (K) { K.hazard("pulse", 0.7); K.heat(11, 0.6); yield* K.relight("四号灯", { T: 15, mid: () => { K.spawn("gunner", 2, { w: 1.4, d: 125 }); K.spawn("shield", 1, { d: 90 }); K.spawn("yi", 3, { a: 2.4 }); K.pack(9, "back"); } }); yield* K.clear(1, 40); K.cool(); K.calm(); yield* K.talk([["xi", "你们听。整片林子在唱歌。"], ["deng", "她改过来的那两句。"]]); },
      function* (K) { K.heal(1, ""); K.G.music("boss"); K.say("ran", "雾里那个大块头……那是我的机体！"); yield 2.4; yield* K.rival("sui", { sig: 1, hpK: 1.75, intro: ["蚀影 · 燧", "雾里走出来的重炮机"], goal: ["击败蚀影 · 燧", "炮火很重，贴上去打，或者从天上打"] }); K.G.music("calm"); yield 0.8; yield* K.talk([["ran", "它挨打的时候往前站。……我也这样。"], ["xi", "它学得越来越像了。每打一次，就更像人一点。"]]); },
    ],
    after: [["xi", "四盏了。地球那边传来消息，灯台港的人在港口数星星，说今晚多了四颗。"]],
  },
  // ———————————————— 五 · 寒渊 ————————————————
  {
    title: "寒潮", en: "COLD SNAP", type: "死守", place: "冰原热泉区", time: "00:15", threat: 4, par: 320, start: [0, -62, 0], foes: ["urchin", "ray", "jelly", "crab", "limu", "blade", "shield", "yi", "ding", "chui"],
    text: ["寒渊的风一来，装甲会从外往里冻。只有热泉口旁边是暖和的。", "裴寒把热泉口一个一个凿出来，凿了十一年。在下一班支援到之前，撑住。"],
    goals: ["撑到支援赶来"],
    stages: [
      function* (K) { K.vents(4, 50, 150); K.hazard("cold", 1); K.heat(9, 0.4); K.say("xi", "记住热泉口的位置。寒潮一来，马上过去。"); yield* K.survive("撑到支援赶来", 115, [() => K.spawn("yi", 4, { w: 2 }), () => K.spawn("ray", 2, {}), () => { K.spawn("chui", 1, { d: 90 }); K.spawn("ding", 2, { a: 1.4 }); }, () => { K.heat(11, 0.6); K.spawn("limu", 1, { d: 95 }); }, () => { K.heal(0.2); K.spawn("ray", 2, { a: 2.4 }); K.spawn("yi", 3, {}); }, () => { K.spawn("shield", 1, { d: 90 }); K.spawn("blade", 2, { a: 2.6, w: 1, d: 95 }); }, () => K.pack(10, "back")], { every: 15 }); K.say(mate(K.G), "到了到了！让开，这边交给我。"); K.support(mate(K.G), 6); yield 2.5; K.goal("清掉剩下的", "支援到了，反击"); yield* K.clear(1, 45); K.cool(); K.calm(); yield* K.talk([["ji", "……好冷。"], ["ran", "你机舱里有暖气。"], ["ji", "看着就冷。"]]); },
    ],
    after: [["xi", "裴寒的日志大半是数字：深度，水温，又深了一米。"], ["xi", "最后一页写着：「今天有东西顶了一下我的管子。它暖和吗？」"]],
  },
  {
    title: "热井", en: "HEAT WELLS", type: "据守", place: "双井口", time: "02:40", threat: 4, par: 310, start: [0, -62, 0], foes: ["crab", "urchin", "ray", "limu", "jelly", "blade", "shield", "yi", "ding", "chui"],
    text: ["两口热井连着五号灯。井停了，灯座会冻裂。", "寒潮会来。井口旁边是暖和的，敌人也知道。"],
    goals: ["守住热井"],
    stages: [
      function* (K) { const Q = [[-80, 40], [100, 50]].map(([x, z]) => K.spot(x, z, 14)); K.G.haz.heatAt(Q); K.hazard("cold", 0.9); yield* K.talk([["xi", "两口井都还热着。守住它们，自己也别冻着。"]]);
        yield* K.guard([[Q[0].x, Q[0].z, "热井 一"], [Q[1].x, Q[1].z, "热井 二"]], { need: 1, hp: 5200, waves: [
          (A) => { K.heat(10, 0.4); K.spawn("yi", 4, { at: [-190, 60], r: 28, goal: A[0] }); K.spawn("ray", 2, {}); },
          (A) => { K.heat(11, 0.6); K.spawn("crab", 1, { at: [220, 60], goal: A[1] }); K.spawn("blade", 1, { at: [190, 90], goal: A[1] }); K.spawn("ding", 3, { at: [-60, 210], r: 34, goal: A[0] }); },
          (A) => { K.heat(12, 0.8); K.say("xi", "北面和东面一起来了！"); K.spawn("limu", 1, { at: [210, 80], goal: A[1] }); K.spawn("chui", 1, { at: [0, 210], r: 20, goal: A[0] }); K.spawn("ray", 3, { at: [100, 240], r: 40, y: 45 }); K.support(mate(K.G), 4); },
          (A) => { K.heat(13, 0.9); K.say("deng", "最后一轮了。撑住。"); K.spawn("shield", 1, { at: [-190, 60], goal: A[0] }); K.spawn("blade", 2, { at: [-180, 20], r: 26, goal: A[0] }); K.spawn("crab", 1, { at: [220, 20], goal: A[1], elite: true }); K.spawn("yi", 3, { at: [60, 210], r: 30, goal: A[1] }); } ] });
        K.calm(); yield* K.talk([["xi", "井保住了。声呐上有个影子，很长，绕着井口转了一圈，走了。"], ["ji", "多长？"], ["xi", "……屏幕放不下。"]]); },
    ],
    after: [["deng", "裴寒往冰下送过一根加热管，一百米。后来那根管子不见了。"]],
  },
  {
    title: "裂冰", en: "BROKEN ICE", type: "竞速", place: "冰河主道", time: "04:18", threat: 4, par: 280, start: [-300, 60, 1.6], foes: ["ray", "urchin", "wing", "jelly", "crab", "blade", "gunner", "yi", "ding", "chui"],
    text: ["冰面在裂。沿着冰河主道冲过去，抢在它们前面，把航标一个个点亮。", "路上有暖和的地方，不多。"],
    goals: ["点亮航标", "击退追兵"],
    stages: [
      function* (K) { K.vents(3, 90, 220); K.hazard("cold", 0.7); K.heat(9, 0.7); K.say("xi", "冰撑不了多久，快！"); yield* K.race("点亮航标", [[-200, 130], [-90, 30], [40, 120], [180, 200], [300, 90], [230, -70], [90, -170], [-60, -210]], { T: 32, add: 12, why: "冰面塌了", at: { 1: () => K.pack(8, "front"), 2: () => K.spawn("ray", 2, {}), 4: () => { K.spawn("wing", 2, { a: 0.4 }); K.say(mate(K.G), "头顶有人！"); }, 6: () => { K.pack(10, "back"); K.spawn("yi", 3, { d: 95 }); } } }); },
      function* (K) { K.heal(0.35); K.vents(2, 40, 110, [K.G.pl.p.x, K.G.pl.p.z]); K.hazard("cold", 0.8); K.goal("击退追兵", "航标亮了，它们沿着光找过来"); K.heat(12, 0.8); K.spawn("ray", 3, { elite: true }); K.spawn("yi", 4, { w: 2 }); yield 9; K.spawn("blade", 2, { a: 1.2, w: 1, d: 95 }); K.spawn("gunner", 1, { a: 0.2, d: 130 }); K.spawn("wing", 2, { a: -1 }); yield* K.clear(1, 80); K.heal(0.3); yield* K.camp("追到冰面上的窝点", "它们从那里出来", [["chui", 1], ["yi", 3], ["ding", 2]]); K.cool(); K.calm(); yield* K.talk([["xi", "航标全亮了。冰下那个影子，也跟着光在走。"]]); },
    ],
    after: [["ran", "它是不是……以为裴寒还在？"], ["deng", "别替它想。想多了下不去手。"]],
  },
  {
    title: "飞痕", en: "CONTRAIL", type: "空战", place: "寒渊高空", time: "06:52", threat: 5, par: 250, start: [-120, -200, 0.4], foes: ["wing", "ray", "urchin", "rival.ting"],
    text: ["天上有一道飞痕，转弯的角度和白霁一模一样。", "白霁说：我去。长明号说：不许一个人去。"],
    goals: ["赢下空战", "击败蚀影 · 霆"],
    stages: [
      function* (K) { K.goal("赢下空战", "先清掉它的护航"); K.heat(6, 0.4); K.say("ji", "它在画我的八字。画得太圆了。"); K.spawn("wing", 4, { w: 1.4 }); yield 6; yield* K.clear(1, 90); K.heal(0.3); K.spawn("wing", 3, { a: 2.6 }); K.spawn("ray", 2, { elite: true, a: 0.6 }); K.support(mate(K.G), 3); yield* K.clear(1, 80); K.cool(); K.heal(0.4); },
      function* (K) { K.heal(0.7, ""); K.G.music("boss"); K.say("ji", "有人在用我的飞法。真难看。"); yield 2; yield* K.rival("ting", { hpK: 1.75, elite: true, intro: ["蚀影 · 霆", "最快的那一台，也被学去了"], goal: ["击败蚀影 · 霆", "它快，但是很脆，用导弹逼它躲"] }); K.G.music("calm"); yield* K.talk([["ji", "它最后那个转弯，比我的好。"], ["xi", "……你记下来了？"], ["ji", "记下来了。明天练。"]]); },
    ],
    after: [["zhi", "它学我们，我们也学它。"], ["xi", "那最后谁会变成谁？"], ["zhi", "我们会犹豫。它不会。"]],
  },
  {
    title: "五号灯", en: "LAMP FIVE", type: "灯站", boss: 1, place: "五号灯站", time: "09:33", threat: 5, par: 370, music: "boss", start: [30, 190, 0.34], foes: ["ray", "urchin", "jelly", "crab", "eel", "blade", "yi"],
    text: ["裴寒送下去的加热管，一百米长，在冰下活了过来，绕着这座灯转了很多年。", "它潜下去的时候，看水面的泡沫；它张嘴的时候，打它的喉咙；身上鼓起来的冷却罐也能打爆。"],
    goals: ["重启五号灯", "击沉潜蛟"],
    stages: [
      function* (K) { K.G.haz.heatAt([{ x: LX, z: LZ }]); K.hazard("cold", 0.7); K.heat(11, 0.6); K.say("xi", "灯站脚下是暖的，站在圈里就不怕寒潮。"); yield* K.relight("五号灯", { T: 16, mid: () => { K.spawn("yi", 4, {}); K.spawn("blade", 2, { a: 2, w: 1, d: 95 }); K.pack(9, "back"); } }); yield* K.clear(1, 40); K.cool(); K.calm(); yield* K.talk([["xi", "冰在响。它从西南边过来了，朝着灯。"]]); },
      function* (K) { K.heal(1, ""); yield* K.boss("eel", -210, -330, { hpK: 1.05, arena: POI.serpent, heat: [6, 0.25] }); },
      function* (K) { K.G.music("calm"); yield* K.talk([["shi", "……暖和……吗……"], ["zhi", "…………"], ["ran", "别回答它。"], ["zhi", "我没有要回答。"]]); },
    ],
    after: [["xi", "五盏了。零件运往归墟的航道已经断了三条。"], ["deng", "它急了。急了就会出错。人也一样。"]],
  },
  // ———————————————— 六 · 铁坟 ————————————————
  {
    title: "坠舰带", en: "FALLING HULLS", type: "竞速", place: "护航舰队残骸带", time: "22:05", threat: 4, par: 380, start: [-320, -120, 1.2], foes: ["urchin", "jelly", "wing", "crab", "limu", "blade", "shield", "yi", "ding", "chui"],
    text: ["四十年前，一支护航舰队在这里替归灯号挡住了追兵。四百一十二个人，没有一艘船回来。", "残骸还在往下掉。看见红圈就跑。"],
    goals: ["穿过残骸带", "清出落脚点"],
    stages: [
      function* (K) { K.hazard("debris", 1); K.heat(8, 0.7); K.say("xi", "头顶在掉东西！沿着路标走，那些地方上面是空的。"); yield* K.race("穿过残骸带", [[-220, -40], [-110, 60], [-20, -80], [90, -160], [210, -90], [280, 60], [150, 130]], { T: 30, add: 13, why: "被困在残骸带里了", at: { 1: () => K.pack(8, "front"), 3: () => { K.spawn("yi", 4, { d: 100 }); K.say("deng", "那艘断成两截的，是「守岁」号。"); }, 5: () => { K.pack(10, "back"); K.spawn("wing", 2, { a: 0.3 }); } } }); },
      function* (K) { K.hazard("debris", 0.7); K.heal(0.35); K.heat(11, 0.8); K.goal("清出落脚点", "它们在拆船"); K.spawn("blade", 2, { w: 1.6, d: 95 }); K.spawn("shield", 1, { a: -0.9, d: 100 }); K.spawn("limu", 1, { a: 1.2, d: 100 }); yield 9; K.spawn("yi", 4, { a: 2.6 }); K.spawn("ding", 2, { a: -1 }); yield* K.clear(); K.heal(0.3); yield* K.camp("赶走拆船的", "它们在拆最近的那一处", [["chui", 2], ["yi", 3]]); K.cool(); K.calm(); yield* K.talk([["xi", "六号灯的守灯人叫顾望。他不是归灯号的人，他是护航舰队的。"], ["deng", "唯一活下来的那个。"]]); },
    ],
    after: [["xi", "追兵。日志里写的是「追兵」。"], ["zhi", "谁会追一艘去探路的船？"], ["deng", "…………"]],
  },
  {
    title: "四百一十二", en: "FOUR HUNDRED TWELVE", type: "打捞", place: "旗舰「守岁」残骸", time: "23:30", threat: 4, par: 225, start: [0, -200, 3.14], foes: ["crab", "ray", "urchin", "jelly", "limu", "blade", "gunner", "yi", "ding", "chui"],
    text: ["顾望用六年时间，把四百一十二个名字刻在装甲板上，立在舰队中间。", "蚀正在拆这些板子去做零件。把它们找回来。"],
    goals: ["找回六块铭牌"],
    stages: [
      function* (K) { K.hazard("debris", 0.8); K.heat(9, 0.4); K.say("xi", "六块铭牌，散在残骸里。它们也在找。"); const S = ["「望海」号，七十一人。", "「灯市」号，六十六人。", "「守岁」号，九十四人。他把自己的船刻得最小。", "「春汛」号，五十八人。最小的十九岁。", "「不归」号，七十人。这名字是出发那天抽签抽的。", "「小满」号，五十三人。……最后还有一行空着，没刻名字。"]; yield* K.salvage("找回铭牌", "plate", K.scatter(6, 100, 360, 10, [0, -80]), { name: "铭牌", on: (g) => { K.G.say("xi", S[g - 1], 4); if (g === 1) K.spawn("yi", 4, {}); if (g === 2) K.spawn("ray", 3, {}); if (g === 3) { K.spawn("ding", 3, { w: 2.2 }); K.spawn("chui", 1, { d: 90 }); K.heat(11, 0.6); } if (g === 4) K.spawn("limu", 1, { d: 100 }); if (g === 5) { K.spawn("blade", 2, { w: 2, d: 95, elite: true }); K.spawn("gunner", 1, { d: 130 }); K.pack(9, "back"); } } }); K.goal("清掉拆船的", "一台都别放走"); yield* K.clear(0, 80); K.cool(); K.calm(); yield* K.talk([["ran", "空着的那一行，是留给谁的？"], ["deng", "他自己。"], ["ji", "那我们刻上。"]]); },
    ],
    after: [["deng", "四百一十三。"]],
  },
  {
    title: "护盾塔", en: "SHIELD TOWERS", type: "拆除", place: "蚀的外壳", time: "01:12", threat: 5, par: 320, start: [0, -200, 3.14], foes: ["pylon", "crab", "limu", "jelly", "wing", "urchin", "shield", "gunner", "blade", "yi", "ding", "chui"],
    text: ["蚀把战舰的脊骨拼成了一座壳，扣在六号灯的线路上。四座缚潮塔给它供着护盾。", "把塔拆了，壳自己会塌。"],
    goals: ["摧毁四座缚潮塔"],
    stages: [
      function* (K) { const G = K.G; K.hazard("debris", 0.6); K.heat(13, 1); K.pack(9, "front"); K.say("ran", "我的妈呀，那么大一个。"); const T = [[-92, -262], [96, -268], [-150, -345], [150, -350]].map(([x, z]) => G.spawn("pylon", x, 0, z, 0)); yield* K.raze("摧毁缚潮塔", T, { gap: 8, waves: [() => K.spawn("wing", 3), () => { K.spawn("shield", 1, { elite: true, d: 95 }); K.spawn("gunner", 2, { w: 1.6, d: 130 }); }, () => K.spawn("limu", 2, { w: 2, d: 100 }), () => K.spawn("yi", 5, { w: 3 }), () => K.spawn("ding", 3), () => K.spawn("wing", 3), () => { K.spawn("chui", 1, { d: 90 }); K.spawn("blade", 1, { d: 95 }); }], on: (d, n) => { K.heal(0.28); if (n === 3) K.say("xi", "护盾在掉！继续！"); if (n === 2) { K.say(mate(G), "左右都是，我替你压住一边！"); K.support(mate(G), 5); } if (n === 1) K.say("shi", "……不要……拆……我的……船……"); } }); yield* K.clear(1, 60); K.cool(); K.calm(); yield* K.talk([["xi", "壳塌了。灯的线路露出来了。"], ["ran", "它刚才说「我的船」。"], ["deng", "那是顾望的话。别听。"]]); },
    ],
    after: [["zhi", "老灯，你每次都说别听。"], ["deng", "因为我听了四十年。"]],
  },
  {
    title: "归队", en: "ROLL CALL", type: "护送", place: "舰队中轴", time: "02:44", threat: 5, par: 380, start: [-60, -230, 0.2], foes: ["crab", "urchin", "ray", "wing", "limu", "rival", "blade", "shield", "yi", "chui"],
    text: ["六块铭牌都装上了运输艇，要送回舰队中间，立在六号灯底下。", "蚀影在附近。它也认得这条路。"],
    goals: ["护送铭牌", "击退蚀影"],
    stages: [
      function* (K) { K.hazard("debris", 0.6); K.heat(9, 0.5); K.say("xi", "慢慢走，四百一十三个人在船上。"); yield* K.escort("运输艇", [[-40, -190], [-190, -120], [-200, 60], [-60, 150], [LX - 36, LZ - 44]], { label: "护送铭牌", to: "六号灯", hp: 6400, sp: 19, at: [
        [0.08, (S) => K.spawn("yi", 4, { at: [S.p.x + 95, S.p.z], r: 26, goal: S })], [0.24, (S) => { K.spawn("blade", 2, { at: [S.p.x - 100, S.p.z + 20], r: 26, goal: S }); K.heat(10, 0.7); }], [0.42, () => { K.spawn("wing", 2, { a: 0.4 }); K.spawn("ray", 2, { a: -0.8 }); }], [0.58, (S) => { K.spawn("limu", 1, { at: [S.p.x, S.p.z + 110], goal: S }); K.support(mate(K.G), 4); }], [0.76, (S) => { K.spawn("chui", 1, { at: [S.p.x + 90, S.p.z + 40], r: 14, goal: S }); K.spawn("yi", 2, { at: [S.p.x + 80, S.p.z + 70], r: 20, goal: S }); K.spawn("shield", 1, { at: [S.p.x - 90, S.p.z + 60], goal: S, elite: true }); }]] }); K.say("xi", "到了。放下来，立好。"); yield* K.clear(1, 45); K.cool(); K.calm(); yield 1; },
      function* (K) { K.heal(0.8, ""); K.G.music("boss"); K.say("xi", "来了。它一直跟在后面，等我们把东西放下。"); yield 2.4; yield* K.rival("lan", { hpK: 1.8, elite: true, name: "蚀影 · 送行", intro: ["蚀影 · 送行", "它跟了一路，没有开火"], goal: ["击败蚀影", "它比上次更快，也更会躲"] }); K.G.music("calm"); yield* K.talk([["ran", "它明明能从背后偷袭。"], ["xi", "它没有。我不知道为什么。"], ["zhi", "……它也在学这个。"]]); },
    ],
    after: [["deng", "舰队都到齐了。灯可以亮了。"]],
  },
  {
    title: "六号灯", en: "LAMP SIX", type: "灯站", boss: 1, place: "六号灯站", time: "04:01", threat: 5, par: 440, start: [30, 190, 0.34], foes: ["jelly", "crab", "limu", "urchin", "boss", "rival.sui", "rival.ting", "blade", "shield", "yi", "ding"],
    text: ["六号灯立在四百一十三个名字中间。", "阿汐说，熔原那台掘星者的信号又出现了。它用舰队的钢，把自己重新长了出来。"],
    goals: ["重启六号灯", "击退两台蚀影", "击毁掘星者 · 复"],
    stages: [
      function* (K) { K.hazard("debris", 0.6); K.heat(12, 0.7); yield* K.relight("六号灯", { T: 16, mid: () => { K.spawn("shield", 1, { d: 90, elite: true }); K.spawn("yi", 4, { a: 2, w: 1.4 }); K.spawn("ding", 2, { a: -1 }); K.pack(10, "back"); } }); yield* K.clear(1, 40); K.cool(); K.calm(); },
      function* (K) { K.heal(0.7, ""); K.say("shi", "……零件……我有……很多……"); yield 1.6; yield* K.rival(["ting", "sui"], { hpK: 0.72, d: 110, goal: ["两台蚀影", "先打掉脆的那台，别让它们夹住你"] }); K.heal(0.4); },
      function* (K) { K.G.music("boss"); K.heal(1, ""); yield* K.talk([["xi", "地底下又站起来一台。这个外形……"], ["ran", "掘星者？那台不是拆了吗？"], ["shi", "……坏掉的……再长出来……就好……"]]); yield* K.boss("boss", 0, -20, { elite: true, hpK: 1.15, name: "掘星者 · 复", heat: [10, 0.6] }); },
      function* (K) { K.G.music("calm"); yield* K.talk([["xi", "六盏。只剩最后一盏了。"], ["xi", "它停火了。所有的蚀，都在往归墟退。"], ["deng", "它也知道，最后一盏灯在哪里。"]]); },
    ],
    after: [["ji", "以前我觉得，大人的事跟我没关系。"], ["ran", "现在呢？"], ["ji", "现在想看看七盏灯一起亮是什么样。"]],
  },
  // ———————————————— 七 · 归墟 ————————————————
  {
    title: "黑日", en: "BLACK SUN", type: "扫荡", place: "归墟外缘", time: "——", threat: 5, par: 220, maw: 1, start: [0, -62, 0], foes: ["jelly", "urchin", "ray", "crab", "limu", "wing", "maw", "blade", "gunner", "yi", "ding", "chui"],
    text: ["归墟没有白天黑夜。太阳是黑的，星球是碎的。", "地上有几个看不见底的漩涡，会把你往里拖。远处那个巨大的影子，还没有醒。"],
    goals: ["在漩涡之间打开一条路"],
    stages: [
      function* (K) { const L = [[-110, 90], [120, 110], [-10, -210]]; K.wells(L); K.heat(13, 0.9); K.pack(10, "front"); K.say("xi", "离那些漩涡远一点。推进能挣脱出来，冲刺更快。"); K.goal("打开一条路", "把敌人引到漩涡边上，小的会被吸进去"); K.spawn("ray", 3, {}); yield* K.kills(34, "打开一条路"); K.heal(0.25); K.spawn("blade", 2, { w: 1.8, d: 95 }); K.spawn("limu", 1, { a: 1.4, d: 100 }); yield 8; K.spawn("gunner", 1, { d: 130 }); K.spawn("yi", 5, { a: 2.6 }); K.spawn("wing", 2, { a: 0.4 }); yield* K.clear(1, 80); K.heal(0.3); K.heat(14, 1); K.spawn("chui", 2, { w: 1.8 }); K.spawn("ding", 3, { a: -1 }); yield* K.clear(); K.cool(); yield* K.talk([["ran", "这里以前是什么？"], ["xi", "海图上写着：第七站。备注，不建议停留。"], ["zhi", "黑掉的太阳，碎掉的星球。……老灯，这里出过什么事？"], ["deng", "…………"]]); },
    ],
    after: [["xi", "七号灯站的门上刻着一句话：「这里不留人。」没有署名。"]],
  },
  {
    title: "巢心", en: "HEART OF THE NEST", type: "拆巢", place: "归墟内环", time: "——", threat: 5, par: 430, maw: 1, start: [0, -62, 0], foes: ["jelly", "urchin", "crab", "limu", "ray", "pylon", "maw", "blade", "shield", "gunner", "yi", "ding", "chui"],
    text: ["从六颗星球运来的零件，都送到了这里。蚀在拼一个大东西。", "拆掉它的巢，抢下中间的吊装台。"],
    goals: ["拆掉蚀巢", "夺下吊装台"],
    stages: [
      function* (K) { const G = K.G; K.wells([[0, 150]]); K.heat(11, 0.7); const F = [["nest", -290, 60], ["nest", 300, 60], ["nest", 20, -340], ["pylon", 190, -190]].map(([t, x, z]) => { const q = K.spot(x, z, 16); return G.spawn(t, q.x, 0, q.z, 0, { hpK: 1.2 }); }); yield* K.raze("拆掉蚀巢", F, { gap: 9, waves: [() => K.spawn("blade", 2, { w: 1.6, d: 95 }), () => K.spawn("ding", 4, { w: 2.2 }), () => { K.spawn("shield", 1, { d: 95 }); K.spawn("gunner", 2, { w: 1.6, d: 130 }); }, () => K.spawn("yi", 5, { w: 3 }), () => K.spawn("chui", 2, { w: 1.6 }), () => K.spawn("jelly", 5, { a: 1 })], on: (d, n) => { K.heal(0.25); if (n === 2) K.support(mate(G), 5); if (n === 1) K.say("shi", "……还差……一颗……"); } }); yield* K.clear(2, 40); },
      function* (K) { K.wells([[-120, 130], [120, 130]]); K.heal(0.4); K.heat(12, 0.8); K.goal("夺下吊装台", "站进光圈，直到进度充满"); yield* K.capture("吊装台", 0, 20, { kind: "desk", T: 15, mid: () => { K.spawn("limu", 2, { w: 2.4, d: 95 }); K.spawn("ray", 3, {}); K.pack(10, "back"); K.support(mate(K.G), 4); } }); yield* K.clear(0, 80); K.cool(); K.calm(); yield* K.talk([["xi", "吊装台上有一张图纸。一座炉子，中间四十一个座位。"], ["xi", "一个都没有装。它拼的是空炉子。"], ["zhi", "四十一。它点名也是数到四十一。"]]); },
    ],
    after: [["deng", "知潮，回来以后，来机库找我一趟。"]],
  },
  {
    title: "三个影子", en: "THREE SHADOWS", type: "决斗", place: "黑日之下", time: "——", threat: 5, par: 320, maw: 1, music: "boss", start: [0, -62, 0], foes: ["rival", "rival.sui", "rival.ting", "urchin", "maw"],
    text: ["通往灯站的路上站着三台机体。一台像「澜」，一台像「燧」，一台像「霆」。", "它们一台一台地上来，像是商量好的。"],
    goals: ["击败蚀影 · 澜", "击败蚀影 · 燧", "击败蚀影 · 霆"],
    stages: [
      function* (K) { K.say("ran", "它们不一起上？"); yield 1.6; K.say("xi", "……它们在排队。"); yield 1.6; yield* K.rival("lan", { hpK: 1.4, intro: ["蚀影 · 澜", "第一个"], goal: ["击败蚀影 · 澜", "它会冲刺、会连斩、会变成飞机，和你一样"] }); K.heal(0.5); K.prize(K.G.pl.p, 0); yield 2; },
      function* (K) { K.heal(0.6, ""); K.wells([[0, 130]]); yield* K.rival("sui", { hpK: 1.25, intro: ["蚀影 · 燧", "第二个"], goal: ["击败蚀影 · 燧", "炮火很重，贴上去打，或者从天上打"] }); K.heal(0.5); K.prize(K.G.pl.p, 0); yield 2; },
      function* (K) { K.heal(0.6, ""); K.calm(); yield* K.rival("ting", { hpK: 1.4, elite: true, intro: ["蚀影 · 霆", "最后一个"], goal: ["击败蚀影 · 霆", "它快，但是很脆，用导弹逼它躲"] }); K.prize(K.G.pl.p, 1); K.G.music("calm"); yield* K.talk([["ji", "它倒下之前敬了个礼。"], ["ran", "学你的？"], ["ji", "我从来不敬礼。"], ["deng", "……那是顾望的礼。"]]); },
    ],
    after: [["zhi", "老灯。「澜」的核心上有七道缺口。"], ["deng", "嗯。"], ["zhi", "七盏灯，是从它身上凿下来的。"], ["deng", "嗯。"]],
  },
  {
    title: "送灯", en: "CARRYING THE LIGHT", type: "护送", place: "七号灯前路", time: "——", threat: 5, par: 410, maw: 1, start: [0, -120, 0], foes: ["crab", "limu", "urchin", "ray", "wing", "jelly", "maw", "blade", "shield", "yi", "ding", "chui"],
    text: ["七号灯的灯芯早就被取走了。长明号把自己的一片拆下来，装上运输艇。", "拆掉它，长明号就回不了头了。舰长说：那就不回头。"],
    goals: ["护送灯芯", "守住灯座"],
    stages: [
      function* (K) { K.wells([[-150, 60], [170, 40]]); K.heat(11, 0.7); K.say("xi", "这一片，是长明号四十年没灭过的那盏甲板灯。"); yield* K.escort("灯芯艇", [[0, -60], [120, -20], [130, 130], [-20, 170], [LX, LZ - 60]], { label: "护送灯芯", to: "七号灯", hp: 14000, sp: 17, at: [
        [0.08, (S) => { K.spawn("yi", 4, { at: [S.p.x - 95, S.p.z + 30], r: 26, goal: S }); K.spawn("ray", 2, {}); }], [0.26, (S) => { K.spawn("blade", 2, { at: [S.p.x + 100, S.p.z], r: 26, goal: S }); K.heat(12, 0.8); }], [0.45, (S) => { K.spawn("limu", 1, { at: [S.p.x, S.p.z + 110], goal: S }); K.spawn("wing", 2, { a: 0.5 }); K.support(mate(K.G), 4); }], [0.65, (S) => { K.spawn("ding", 3, { at: [S.p.x - 90, S.p.z + 60], r: 30, goal: S }); K.spawn("yi", 4, { at: [S.p.x + 90, S.p.z + 40], r: 28, goal: S }); }], [0.84, (S) => { K.spawn("crab", 1, { at: [S.p.x - 100, S.p.z + 20], goal: S, elite: true }); K.spawn("ray", 3, {}); }]] }); K.calm(); K.heal(0.4); },
      function* (K) { K.heat(13, 0.9); K.say("deng", "灯座给我九十秒。我亲自装。"); yield* K.survive("守住灯座", 90, [() => K.spawn("chui", 2, { w: 2 }), () => K.spawn("ray", 3, {}), () => { K.spawn("limu", 1, { d: 100 }); K.spawn("yi", 5, { a: 2.6 }); }, () => { K.heal(0.25); K.spawn("wing", 3, {}); }, () => { K.spawn("shield", 1, { elite: true, d: 95 }); K.spawn("blade", 2, { elite: true, w: 2, d: 100 }); K.support(mate(K.G), 5); }, () => K.pack(12, "back")], { every: 14 }); yield* K.clear(2, 40); K.cool(); yield* K.talk([["deng", "装好了。还差最后一根线，通到长明号。"], ["xi", "长明号的电只够亮一样东西：它自己，或者这盏灯。"]]); },
    ],
    after: [["zhi", "你还没告诉我，那天归灯号带回来的到底是什么。"], ["deng", "明天。灯亮了，我什么都说。"]],
  },
  {
    title: "七号灯", en: "THE LAST LIGHT", type: "终局", boss: 1, final: true, place: "归墟中心", time: "——", threat: 5, par: 530, music: "final", start: [0, -235, 3.14], foes: ["urchin", "jelly", "ray", "maw", "wing", "rival", "rival.sui", "rival.ting", "blade", "yi", "ding", "chui"],
    text: ["长明号的甲板灯四十年没有灭过。今天，舰长下令全部关掉，把电全部给七号灯。", "灯能钉住归墟一会儿。但是要先把它逼到绝路，让它没有余力。", "剩下的，交给灯。"],
    goals: ["杀出一条路", "击败归墟", "等灯亮起来"],
    stages: [
      function* (K) { K.goal("最后一段路", "它知道你来了"); K.heat(17, 1.6); K.pack(12, "front"); K.spawn("yi", 5, { w: 1.8 }); K.spawn("ding", 2, {}); yield* K.talk([["deng", "灯芯装好了。还差最后一根线。"], ["zhi", "灯会亮的。我说的。"]]); yield* K.kills(46, "杀出一条路"); K.heal(0.4); K.spawn("chui", 1, {}); K.spawn("blade", 2, { w: 1.6, d: 95 }); K.pack(10, "back"); yield* K.clear(0, 60); K.cool(); K.heal(0.6); yield 1; K.say("shi", "……你……为什么……不肯……停……"); yield 2; yield* K.rival(K.G.U.id, { hpK: 1.15, elite: true, name: "蚀影 · 你", intro: ["蚀影 · 你", "它学会了你的一切"], goal: ["打败自己", "它会的，你都会；你会的，它还没学完"] }); K.heal(0.5); },
      function* (K) { K.heal(1, ""); yield* K.boss("maw", 0, -400, { heat: [8, 0.35], hpK: 0.7 }); },
    ],
    after: [],
  },
];

const CN = "一二三四五六七";
export const LEVELS = RAW.map((l, i) => { const w = Math.floor(i / 5), k = i % 5, W = WORLDS[w]; return { music: "battle", start: [0, -62, 0], ...l, id: i + 1, w: w + 1, k: k + 1, code: `${w + 1}-${k + 1}`, no: `${W.name} · ${w + 1}-${k + 1}`, planet: W.id, seed: l.boss || [6, 18].includes(i) ? 0 : k + 1, place: l.place, maw: !!l.maw || !!l.final }; });
