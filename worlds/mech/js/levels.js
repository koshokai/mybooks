/*
 * 《潮心防线》七颗星球，三十五关。
 *
 * 长明号带着四百一十二个人、九十天氧气出发，要打通七道星门回母星。蚀一直在拦。
 * 打到后面才知道：长明号已经走过四十一次，每次都死在第七道门。蚀是那四十一次留下来的自己，它们只是不想让你再死一次。
 * 三次选择（K.choose，记在 tale.js）：1-5 作战记录告诉谁；5-5 岳燃走了追不追；7-5 怎么结束。两次都选对，最后才有第三条路。
 * 黑色的澜（rival.lan2）一共见五次，每次多会一样：1-5 照常打，2-5 停刀，3-4 封你常闪的那边，6-4 同上，7-3 用你的连招。
 *
 * 敌人是一层一层加上来的：1-1 先是会飞的，最后一处是三台蚀役（搬运机，最弱的机甲兵），从这里教近战；1-2 第一台拿刀的（蚀刃）；1-3 锈蟹；1-4 盾鲎；2-1 蚀钉；2-2 塔盾（蚀盾）；2-3 蚀锤；3-1 狙击（蚀铳）；2-5 起是同级的蚀影。
 * 蚀役 / 蚀钉 / 蚀锤 是每关都有的机甲杂兵，成群围上来；K.camp 让战斗从一处废弃设施打到下一处，不总在原地。
 * 每关 = 若干阶段（生成器）。失败后从当前阶段重来。K = 编排工具（missions.js + stages.js）。
 */
import { POI, mate } from "./poi.js";
import { ENDS } from "./tale.js";
import { lordOf, lordFoes } from "./lords.js";

export const WORLDS = [
  { id: "sea", w: 1, name: "澄海", en: "CLEAR SEA", lamp: "第一道门", keeper: "文明起源", sub: "没有陆地，只有水和石头", haz: "雷暴", boss: "巨锚" },
  { id: "dunes", w: 2, name: "赤漠", en: "RED WASTE", lamp: "第二道门", keeper: "文明繁荣", sub: "两颗太阳，一堵沙墙", haz: "沙卷", boss: "蚀影" },
  { id: "lava", w: 3, name: "熔原", en: "CINDER PLAIN", lamp: "第三道门", keeper: "文明战争", sub: "石柱之间流着岩浆", haz: "喷发", boss: "掘星者" },
  { id: "crystal", w: 4, name: "晶雾", en: "CRYSTAL FOG", lamp: "第四道门", keeper: "文明记忆", sub: "雾里的水晶会响", haz: "共振", boss: "蚀影 · 燧" },
  { id: "ice", w: 5, name: "寒渊", en: "COLD DEEP", lamp: "第五道门", keeper: "文明生存", sub: "冰下面有东西在游", haz: "寒潮", boss: "潜蛟" },
  { id: "wreck", w: 6, name: "铁坟", en: "IRON GRAVE", lamp: "第六道门", keeper: "文明终结", sub: "四十一艘船停在这里", haz: "坠落", boss: "掘星者 · 复" },
  { id: "rift", w: 7, name: "归墟", en: "THE HOLLOW", lamp: "第七道门", keeper: "", sub: "碎掉的星球，黑掉的太阳", haz: "重力井", boss: "归墟" },
];

/** 主页右上角的通讯：按正在打的那颗星球换；第 8 组是打完第七道门之后 */
export const HUBSAY = [
  [["xi", "前面那颗星球没有陆地。工厂和船坞，全沉在海底下。"], ["deng", "澄海以前是造船的地方。长明号的龙骨，就是在这儿铺的。"], ["ran", "脚下是水，推进别停。一停就往下沉。"], ["ji", "雷暴有规律。地上先亮，再响。看见亮就走。"]],
  [["xi", "两颗太阳，每样东西都有两个影子。别打错了。"], ["deng", "这里从前给半个银河供电。现在只剩沙子。"], ["ran", "沙墙跑得比人快。别跟它比腿，变形。"], ["ji", "那台黑的，动作和我们一样。像照镜子。"]],
  [["ran", "岩浆底下埋着成排的机甲。我拆过船，没见过这么拆的。"], ["xi", "地缝发红，就是下一口要喷了。别站在上面。"], ["deng", "这里打过仗。打到最后，没人记得是为什么打的。"], ["ji", "石柱能挡炮。烧红的那几根，别靠。"]],
  [["xi", "雾里雷达不准。听声音，水晶会先响。"], ["deng", "水晶里什么声音都有。听见认识的人，也别答话。"], ["ran", "雾里那台，扛的炮和我一样。我可不喜欢这个。"], ["ji", "雾越浓，越别直着飞。"]],
  [["xi", "寒潮一来，机体会慢下来。站到热泉口边上去。"], ["deng", "寒渊底下的仓库，够一船人过好些年。"], ["ran", "冰下面有东西在游。比长明号的吊臂还长。"], ["ji", "冰面反光。先看影子，再看它。"]],
  [["deng", "那些船，每一艘我都认得。"], ["xi", "残骸一直在往下掉。听见响，别抬头，先走。"], ["ran", "我拆过船。没拆过自己的船，也不想拆。"], ["ji", "雷达上全是铁。跟着红框打。"]],
  [["xi", "这里的地是碎的。重力井会拽人，绕着边走。"], ["deng", "最后一道门了。我能教你们的，也就到这儿了。"], ["ran", "最后一道了。打完回来，我请吃饭。"], ["ji", "它会很快。我也是。"]],
  [["xi", "潮心里还存着前四十一次的记录。想看的话，在星图最下面一排。"], ["ran", "四十一次里，我有几次是第一个倒下的？……算了，别告诉我。"], ["ji", "深渊难度，它们在等我们。"], ["deng", "往后的事，我也没见过。先回来吃饭。"]],
];

const [LX, , LZ] = POI.lamp;
const RAW = [
  // ———————————————— 一 · 澄海 ————————————————
  {
    title: "起潮", en: "RISING TIDE", type: "扫荡", place: "第一道门外沿", time: "05:40", threat: 1, par: 205, foes: ["jelly", "ray", "yi"],
    text: ["长明号，四百一十二人，氧气九十天。要回母星，先得打通七道星门。", "第一道门在澄海。这里从前是人类造船的地方，后来整座工厂沉进海底，几百年没人管。", "今天早上，工厂自己动了起来。它们挡在星门前面。先把它们拦住。"],
    goals: ["拦住机群", "打下剪鳐", "打倒蚀役"],
    stages: [
      function* (K) { K.tut("move"); K.heat(8, 0); K.pack(8, "front"); K.say("xi", "落点确认。正面有一群，别站着，动起来！"); K.goal("拦住机群", "一枪一架，推进能直接撞碎"); yield 5; K.tut("aim"); K.spawn("jelly", 3, { w: 1.4 }); yield* K.kills(26, "拦住机群"); K.heat(11, 0.7); K.say("deng", "听声音，是炮。有东西在远处朝我们开火。"); K.say("xi", "红圈是落点！炮弹追着你打，一直跑就追不上。"); K.spawn("jelly", 3, { w: 1.6 }); yield 5; K.spawn("jelly", 3, { a: 0.8 }); K.goal("穿过炮火", "把天上的哨母清掉"); yield* K.clear(1); K.pack(8, "back"); yield* K.clear(); },
      function* (K) { K.heal(0.3); K.goal("打下剪鳐", "水面上出现红线，就是它要俯冲，横着闪"); K.tut("mis"); K.heat(9, 0.5); K.say("xi", "上面有大的，剪鳐！它绕着你飞，导弹能咬住它。"); K.spawn("ray", 2, { w: 1.6 }); yield 8; K.pack(8, "back"); K.spawn("jelly", 3, { a: 2.4 }); yield* K.clear(1); K.heal(0.25); K.goal("最后一批", "带头的那台不一样"); K.say("deng", "带头那台，眼睛的颜色不对。小心点。"); K.heat(12, 0.8); K.spawn("ray", 1, { elite: true }); K.spawn("jelly", 4, { a: -1.2 }); yield 6; K.pack(8, "sky"); yield* K.clear(); K.cool(); K.heal(0.25); },
      function* (K) { K.heat(4, 0); K.say("xi", "还有几个信号，贴着水面，不会飞。过去看看。"); yield* K.camp("查看废弃设施", "有东西趴在旁边", [["yi", 3]], { on: function* () { K.tut("melee"); K.goal("打倒蚀役", "刀举起来就要砍，闪开再还手"); K.say("ran", "会走路的！那是船坞搬货的机器，怎么拎着刀？"); } }); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "拆开看过了。螺丝、接口、焊法，全是人类的标准。"], ["ran", "人造的？谁造的？"], ["xi", "不知道。还有，它刚才有三次机会打你的驾驶舱。一次都没打。"]]); },
    ],
    after: [["ran", "它们见了人就挡路，退回来又不追。图什么？"], ["deng", "先活着回来。别的，以后再说。"]],
  },
  {
    title: "信使", en: "THE COURIER", type: "追击", place: "石林水道", time: "07:12", threat: 1, par: 370, foes: ["ray", "jelly", "wing", "blade", "yi"],
    text: ["星门的钥匙不见了。有人把它从门座上拆走了，拆得很干净。", "两架剪鳐带着钥匙的碎片往外海飞。它们飞得很快，变形才追得上。"],
    goals: ["追上第一架信使", "穿过望潮镇", "追上第二架信使"],
    stages: [
      function* (K) { K.goal("追上信使", "它在往外海逃"); K.heat(6, 0.3); K.tut("jet"); K.say("xi", "它掉头跑了！变形，飞过去追！"); const ok = yield* K.chase("信使", [[70, -190], [-90, -290], [-270, -220], [-330, -40], [-220, 110], [-30, 150], [150, 60], [230, -130], [330, -290]], { hpK: 1.2 }); K.cool(); yield 0.8; if (ok) K.prize(K.G.pl.p, 0); K.say("xi", ok ? "拿到一片。还有一架，在云里。" : "跑掉了。没关系，还有一架带着更大的那片。"); yield 3; },
      function* (K) { K.heat(3, 0); K.say("xi", "信号是从望潮镇里发出来的。造船的人住过的镇子，灯还亮着。"); yield* K.street("循着信号进镇", "碎片是从那里拆下来的", [[["yi", 2]], [["yi", 4]], [["yi", 3]]], { on: (i) => i === 0 ? (K.tut("melee"), K.say("ran", "它们追着人砍！别站着不动，刀举起来就闪！")) : i === 1 && (K.tut("follow"), K.say("deng", "门都开着，锅还在灶上。……人是一下子走光的。")) }); K.heal(0.2); K.goal("打倒蚀刃", "地上出现红线就横着闪；它砍空了，上去还它一刀"); K.say("xi", "等等，有脚步声。……是船坞自己的守卫机，手里拎着拆船刀。"); yield 1.6; K.spawn("blade", 1, { d: 95 }); yield 3.4; K.tut("melee"); K.say("ji", "它横着刀挡枪。别光开枪，等它砍空，上去砍它。"); yield* K.clear(0, 100); K.heal(0.25); K.say("deng", "工程型的，专门拆东西。……一共三台。"); yield 2.2; K.spawn("blade", 2, { w: 1.2, d: 100 }); yield 5; K.spawn("yi", 3, { a: 2.2 }); yield* K.clear(0, 110); K.cool(); K.say("xi", "门座上的切口，和这把刀对得上。钥匙是它拆的。"); yield 2.6; K.heal(0.35); },
      function* (K) { K.goal("追上第二架信使", "它知道你会来，会绕着石柱飞"); K.heat(8, 0.5); K.pack(6, "sky"); K.spawn("wing", 2, { a: 2.8, d: 280 }); K.G.later(5, () => K.G.mode === "play" && K.say(mate(K.G), "后面！有战机咬住你了！甩开它，咬回去！")); const ok = yield* K.chase("信使", [[-60, 150], [-240, 200], [-380, 60], [-300, -140], [-120, -260], [100, -330], [300, -230], [390, -20], [250, 160], [60, 60], [-140, -80]], { hpK: 1.9 }); K.cool(); yield 1; yield* K.talk(ok ? [["xi", "拿回来了。只有指甲盖那么大一片，可它一直在往外发信号。"], ["zhi", "发给谁？"], ["xi", "所有人。像是在喊：别过来。"]] : [["xi", "跑了。不过海面上还漂着些碎的，我标出来。"], ["deng", "够了。凑一凑，门还认得。"]]); },
      function* (K) { yield* K.lord(); },
    ],
    after: [["ji", "它为什么要拆，不直接砸？"], ["xi", "它好像不想毁掉这道门。它只是不想让我们开。"]],
  },
  {
    title: "孤机", en: "TWO ENGINES", type: "据守", place: "海底发电机组", time: "11:30", threat: 2, par: 210, unlock: "charge", foes: ["jelly", "urchin", "crab", "ray", "blade", "yi"],
    text: ["星门靠两台发电机供电。它们停了几百年，今天一早又自己转起来了。", "蚀冲着发电机来了。至少保住一台，门才开得了。"],
    goals: ["守住发电机"],
    stages: [
      function* (K) {
        K.tut("charge"); K.goal("守住发电机", "哪根光柱变红，就去救哪台"); yield* K.talk([["xi", "两台都还在转。它们一轮一轮地来。"]]);
        const n = yield* K.guard([[-70, 40, "发电机 一"], [95, 20, "发电机 二"]], { need: 1, hp: 4200, waves: [
          (A) => { K.heat(8, 0.2); K.spawn("yi", 3, { at: [-190, 60], r: 26, goal: A[0] }); K.spawn("jelly", 3, { at: [200, 60], r: 40, goal: A[1] }); },
          (A) => { K.heat(10, 0.5); K.say("xi", "水下有大家伙，锈蟹！它一趴低就是要冲过来。"); K.G.later(7, () => K.G.mode === "play" && K.say("deng", "没人打它的时候，你站旁边，它自己会修。")); K.spawn("crab", 1, { at: [210, -40], goal: A[1] }); K.spawn("urchin", 5, { at: [-180, 120], r: 30, goal: A[0] }); K.spawn("ray", 2, { at: [-40, 230], r: 50, y: 45 }); },
          (A) => { K.heat(12, 0.8); K.say(mate(K.G), "我在后面，数到三，趴下。"); K.support(mate(K.G), 4); K.spawn("crab", 1, { at: [-200, 20], goal: A[0] }); K.spawn("yi", 3, { at: [-170, -40], r: 24, goal: A[0] }); K.spawn("jelly", 3, { at: [210, 60], r: 40, goal: A[1] }); K.spawn("urchin", 5, { at: [20, 230], r: 40, goal: A[1] }); },
          (A) => { K.heat(13, 0.8); K.say("xi", "还有一轮！带头那台很硬！"); K.spawn("crab", 1, { at: [-210, 60], goal: A[0], elite: true }); K.spawn("blade", 1, { at: [190, 60], goal: A[1] }); K.spawn("ray", 3, { at: [0, 240], r: 50, y: 45 }); K.spawn("yi", 3, { at: [-180, -60], r: 26, goal: A[0] }); } ] });
        yield* K.talk(n > 1 ? [["xi", "两台都保住了。"], ["deng", "守住了。……比上回强。"]] : [["xi", "剩一台。够用。"], ["deng", "够用。上回也是剩一台。"]]); },
      function* (K) { yield* K.lord(); },
    ],
    after: [["xi", "老灯，上回是哪回？我们不是第一次来吗？"], ["deng", "……我说的是演习。"]],
  },
  {
    title: "雷潮", en: "THUNDER TIDE", type: "打捞", place: "雷区浅滩", time: "15:05", threat: 2, par: 190, unlock: "skill", foes: ["ray", "limu", "urchin", "jelly", "blade", "yi"],
    text: ["门钥碎成几片，散在雷区里。每一片都招雷。", "地上亮起白圈就离开。闪电不认人，蚀站进去也一样挨劈。"],
    goals: ["找回门钥碎片", "冲出雷区"],
    stages: [
      function* (K) { K.tut("skill"); K.hazard("storm", 1); K.heat(8, 0); K.say("xi", "雷是冲着碎片来的。拿了就走，别停。"); yield* K.salvage("找回门钥碎片", "core", K.scatter(5, 120, 400, 10), { name: "门钥碎片", on: (g) => { if (g === 1) K.spawn("yi", 3, { w: 1.6 }); if (g === 2) { K.say("deng", "拿稳了。别用手直接碰。"); K.spawn("urchin", 5, { w: 2.4, d: 100 }); } if (g === 3) { K.spawn("ray", 3, { a: 0.8 }); K.pack(7, "back"); } if (g === 4) { K.spawn("blade", 1, { a: -0.6, d: 80 }); K.spawn("yi", 2, { a: 0.6 }); } } }); yield* K.clear(1, 40); },
      function* (K) { K.heal(0.3); K.hazard("storm", 1.4); K.heat(10, 0.4); K.goal("清掉堵路的", "盾鲎正面打不穿，绕到背后"); K.say("xi", "出口被堵了。前面是盾鲎，正面装甲太厚，绕过去打背上的炉心。"); K.spawn("limu", 1, { d: 95 }); K.spawn("yi", 3, { w: 2.2 }); yield 5; K.tut("branch"); yield* K.clear(); K.calm(); K.cool(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "五片都在，拼得上。"], ["deng", "拼好它，门就能开。门一动，这片海里所有的蚀都会往这边来。"], ["zhi", "那就让它们来。"]]); },
    ],
    after: [["ran", "我退回来换弹，那台盾鲎没追。它就站在那儿看着我。"], ["ji", "记下来了。它们切路，打武器，不追人。"]],
  },
  {
    title: "第一道门", en: "GATE ONE", type: "星门", boss: 1, place: "第一道门", time: "19:20", threat: 3, par: 300, start: [30, 190, 0.34], foes: ["jelly", "crab", "urchin", "wing", "blade", "yi", "rival.lan2"],
    text: ["门钥装回去了。站到星门脚下，用机体里的潮心把它叫醒。", "门醒过来要一会儿。这一会儿里，它们会来。"],
    goals: ["打开第一道门", "击败巨锚", "击败黑色的澜"],
    stages: [
      function* (K) { K.heat(9, 0.3); yield* K.relight("第一道门", { T: 13, mid: () => { K.spawn("yi", 4, { a: 1.4 }); K.spawn("blade", 1, { a: 2.6, w: 0.9, d: 90 }); K.pack(7, "back"); K.say("xi", "一半了。它们过来了，别离开圈子太久！"); } }); yield* K.talk([["deng", "……开了。几百年没见过这道光了。"]]); yield* K.clear(1, 40); K.cool(); },
      function* (K) { K.G.music("boss"); K.heal(1, ""); K.say("xi", "海面在抬。底下那台，比刚才的锈蟹大两圈。"); yield 2.4; yield* K.king("crab", "巨锚", { sig: 1, k: 2.1, hpK: 7, sub: "澄海船坞的深水采矿机", goal: ["击败巨锚", "它趴低就是要冲，举钳就是要砸"], heat: [7, 0.4], on: (p) => { K.heal(0.2); if (p === 1) { K.spawn("crab", 1, { a: 1.6 }); K.spawn("yi", 3, { w: 3 }); K.say("xi", "它在叫别的机器来！"); } else { K.spawn("jelly", 4, { a: -1.4 }); K.pack(8, "sea"); K.support(mate(K.G), 3); } } }); K.G.music("calm"); yield* K.talk([["shi", "……别……开……"], ["ran", "谁？谁在说话？"], ["xi", "不是无线电。所有频道，同时。"], ["deng", "别听。打完了就收队。"]]); },
      function* (K) { K.heal(1, ""); K.say("xi", "等等。门里面出来一台……识别码是一号机？"); yield 3; K.G.music("boss"); yield* K.rival("lan2", { hpK: 0.9, learn: 1, intro: ["黑色的澜", "和一号机一模一样。动作比你熟"], goal: ["击败黑色的澜", "它的招式就是你的招式。第三刀会慢半拍"] }); K.G.music("calm"); yield* K.talk([["xi", "驾驶舱是空的。座位上放着一本作战记录。"], ["zhi", "写的是我。往左闪，第三刀慢半拍……连我自己都没发现。"], ["zhi", "最后一页只有一句：「第七道门不能开启。」"]]);
        yield* K.choose("note", "这本记录，怎么办？", [{ k: "open", t: "拿给大家看", d: "上面写的虽然是我，可路是大家一起走的", say: [["zhi", "都过来看。上面写的全是我。"], ["ji", "我来逐页比对。……谢谢你没有藏起来。"], ["deng", "…………"]] }, { k: "hide", t: "先收起来", d: "还没弄明白之前，不想让他们担心", say: [["zhi", "……没什么。一本空本子。"], ["xi", "知潮，你的心跳很快。"]] }]); },
    ],
    after: [["xi", "一号机就在这儿。那刚才倒下的，是谁？"], ["zhi", "……和我一样的手。"], ["deng", "收队。残骸我来处理。"]],
  },
  // ———————————————— 二 · 赤漠 ————————————————
  {
    title: "落日线", en: "SUNSET LINE", type: "竞速", place: "沙墙前沿", time: "13:15", threat: 2, par: 340, start: [-300, -230, 0.9], foes: ["urchin", "jelly", "limu", "wing", "blade", "yi", "ding"],
    text: ["第二道门在一堵沙墙后面。沙墙一小时推进四十公里，被它盖住就什么都看不见了。", "沿着旧路标跑过去，每过一个，长明号就能多替你压住一会儿风。"],
    goals: ["赶在沙墙前面", "清掉埋伏"],
    stages: [
      function* (K) { K.hazard("dust", 0.8); K.heat(7, 0.6); K.say("xi", "沙墙在你背后，别回头看，跑！变形也行。"); yield* K.race("赶在沙墙前面", [[-190, -120], [-90, -230], [70, -150], [180, -250], [330, -140], [260, 30], [120, 120]], { T: 30, add: 13, why: "被沙墙追上了", at: { 1: () => K.pack(8, "front"), 3: () => { K.spawn("yi", 4, { d: 100 }); K.say(mate(K.G), "左边有东西埋在沙里，绕开！"); }, 5: () => K.pack(9, "back") } }); K.say("xi", "过来了！沙墙停在外面了。"); },
      function* (K) { K.hazard("dust", 0.6); K.heal(0.35); K.goal("清掉埋伏", "它们早就等在这里"); K.heat(10, 0.6); K.spawn("limu", 1, { d: 90 }); K.spawn("yi", 3, { a: 1.2 }); yield 9; K.spawn("ding", 2, { a: 2.6 }); K.spawn("wing", 2, { a: 0.5 }); K.say("ji", "后排那两台在打钉子。先过去砍掉。"); yield* K.clear(); K.heal(0.3); yield* K.street("追进沉沙镇", "剩下的都躲在镇子里", [[["yi", 3]], [["yi", 2], ["ding", 2]], [["blade", 1], ["yi", 3]]], { on: (i) => i === 0 ? K.say("ran", "半条街都埋在沙子里。拐角后面都看一眼。") : i === 2 && K.say("ji", "屋顶上有东西跳下来了。拿刀的。") }); K.cool(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "这里从前给半个银河供电。能源塔、地下车站、城市，都在沙子底下。"], ["ran", "人呢？"], ["xi", "记录全停在同一天。七道星门一起断线的那天。"]]); },
    ],
    after: [["ji", "那是多久以前？"], ["xi", "几百年。可这条车辙，是昨天的。"]],
  },
  {
    title: "供氧塔", en: "THREE TOWERS", type: "据守", place: "东侧供氧站", time: "15:40", threat: 2, par: 180, start: [235, 15, 1.57], unlock: "guard", foes: ["jelly", "crab", "urchin", "ray", "shield", "blade", "yi", "ding"],
    text: ["三座供氧塔还在转。几百年没有人住，却一直有东西往里面存氧。", "敌人会直接冲着塔去。守住它们，至少保住两座。"],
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
      function* (K) { yield* K.lord(); },
    ],
    after: [["xi", "塔底下的仓库开着。里面堆的是口粮和氧气罐，箱子上印着「长明号」。"], ["xi", "生产日期……比我们离港还晚。"]],
  },
  {
    title: "沙下", en: "UNDER THE SAND", type: "拆巢", place: "台地背风面", time: "17:25", threat: 3, par: 365, unlock: "finisher", foes: ["jelly", "urchin", "crab", "limu", "blade", "yi", "ding", "chui"],
    text: ["沙子底下长出了四个巢。蚀把散落的零件叼回来，在里面拼成新的机器。", "巢不拆，增援就不会停。"],
    goals: ["拆掉四个蚀巢"],
    stages: [
      function* (K) { K.tut("finisher"); K.hazard("dust", 1); K.heat(8, 0.4); K.say("xi", "红光就是巢。巢里会不停地往外爬东西，先近后远。"); const F = K.scatter(4, 140, 400, 16).map((q) => K.G.spawn("nest", q.x, 0, q.z, 0)); yield* K.raze("拆掉蚀巢", F, { gap: 11, waves: [() => K.spawn("yi", 4, { w: 2 }), () => K.spawn("blade", 2, { d: 95, w: 1 }), () => K.spawn("ding", 3, { a: 1.5 }), () => K.spawn("limu", 1, { d: 100 }), () => K.spawn("urchin", 6, { a: 2.6, d: 100 })], on: (d, n) => { K.heal(0.25); if (n === 3) { K.spawn("chui", 1, { d: 90 }); K.say("ran", "那个两只锤子的，地上一红就跳！"); } if (n === 2) K.say("deng", "看见里面拼的是什么了吗？……别靠太近。"); if (n === 1) { K.support(mate(K.G), 4); K.say(mate(K.G), "剩一个，我压住这边，你去！"); } } }); yield* K.clear(1, 50); K.cool(); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "巢里那些零件，是照着我们的机体拼的。"], ["ran", "它在造我们？"], ["zhi", "它在学我们。"]]); },
    ],
    after: [["xi", "还有一件事。四个巢里，两个是空的。"], ["ji", "拼好的那两台，走了。"]],
  },
  {
    title: "迟到的货", en: "THE THIRD BED", type: "护送", place: "供氧站至第二道门", time: "20:10", threat: 3, par: 220, start: [230, -40, 0], foes: ["urchin", "crab", "jelly", "ray", "wing", "blade", "shield", "yi"],
    text: ["开门要用的氧，装在一条老运输艇上。它只会走一条路，走得很慢。", "把它送到第二道门脚下。它坏了，这道门就开不了。"],
    goals: ["护送运氧艇"],
    stages: [
      function* (K) { K.hazard("dust", 0.6); K.heat(7, 0.3); K.say("xi", "它认得路，就是胆子小。你在旁边，它才肯走。"); yield* K.escort("运氧艇", [[240, 10], [210, -140], [60, -190], [-90, -80], [-60, 90], [LX - 10, LZ - 50]], { label: "护送运氧艇", to: "第二道门", hp: 5600, sp: 19, at: [
        [0.08, (S) => { K.spawn("yi", 3, { at: [S.p.x - 100, S.p.z + 40], r: 24, goal: S }); }], [0.28, (S) => { K.heat(9, 0.5); K.spawn("crab", 1, { at: [S.p.x + 110, S.p.z + 30], goal: S }); K.spawn("jelly", 3, { at: [S.p.x, S.p.z + 120], r: 30, goal: S }); K.say(mate(K.G), "右边有大的！"); }], [0.5, (S) => { K.spawn("ray", 2, { a: 0.6 }); K.spawn("blade", 2, { at: [S.p.x + 20, S.p.z + 110], r: 26, goal: S }); }], [0.72, (S) => { K.heat(11, 0.6); K.spawn("wing", 2, { a: 0.4 }); K.spawn("shield", 1, { at: [S.p.x - 100, S.p.z], goal: S }); K.support(mate(K.G), 3); }], [0.9, (S) => K.spawn("yi", 4, { at: [S.p.x, S.p.z + 90], r: 36, goal: S })]] }); K.say("xi", "到了！接管子，三十秒。"); K.goal("清掉追兵", "别让它们靠近运氧艇"); yield* K.clear(1, 50); K.cool(); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["deng", "这条艇的编号，抹掉。别录进航行日志。"], ["zhi", "为什么？"], ["deng", "照做。"]]); },
    ],
    after: [["ran", "他老这样。叫人做事，从来不说为什么。"]],
  },
  {
    title: "第二道门", en: "GATE TWO", type: "星门", boss: 1, place: "第二道门", time: "21:48", threat: 3, par: 200, start: [30, 190, 0.34], foes: ["jelly", "urchin", "limu", "rival.lan2", "blade", "shield", "yi"],
    text: ["氧已经灌进门座了。开门吧。", "阿汐在赤漠上空听到一个很熟的信号，是一号机发的。可是沈知潮就坐在船上。"],
    goals: ["打开第二道门", "击败黑色的澜"],
    stages: [
      function* (K) { K.hazard("dust", 0.7); K.heat(10, 0.5); yield* K.relight("第二道门", { T: 14, mid: () => { K.spawn("shield", 1, { d: 85 }); K.spawn("yi", 4, { a: 2.4, w: 1.4 }); K.pack(8, "front"); } }); yield* K.clear(1, 40); K.cool(); K.calm(); },
      function* (K) { K.heal(1, ""); K.G.music("boss"); K.say("xi", "还有一个反应，很快。识别码是……「澜」？"); yield 3.2; yield* K.rival("lan2", { sig: 1, hpK: 1.8, learn: 2, intro: ["黑色的澜", "第二次见面。它记得上一次"], goal: ["击败黑色的澜", "它在等你闪避之后还手。换一招"] }); K.G.music("calm"); yield* K.talk([["ran", "它连出刀都一样。"], ["xi", "驾驶舱还是空的。信号是录好的，一直在重放。"], ["shi", "……回去……氧气……够的……"], ["zhi", "这是我的声音。"]]); },
    ],
    after: [["deng", "残骸就地销毁。一块都别带回来。"], ["ran", "又来了。老灯，你到底在怕什么？"]],
  },
  // ———————————————— 三 · 熔原 ————————————————
  {
    title: "火线", en: "FIRELINE", type: "突围", place: "岩柱外环", time: "09:30", threat: 3, par: 285, start: [-240, -260, 0.75], unlock: "awaken", foes: ["jelly", "crab", "urchin", "wing", "gunner", "blade", "yi", "ding", "chui"],
    text: ["第三道门在火山口后面。蚀把整片高地都架上了炮。", "没有绕开的路。冲过去。"],
    goals: ["冲过炮击区", "拿下高地"],
    stages: [
      function* (K) { K.tut("awaken"); K.hazard("jets", 0.7); K.goal("冲过炮击区", "别停，一口气冲过去"); K.say("ran", "整片高地都在朝你开火！跑！"); K.pack(8, "back"); const P = [[-120, -190], [30, -240], [150, -140], [222, -40]]; for (let i = 0; i < 4; i++) { const q = K.spot(P[i][0], P[i][1], 16); yield* K.run(q.x, q.z, 24, "突破口", 13 + i, 1.6 + i * 0.25); if (i === 1) { K.heal(0.25); K.say("xi", "一半了，别回头！"); K.spawn("wing", 2, { a: 0.3 }); } if (i === 2) K.pack(10, "front"); } K.heal(0.25); },
      function* (K) { K.hazard("jets", 0.8); K.heat(11, 0.8); K.goal("拿下高地", "炮就架在这里"); K.spawn("gunner", 2, { w: 1.6, d: 120 }); K.say("ji", "红线是狙击。它最怕贴身，追上去，一刀就倒。"); yield 6; K.spawn("blade", 1, { a: 1.2, d: 90 }); K.spawn("yi", 4, { w: 3 }); yield* K.clear(1); K.heal(0.25); K.pack(9, "back"); yield* K.street("打穿炉镇", "炮阵的后路就在镇子里", [[["yi", 3], ["ding", 2]], [["chui", 1], ["yi", 2]], [["gunner", 1], ["blade", 2], ["yi", 2]]], { on: (i) => i === 1 ? K.say("ran", "锤子我来挡！……好吧，你来挡。") : i === 2 && K.say("ji", "出口有狙击。贴着墙走。") }); K.cool(); },
      function* (K) { yield* K.lord(); yield* K.talk([["deng", "这里从前是兵工厂。星门断了以后，各个殖民地抢剩下的东西，就在这里打。"], ["xi", "打了几十年。最后谁也没赢，全埋在岩浆底下了。"]]); },
    ],
    after: [["ran", "……抢来抢去，就剩一堆铁。"]],
  },
  {
    title: "缚潮塔", en: "TIDE BINDERS", type: "拆除", place: "岩浆河两岸", time: "12:44", threat: 3, par: 335, start: [-60, -230, 0.3], foes: ["pylon", "crab", "urchin", "jelly", "limu", "shield", "gunner", "yi", "ding", "chui"],
    text: ["河两岸立起了几座塔，光束会锁定你。光束停下不动的那一刻，就是它要开火了。", "塔底下还有巢。先拆哪个，你来定。"],
    goals: ["拆掉塔和巢"],
    stages: [
      function* (K) { const G = K.G; K.hazard("jets", 0.7); K.heat(9, 0.5); K.say("xi", "花瓣张开的时候打镜头。合着的时候打不动。"); const A = [["pylon", -180, -90], ["nest", -330, 130], ["pylon", 170, 90], ["nest", 320, -130], ["pylon", 40, 300]].map(([t, x, z]) => { const q = K.spot(x, z, 15); return G.spawn(t, q.x, 0, q.z, 0); }); yield* K.raze("拆掉塔和巢", A, { gap: 12, waves: [() => K.spawn("yi", 4, { w: 2 }), () => { K.spawn("shield", 1, { d: 90 }); K.spawn("gunner", 1, { a: 0.6, d: 130 }); }, () => K.spawn("limu", 1, { d: 95 }), () => K.spawn("ding", 3, { a: -1 }), () => K.spawn("chui", 1, { elite: true })], on: (d, n) => { K.heal(0.2); if (n === 3) K.say(mate(G), "河对岸那座在瞄我，你快点。"); if (n === 1) K.support(mate(G), 5); } }); yield* K.clear(1, 50); K.cool(); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "塔底下埋着一排机甲。不是一支部队的，年代都不一样。"], ["ji", "驾驶员识别码……沈知潮，岳燃，白霁。每一排都是。"]]); },
    ],
    after: [["ran", "同名同姓？开什么玩笑。"]],
  },
  {
    title: "冷却阀", en: "COOLING VALVES", type: "占领", place: "第三道门冷却管线", time: "15:18", threat: 3, par: 340, start: [0, -62, 0], foes: ["crab", "jelly", "urchin", "ray", "limu", "blade", "yi", "ding", "chui"],
    text: ["第三道门的门座太烫了，一启动就会熔掉。这里有三个冷却阀，能把火山的热引走。", "每打开一个，地面就会安静一点。"],
    goals: ["打开三个冷却阀"],
    stages: [
      function* (K) { const G = K.G; K.hazard("jets", 1.5); K.heat(9, 0.4); K.goal("打开冷却阀", "站进光圈，直到进度充满。圈里有敌人时进度会停"); K.say("xi", "喷得最凶的时候别硬站，退出来再进去，进度掉得很慢。");
        const P = [[-230, 80], [210, 190], [80, -310]], N = ["冷却阀 一", "冷却阀 二", "冷却阀 三"], M = [() => { K.spawn("yi", 4, { w: 3 }); }, () => { K.spawn("blade", 2, { w: 2, d: 90 }); K.pack(8, "back"); }, () => { K.spawn("chui", 1, { d: 90 }); K.spawn("ding", 3, { w: 2 }); K.support(mate(G), 4); }];
        for (let i = 0; i < 3; i++) { yield* K.capture(N[i], P[i][0], P[i][1], { kind: "valve", T: 11 + i, mid: M[i] }); K.hazard("jets", [1, 0.6, 0.3][i]); K.heal(0.25); if (i === 0) K.say("xi", "压力下来了，喷口少了一半。"); if (i === 1) { K.say("deng", "阀门是新修过的。有人在我们前面来过。"); K.heat(11, 0.6); } yield* K.clear(2, 30); }
        yield* K.clear(0, 50); K.cool(); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "三个都开了，门座降到安全线以下。"], ["xi", "火山口里有东西在动。很大。"]]); },
    ],
    after: [["ji", "那排机甲我数完了。四十一组，每组三台：澜，燧，霆。"], ["ji", "编号也全都一样。一号，二号，三号。"]],
  },
  {
    title: "猎单", en: "THE LIST", type: "猎杀", place: "碎柱平原", time: "17:50", threat: 4, par: 305, start: [0, -62, 0], foes: ["crab", "limu", "ray", "pylon", "jelly", "urchin", "blade", "yi", "ding", "rival.lan2"],
    text: ["熔原上有四台最难缠的蚀。它们不排队，自己找猎物。", "阿汐给它们起了代号，列了一张单子。每划掉一个，都能拆出好东西。"],
    goals: ["划掉单子上的四个名字", "单子外面的那一个"],
    stages: [
      function* (K) { K.hazard("jets", 0.6); K.heat(7, 0.4); K.say("xi", "单子发过去了。先打哪台都行，别一次惹两台。"); const F = [K.wanted("limu", "铁砧", -330, 70, { hpK: 1.2 }), K.wanted("crab", "断钳", 320, 110, { hpK: 1.4 }), K.wanted("ray", "剃刀", 90, 370, { hpK: 2.2 }), K.wanted("pylon", "独眼", 130, -350, { hpK: 1.2 })]; yield* K.raze("猎单", F, { gap: 14, waves: [() => K.spawn("yi", 4, { w: 2 }), () => K.spawn("ding", 3, { a: 1 }), () => K.pack(9, "back"), () => K.spawn("blade", 2, { a: 2.4, w: 1, d: 95 })], on: (d, n) => { K.heal(0.35, "拆下可用零件：装甲修复"); K.prize(K.G.pl.p, d % 2 ? 1 : 0); if (n === 2) K.say(mate(K.G), "两个了？给我也留一个。"); if (n === 1) K.heat(10, 0.7); } }); K.cool(); K.calm(); yield* K.clear(1, 40); },
      function* (K) { K.heal(0.8, ""); K.say("xi", "单子外面还有一个。它没有代号，它有名字。"); yield 2.6; K.G.music("boss"); yield* K.rival("lan2", { hpK: 1.2, learn: 3, intro: ["黑色的澜", "第三次见面"], goal: ["击败黑色的澜", "你常往哪边闪，它就先封住哪边"] }); K.G.music("calm"); K.prize(K.G.pl.p, 1); yield* K.talk([["ji", "四台的战斗记录我都读了。一台比一台懂我们。"], ["ran", "懂我们？"], ["ji", "每一台，都比前一台多走了一段。朝着第七道门。"]]); },
    ],
    after: [["ji", "四十一组，没有一组回来过。数字不会骗人。"], ["ran", "别瞎想。回去吃饭，今天的鸡蛋我不抢你的。"]],
  },
  {
    title: "掘星者", en: "THE EXCAVATOR", type: "星门", boss: 1, place: "第三道门", time: "20:02", threat: 4, par: 330, start: [30, 190, 0.34], foes: ["jelly", "crab", "limu", "urchin", "boss", "shield", "blade", "yi"],
    text: ["火山口里停着一台矿山机甲，高二十七米。打仗那几年，人们管它叫掘星者。", "门一开，它就会站起来。"],
    goals: ["打开第三道门", "击毁掘星者"],
    stages: [
      function* (K) { K.hazard("jets", 0.5); K.heat(10, 0.6); yield* K.relight("第三道门", { T: 14, mid: () => { K.spawn("shield", 1, { d: 90 }); K.spawn("yi", 4, { a: 2.2, w: 1.4 }); K.pack(9, "back"); } }); yield* K.clear(1, 40); K.cool(); K.calm(); yield* K.talk([["deng", "脚底下在震。它醒了。"]]); },
      function* (K) { K.G.music("boss"); K.heal(1, ""); yield* K.boss("boss", 20, 40, { heat: [9, 0.45], hpK: 2.2, name: "掘星者" }); },
      function* (K) { K.G.music("calm"); yield 0.8; yield* K.talk([["shi", "……别过去……会死……"], ["ran", "它……是在劝我们？"], ["deng", "……回来。都先回来。"]]); },
    ],
    after: [["xi", "它一直挡在门前面。从头到尾，没有追过我们一步。"], ["ji", "它知道我会从右边上。可我从来没跟它打过。"]],
  },
  // ———————————————— 四 · 晶雾 ————————————————
  {
    title: "回声", en: "ECHO", type: "打捞", place: "水晶林入口", time: "03:20", threat: 3, par: 365, start: [-120, -200, 0.5], foes: ["ray", "jelly", "urchin", "crab", "blade", "yi", "ding", "chui"],
    text: ["晶雾从前是人类的数据中心。历史、语言、写给家里的信，全存在水晶里。", "水晶会把声音放大几千倍，每隔一会儿就震出一圈光浪。跳起来，或者飞起来。"],
    goals: ["找回六台存储器", "穿过雾镇"],
    stages: [
      function* (K) { K.hazard("pulse", 0.9); K.heat(8, 0.2); K.say("xi", "雾很大。跟着光柱走，每台存储器里都存着声音。"); const S = ["是个孩子，在背乘法表。", "有人在唱歌。唱到一半，自己笑了。", "「妈，船票买到了。下个月就到家。」", "「七道门全断了。重复，七道门全断了。」", "「它举刀了！往左！」……等一下。这是岳燃的声音。", "「我是沈知潮。这是第……算了，又忘了数到几了。」"]; yield* K.salvage("找回存储器", "box", K.scatter(6, 110, 400, 10), { name: "存储器", on: (g, n) => { K.G.say("xi", S[g - 1], 4.2); if (g === 1) K.spawn("yi", 3, {}); if (g === 2) K.spawn("urchin", 5, { w: 2.6, d: 100 }); if (g === 3) { K.spawn("ding", 2, { a: 1 }); K.spawn("yi", 2, {}); K.heat(10, 0.4); } if (g === 4) K.spawn("chui", 1, { a: -1 }); if (g === 5) { K.spawn("blade", 2, { w: 1.8, d: 90 }); K.pack(8, "back"); } } }); K.goal("清掉追来的", "声音把它们引过来了"); yield* K.clear(0, 70); K.cool(); K.calm(); },
      function* (K) { K.heal(0.3); K.hazard("pulse", 0.5); K.heat(5, 0.2); K.say("xi", "最后一段声音，不是水晶发出来的。是从雾镇里。"); yield* K.street("去雾镇里找声音", "声音在街的另一头", [[["yi", 3], ["ding", 1]], [["blade", 2], ["yi", 2]], [["chui", 1], ["blade", 1], ["yi", 2]]], { on: (i) => i === 1 ? K.say("ran", "又是空的。桌上的灯还开着。") : i === 2 && K.say("ji", "出口三台。拿刀的会接着追。") }); K.cool(); K.calm(); K.say("xi", "找到了，是一台广播。它一直在喊：「往外走，别回头。」"); yield 3; },
      function* (K) { yield* K.lord(); yield* K.talk([["ran", "刚才那个……是我？我没说过那句话。"], ["ji", "声纹一致。百分之百。"]]); },
    ],
    after: [["ji", "有没有可能，是还没说？"], ["deng", "……别信水晶里听见的声音。"]],
  },
  {
    title: "中继塔", en: "THE LISTENERS", type: "占领", place: "西侧高地", time: "04:35", threat: 3, par: 350, start: [-225, -240, -0.48], foes: ["jelly", "crab", "ray", "limu", "pylon", "urchin", "shield", "gunner", "yi", "ding", "chui"],
    text: ["三座中继塔，几百年来只朝一个方向：母星。", "把它们转回来，对准晶雾，就能找到这些声音是从哪一天来的。"],
    goals: ["重启三座中继塔"],
    stages: [
      function* (K) { const [a] = POI.relays; K.hazard("pulse", 0.6); K.heat(8, 0.4); K.goal("重启中继塔", "站进光圈，直到进度充满"); K.say("xi", "站在塔下，剩下的我来。"); yield* K.capture("中继塔 一", a[0], a[1], { fixed: 1, T: 10, mid: () => { K.spawn("ray", 2, {}); K.spawn("yi", 4, { at: a, r: 60 }); } }); yield* K.clear(1, 50); K.cool(); yield* K.talk([["xi", "一号塔上线。有回音了，很深。"]]); },
      function* (K) { const G = K.G, [, b] = POI.relays; K.hazard("pulse", 0.6); K.heal(0.3); K.heat(11, 0.7); K.pack(8, "back"); const f = G.spawn("pylon", b[0] + 8, 0, b[1] - 62, 0); K.say(mate(G), "看见那座塔了吗？它一直在盯着你。"); yield* K.raze("拔掉缚潮塔", [f], { gap: 4, waves: [() => K.spawn("shield", 1, { at: b, r: 34 })] }); K.goal("重启中继塔", "圈里有敌人时进度会停"); yield* K.capture("中继塔 二", b[0], b[1], { fixed: 1, T: 12, mid: () => { K.spawn("limu", 1, { d: 90 }); K.spawn("ding", 3, { w: 2.4 }); } }); yield* K.clear(1, 50); K.cool(); yield* K.talk([["shi", "……第三次……第九次……"], ["xi", "它在报数。第几次的第几次。"]]); },
      function* (K) { const G = K.G, [, , c] = POI.relays; K.hazard("pulse", 0.7); K.heal(0.35); G.spawn("pylon", c[0] - 62, 0, c[1] + 6, 0); G.spawn("pylon", c[0] + 34, 0, c[1] - 66, 0); K.heat(12, 0.9); K.pack(8, "back"); K.goal("最后一座", "两座缚潮塔交叉封锁"); yield* K.capture("中继塔 三", c[0], c[1], { fixed: 1, T: 14, mid: () => { K.support(mate(G, 1), 4); K.spawn("chui", 1, { at: c, r: 60 }); K.spawn("gunner", 2, { at: c, r: 90 }); K.spawn("yi", 3, { at: c, r: 66 }); } }); yield* K.clear(0, 80); K.cool(); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "三座塔都转过来了。这些声音有规律，每一段都从同一句话开头。"], ["xi", "「长明号，离港第一天。」一共四十一段。"], ["deng", "…………"]]); },
    ],
    after: [["zhi", "老灯，我们一共离过几次港？"], ["deng", "一次。你记得的，就是一次。"]],
  },
  {
    title: "棱镜", en: "PRISM", type: "拆除", place: "水晶林深处", time: "06:10", threat: 4, par: 325, start: [0, -230, 0], foes: ["pylon", "ray", "crab", "jelly", "limu", "blade", "gunner", "yi", "ding", "chui"],
    text: ["四座缚潮塔围成一圈，光束在水晶之间来回折。圈子中间就是第四道门的线路。", "水晶能挡光束。躲在后面，等它停下来。"],
    goals: ["拆掉四座缚潮塔"],
    stages: [
      function* (K) { const G = K.G; K.hazard("pulse", 1); K.heat(10, 0.5); K.say("xi", "它们轮流开火，中间有空档。一座一座来。"); const F = [[-200, -100], [210, -80], [230, 260], [-230, 250]].map(([x, z]) => { const q = K.spot(x, z, 13); return G.spawn("pylon", q.x, 0, q.z, 0); }); yield* K.raze("拆掉缚潮塔", F, { gap: 9, waves: [() => K.spawn("yi", 4, {}), () => K.spawn("blade", 2, { w: 1.6, d: 95 }), () => { K.spawn("ding", 3, { a: 1.2 }); K.spawn("gunner", 1, { d: 130 }); }, () => K.spawn("limu", 2, { w: 2, d: 100 }), () => { K.spawn("chui", 1, { a: 2 }); K.spawn("yi", 3, { a: 1.6 }); }], on: (d, n) => { K.heal(0.25); if (n === 3) K.say(mate(G), "一座下去了，光路断了一条！"); if (n === 2) { K.support(mate(G), 5); K.heat(12, 0.8); } if (n === 1) K.say("shi", "……别……关……我还在……听……"); } }); yield* K.clear(1, 60); K.cool(); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["ran", "它刚才那句，听着像真的。"], ["xi", "是真的。水晶里存着一模一样的一句。说话的人，是我。"]]); },
    ],
    after: [["ji", "你什么时候说的？"], ["xi", "……不知道。我不记得。"]],
  },
  {
    title: "雾上", en: "ABOVE THE FOG", type: "空战", place: "晶雾上空", time: "08:00", threat: 4, par: 210, start: [0, -62, 0], foes: ["wing", "ray", "jelly", "pylon"],
    text: ["雾顶上是蚀的航道。它们往寒渊运东西，一趟接一趟。", "变形升空，把这条线切断。"],
    goals: ["切断航道", "追上运输机"],
    stages: [
      function* (K) { K.tut("jet"); K.goal("夺下天空", "变形升空，把蚀翼打下来"); K.say("ji", "雾上面很干净。我喜欢这里。"); K.heat(6, 0.2); K.spawn("wing", 3, { w: 1.4 }); yield 6; yield* K.clear(1, 80); K.spawn("wing", 3, { a: 2.6 }); K.say("xi", "六点钟方向又来三架！"); yield* K.clear(1, 80); K.heal(0.35); K.spawn("wing", 4, { a: 1 }); K.spawn("ray", 2, { elite: true, a: -0.6 }); K.support(mate(K.G), 3); yield* K.clear(1, 90); K.heal(0.3); },
      function* (K) { K.goal("追上运输机", "它装得满，飞得慢，但是很硬"); K.heat(8, 0.6); K.pack(8, "sky"); const ok = yield* K.chase("运输机", [[-160, -120], [-320, 40], [-240, 240], [-20, 300], [200, 230], [360, 60], [280, -190], [40, -310], [-200, -300], [-380, -120]], { hpK: 2.6 }); K.cool(); yield 1; if (ok) { K.prize(K.G.pl.p, 1); yield* K.talk([["xi", "货舱里是氧气罐和饮用水。没有一件武器。"], ["zhi", "它们喝水？"], ["xi", "它们不喝。"]]); } else yield* K.talk([["xi", "让它跑了。不过航线我记下来了。"], ["deng", "寒渊。……还是那里。"]]); },
      function* (K) { yield* K.lord(); },
    ],
    after: [["ji", "蚀不需要氧气。那是运给谁的？"]],
  },
  {
    title: "第四道门", en: "GATE FOUR", type: "星门", boss: 1, place: "第四道门", time: "10:26", threat: 4, par: 240, start: [30, 190, 0.34], foes: ["jelly", "ray", "limu", "urchin", "rival.sui", "shield", "gunner", "yi"],
    text: ["第四道门嵌在一整块水晶里。门动的时候，整片林子都会响。", "黑色的机体又来了一台。这回走得很慢，每一步都很重。"],
    goals: ["打开第四道门", "击败黑色的燧"],
    stages: [
      function* (K) { K.hazard("pulse", 0.7); K.heat(11, 0.6); yield* K.relight("第四道门", { T: 15, mid: () => { K.spawn("gunner", 2, { w: 1.4, d: 125 }); K.spawn("shield", 1, { d: 90 }); K.spawn("yi", 3, { a: 2.4 }); K.pack(9, "back"); } }); yield* K.clear(1, 40); K.cool(); K.calm(); yield* K.talk([["xi", "你们听。整片林子都在说话。"], ["xi", "全是我们的声音。四十一遍。"]]); },
      function* (K) { K.heal(1, ""); K.G.music("boss"); K.say("ran", "雾里那个大块头……那是我的机体！"); yield 2.4; yield* K.rival("sui", { sig: 1, hpK: 1.75, intro: ["黑色的燧", "雾里走出来的重炮机"], goal: ["击败黑色的燧", "炮火很重，贴上去打，或者从天上打"] }); K.G.music("calm"); yield 0.8; yield* K.talk([["ran", "它挨打的时候往前站。……我也这样。"], ["xi", "因为那就是你。"], ["xi", "时间我拼出来了。长明号已经出发过四十一次。四十一次，都失败了。"], ["xi", "每失败一次，潮心就把船和船上的人拉回离港那天。拉不回去的，留在原地，就成了蚀。"], ["zhi", "所以我们一路打过来的……"], ["xi", "是前四十一次的我们自己。"]]); },
    ],
    after: [["ran", "……那我刚才开炮打的，是谁？"], ["xi", "还有一件事。第一次的知潮，好像一直没被拉回去。她还在。"]],
  },
  // ———————————————— 五 · 寒渊 ————————————————
  {
    title: "寒潮", en: "COLD SNAP", type: "死守", place: "冰原热泉区", time: "00:15", threat: 4, par: 420, start: [0, -62, 0], foes: ["urchin", "ray", "jelly", "crab", "limu", "blade", "shield", "yi", "ding", "chui"],
    text: ["寒渊底下，是人类最大的生命维持基地。冰层下面有水，有氧，还有种子。", "风一来，装甲会从外往里冻。只有热泉口旁边是暖和的。撑到支援赶来。"],
    goals: ["撑到支援赶来", "守住暖井镇"],
    stages: [
      function* (K) { K.vents(4, 50, 150); K.hazard("cold", 1); K.heat(9, 0.4); K.say("xi", "记住热泉口的位置。寒潮一来，马上过去。"); yield* K.survive("撑到支援赶来", 115, [() => K.spawn("yi", 4, { w: 2 }), () => K.spawn("ray", 2, {}), () => { K.spawn("chui", 1, { d: 90 }); K.spawn("ding", 2, { a: 1.4 }); }, () => { K.heat(11, 0.6); K.spawn("limu", 1, { d: 95 }); }, () => { K.heal(0.2); K.spawn("ray", 2, { a: 2.4 }); K.spawn("yi", 3, {}); }, () => { K.spawn("shield", 1, { d: 90 }); K.spawn("blade", 2, { a: 2.6, w: 1, d: 95 }); }, () => K.pack(10, "back")], { every: 15 }); K.say(mate(K.G), "到了到了！让开，这边交给我。"); K.support(mate(K.G), 6); yield 2.5; K.goal("清掉剩下的", "支援到了，反击"); yield* K.clear(1, 45); K.cool(); K.calm(); },
      function* (K) { K.heal(0.35); K.heat(5, 0.2); K.say("xi", "风又要来了。暖井镇的供暖还开着，进镇子里去。"); yield* K.street("退进暖井镇", "镇子里有暖气，也有它们", [[["yi", 3], ["shield", 1]], [["chui", 1], ["ding", 2], ["yi", 2]], [["blade", 2], ["yi", 3]]], { on: (i) => i === 0 ? K.say("ran", "举盾的堵在街上。绕不过去就砍碎它。") : i === 1 && K.say("deng", "这口井烧了几百年，没人管，也没灭。") }); K.cool(); yield 1; },
      function* (K) { yield* K.lord(); yield* K.talk([["ji", "……好冷。"], ["ran", "你机舱里有暖气。"], ["ji", "看着就冷。"]]); },
    ],
    after: [["xi", "冰底下的仓库是满的。氧气、水、电池，码得整整齐齐。"], ["xi", "每一箱都印着「长明号」。一共四十一批。"]],
  },
  {
    title: "热井", en: "HEAT WELLS", type: "据守", place: "双井口", time: "02:40", threat: 4, par: 310, start: [0, -62, 0], foes: ["crab", "urchin", "ray", "limu", "jelly", "blade", "shield", "yi", "ding", "chui"],
    text: ["两口热井给第五道门保温。井停了，门座会冻裂。", "寒潮会来。井口旁边是暖和的，敌人也知道。"],
    goals: ["守住热井"],
    stages: [
      function* (K) { const Q = [[-80, 40], [100, 50]].map(([x, z]) => K.spot(x, z, 14)); K.G.haz.heatAt(Q); K.hazard("cold", 0.9); yield* K.talk([["xi", "两口井都还热着。守住它们，自己也别冻着。"]]);
        yield* K.guard([[Q[0].x, Q[0].z, "热井 一"], [Q[1].x, Q[1].z, "热井 二"]], { need: 1, hp: 5200, waves: [
          (A) => { K.heat(10, 0.4); K.spawn("yi", 4, { at: [-190, 60], r: 28, goal: A[0] }); K.spawn("ray", 2, {}); },
          (A) => { K.heat(11, 0.6); K.spawn("crab", 1, { at: [220, 60], goal: A[1] }); K.spawn("blade", 1, { at: [190, 90], goal: A[1] }); K.spawn("ding", 3, { at: [-60, 210], r: 34, goal: A[0] }); },
          (A) => { K.heat(12, 0.8); K.say("xi", "北面和东面一起来了！"); K.spawn("limu", 1, { at: [210, 80], goal: A[1] }); K.spawn("chui", 1, { at: [0, 210], r: 20, goal: A[0] }); K.spawn("ray", 3, { at: [100, 240], r: 40, y: 45 }); K.support(mate(K.G), 4); },
          (A) => { K.heat(13, 0.9); K.say("deng", "最后一轮了。撑住。"); K.spawn("shield", 1, { at: [-190, 60], goal: A[0] }); K.spawn("blade", 2, { at: [-180, 20], r: 26, goal: A[0] }); K.spawn("crab", 1, { at: [220, 20], goal: A[1], elite: true }); K.spawn("yi", 3, { at: [60, 210], r: 30, goal: A[1] }); } ] });
        K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "井保住了。声呐上有个影子，很长，绕着井口转了一圈，走了。"], ["ji", "多长？"], ["xi", "……屏幕放不下。"]]); },
    ],
    after: [["ji", "出港以来的战斗记录，我全看了一遍。它们打推进器，打武器，打船的引擎。"], ["ji", "打中驾驶舱的，零次。"]],
  },
  {
    title: "裂冰", en: "BROKEN ICE", type: "竞速", place: "冰河主道", time: "04:18", threat: 4, par: 370, start: [-300, 60, 1.6], foes: ["ray", "urchin", "wing", "jelly", "crab", "blade", "gunner", "yi", "ding", "chui"],
    text: ["冰面在裂。沿着冰河主道冲过去，抢在它们前面，把航标一个个点亮。", "路上有暖和的地方，不多。"],
    goals: ["点亮航标", "击退追兵"],
    stages: [
      function* (K) { K.vents(3, 90, 220); K.hazard("cold", 0.7); K.heat(9, 0.7); K.say("xi", "冰撑不了多久，快！"); yield* K.race("点亮航标", [[-200, 130], [-90, 30], [40, 120], [180, 200], [300, 90], [230, -70], [90, -170], [-60, -210]], { T: 32, add: 12, why: "冰面塌了", at: { 1: () => K.pack(8, "front"), 2: () => K.spawn("ray", 2, {}), 4: () => { K.spawn("wing", 2, { a: 0.4 }); K.say(mate(K.G), "头顶有人！"); }, 6: () => { K.pack(10, "back"); K.spawn("yi", 3, { d: 95 }); } } }); },
      function* (K) { K.heal(0.35); K.vents(2, 40, 110, [K.G.pl.p.x, K.G.pl.p.z]); K.hazard("cold", 0.8); K.goal("击退追兵", "航标亮了，它们沿着光找过来"); K.heat(12, 0.8); K.spawn("ray", 3, { elite: true }); K.spawn("yi", 4, { w: 2 }); yield 9; K.spawn("blade", 2, { a: 1.2, w: 1, d: 95 }); K.spawn("gunner", 1, { a: 0.2, d: 130 }); K.spawn("wing", 2, { a: -1 }); yield* K.clear(1, 80); K.heal(0.3); yield* K.street("追进暖井镇", "它们从那里出来", [[["yi", 3], ["ding", 2]], [["chui", 1], ["blade", 1], ["yi", 2]], [["gunner", 1], ["blade", 2], ["yi", 2]]], { on: (i) => i === 2 && K.say("ji", "最后一段。两台拿刀的一起上，别站中间。") }); K.cool(); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "航标全亮了。冰下那个影子，也跟着光在走。"]]); },
    ],
    after: [["ran", "刚才冰塌的时候，有台蚀从底下把我顶上来了。"], ["ji", "我看见了。它自己没上来。"]],
  },
  {
    title: "飞痕", en: "CONTRAIL", type: "空战", place: "寒渊高空", time: "06:52", threat: 5, par: 250, start: [-120, -200, 0.4], foes: ["wing", "ray", "urchin", "rival.ting"],
    text: ["天上有一道飞痕，转弯的角度和白霁一模一样。", "白霁说：我去。长明号说：不许一个人去。"],
    goals: ["赢下空战", "击败黑色的霆"],
    stages: [
      function* (K) { K.goal("赢下空战", "先清掉它的护航"); K.heat(6, 0.4); K.say("ji", "它在画我的八字。画得太圆了。"); K.spawn("wing", 4, { w: 1.4 }); yield 6; yield* K.clear(1, 90); K.heal(0.3); K.spawn("wing", 3, { a: 2.6 }); K.spawn("ray", 2, { elite: true, a: 0.6 }); K.support(mate(K.G), 3); yield* K.clear(1, 80); K.cool(); K.heal(0.4); },
      function* (K) { K.heal(0.7, ""); K.G.music("boss"); K.say("ji", "有人在用我的飞法。真难看。"); yield 2; yield* K.rival("ting", { hpK: 1.75, elite: true, intro: ["黑色的霆", "最快的那一台"], goal: ["击败黑色的霆", "它快，但是很脆，用导弹逼它躲"] }); K.G.music("calm"); yield* K.talk([["ji", "它最后那个转弯，比我的好。"], ["xi", "……你记下来了？"], ["ji", "记下来了。明天练。"]]); },
    ],
    after: [["zhi", "它不是在学我们。它是还记得。"], ["xi", "记得什么？"], ["ji", "记得上一次，是怎么输的。"]],
  },
  {
    title: "第五道门", en: "GATE FIVE", type: "星门", boss: 1, place: "第五道门", time: "09:33", threat: 5, par: 370, music: "boss", start: [30, 190, 0.34], foes: ["ray", "urchin", "jelly", "crab", "eel", "blade", "yi", "rival.sui2"],
    text: ["基地有一根加热管，一百米长。它在冰下活了过来，绕着第五道门转了很多年。", "它潜下去的时候，看水面的泡沫；它张嘴的时候，打它的喉咙；身上鼓起来的冷却罐也能打爆。"],
    goals: ["打开第五道门", "击沉潜蛟"],
    stages: [
      function* (K) { K.G.haz.heatAt([{ x: LX, z: LZ }]); K.hazard("cold", 0.7); K.heat(11, 0.6); K.say("xi", "门脚下是暖的，站在圈里就不怕寒潮。"); yield* K.relight("第五道门", { T: 16, mid: () => { K.spawn("yi", 4, {}); K.spawn("blade", 2, { a: 2, w: 1, d: 95 }); K.pack(9, "back"); } }); yield* K.clear(1, 40); K.cool(); K.calm(); yield* K.talk([["xi", "冰在响。它从西南边过来了，朝着门。"]]); },
      function* (K) { K.heal(1, ""); yield* K.boss("eel", -210, -330, { hpK: 1.05, arena: POI.serpent, heat: [6, 0.25] }); },
      function* (K) { K.G.music("calm"); yield* K.talk([["shi", "……氧气……够的……留下来……"], ["zhi", "…………"], ["ran", "它……是在求我们？"], ["zhi", "它们不是来杀我们的。它们只是不想让我们再死一次。"], ["ran", "老灯。这些事，你早就知道？"], ["deng", "四十一次。我全都记得。"], ["ran", "你看着我们死了四十一次，一句话都没说？"], ["deng", "…………"], ["ran", "我不干了。"]]);
        const k = yield* K.choose("ran", "岳燃关了通讯，往冰原外面飞。", [{ k: "chase", t: "追上去", d: "先打赢他，再把话说完", say: [["zhi", "岳燃，站住。"], ["ran", "想让我回去？先打赢我！"]] }, { k: "gone", t: "让他走", d: "这是他自己的决定", say: [["zhi", "……让他走吧。"], ["ji", "二号机的信号，断了。"]] }]); if (k !== "chase") return;
        K.bar("sui"); K.enter(K.G.U.id === "ting" ? "ting" : "lan"); K.heal(1, ""); K.G.music("boss"); yield* K.rival("sui2", { own: 1, hpK: 1.1, name: "岳燃 · 燧", intro: ["岳燃 · 燧", "他没有下重手。你也别"], goal: ["拦住岳燃", "他炮火重、转身慢。贴上去打"], ally: 1 }); K.G.music("calm"); K.bar(null); K.heal(0.6, ""); yield* K.talk([["ran", "……行了行了，我输了。手下留情没看出来啊？"], ["zhi", "一起走到第七道门。然后我们自己选。"], ["ran", "说好了。这次谁都别瞒谁。"]]); },
    ],
    after: [["xi", "五道门了。还剩两道。"], ["deng", "是我没说。该骂。"]],
  },
  // ———————————————— 六 · 铁坟 ————————————————
  {
    title: "坠舰带", en: "FALLING HULLS", type: "竞速", place: "四十一艘船的残骸带", time: "22:05", threat: 4, par: 380, start: [-320, -120, 1.2], foes: ["urchin", "jelly", "wing", "crab", "limu", "blade", "shield", "yi", "ding", "chui"],
    text: ["轨道上全是船。四十一艘，每一艘都叫长明号，每一艘都坐着四百一十二个人。", "残骸还在往下掉。看见红圈就跑。"],
    goals: ["穿过残骸带", "清出落脚点"],
    stages: [
      function* (K) { K.hazard("debris", 1); K.heat(8, 0.7); K.say("xi", "头顶在掉东西！沿着路标走，那些地方上面是空的。"); yield* K.race("穿过残骸带", [[-220, -40], [-110, 60], [-20, -80], [90, -160], [210, -90], [280, 60], [150, 130]], { T: 30, add: 13, why: "被困在残骸带里了", at: { 1: () => K.pack(8, "front"), 3: () => { K.spawn("yi", 4, { d: 100 }); K.say("deng", "断成两截的那艘，是第九次。"); }, 5: () => { K.pack(10, "back"); K.spawn("wing", 2, { a: 0.3 }); } } }); },
      function* (K) { K.hazard("debris", 0.7); K.heal(0.35); K.heat(11, 0.8); K.goal("清出落脚点", "它们不让你靠近那些船"); K.spawn("blade", 2, { w: 1.6, d: 95 }); K.spawn("shield", 1, { a: -0.9, d: 100 }); K.spawn("limu", 1, { a: 1.2, d: 100 }); yield 9; K.spawn("yi", 4, { a: 2.6 }); K.spawn("ding", 2, { a: -1 }); yield* K.clear(); K.heal(0.3); yield* K.camp("清出一条路", "它们守着最近的那一艘", [["chui", 2], ["yi", 3]]); K.cool(); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "每一艘的舷号都一样。长明。"], ["deng", "第三次，第十七次，第二十六次……我都认得。"]]); },
    ],
    after: [["xi", "最外面那艘，甲板还是温的。"], ["zhi", "……那是上一个我。"], ["deng", "…………"]],
  },
  {
    title: "四百一十二", en: "FOUR HUNDRED TWELVE", type: "探索", place: "第一艘长明号", time: "23:30", threat: 2, par: 225, start: [0, -200, 3.14], foes: ["blade", "yi"],
    text: ["这里不用急。走进船舱里看看，他们没来得及做完的事，都还在。", "守在这里的蚀不会主动追你。别去惹它们。"],
    goals: ["找到六件东西"],
    stages: [
      function* (K) { K.hazard("debris", 0.8); K.heat(0, 0); K.say("xi", "六个信号，都很弱。慢慢来。"); const S = ["食堂。一封信，写了一半：「等到了那边，我想先……」", "医疗室。一份礼物，没拆。卡片上写着：给白霁，十七岁。", "一块生日蛋糕，只切了一刀。蜡烛还插着。", "乘员名单，四百一十二个名字。第三页，有我。", "驾驶舱。操纵杆底下压着一张字条，是知潮的字。", "一卷录像。标签上写着：第一次。"]; yield* K.salvage("找到他们留下的东西", "plate", K.scatter(6, 100, 360, 10, [0, -80]), { name: "遗物", on: (g) => { K.G.say("xi", S[g - 1], 4); if (g === 5) K.spawn("yi", 3, { w: 2, d: 120 }); } }); K.spawn("blade", 2, { w: 2, d: 95 }); K.goal("离开这艘船", "有几台醒了。它们以为你要拿走东西"); yield* K.clear(0, 80); K.cool(); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "录像里，你把第七道门打开了。门一开，船上的人全都……"], ["xi", "只剩你一个人，坐在机甲里。"], ["zhi", "然后她启动了潮心。"]]); },
    ],
    after: [["deng", "那是第一次。后面，还有四十次。"]],
  },
  {
    title: "护盾塔", en: "SHIELD TOWERS", type: "拆除", place: "船骨拼成的壳", time: "01:12", threat: 5, par: 320, start: [0, -200, 3.14], foes: ["pylon", "crab", "limu", "jelly", "wing", "urchin", "shield", "gunner", "blade", "yi", "ding", "chui"],
    text: ["蚀把几艘长明号的龙骨拼成了一座壳，扣在第六道门上。四座缚潮塔给它供着护盾。", "把塔拆了，壳自己会塌。"],
    goals: ["摧毁四座缚潮塔"],
    stages: [
      function* (K) { const G = K.G; K.hazard("debris", 0.6); K.heat(13, 1); K.pack(9, "front"); K.say("ran", "我的妈呀，那么大一个。"); const T = [[-92, -262], [96, -268], [-150, -345], [150, -350]].map(([x, z]) => G.spawn("pylon", x, 0, z, 0)); yield* K.raze("摧毁缚潮塔", T, { gap: 8, waves: [() => K.spawn("wing", 3), () => { K.spawn("shield", 1, { elite: true, d: 95 }); K.spawn("gunner", 2, { w: 1.6, d: 130 }); }, () => K.spawn("limu", 2, { w: 2, d: 100 }), () => K.spawn("yi", 5, { w: 3 }), () => K.spawn("ding", 3), () => K.spawn("wing", 3), () => { K.spawn("chui", 1, { d: 90 }); K.spawn("blade", 1, { d: 95 }); }], on: (d, n) => { K.heal(0.28); if (n === 3) K.say("xi", "护盾在掉！继续！"); if (n === 2) { K.say(mate(G), "左右都是，我替你压住一边！"); K.support(mate(G), 5); } if (n === 1) K.say("shi", "……不要……拆……我的……船……"); } }); yield* K.clear(1, 60); K.cool(); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "壳塌了。门露出来了。"], ["ran", "它刚才说「我的船」。"], ["xi", "它没说错。那就是它的船。"]]); },
    ],
    after: [["zhi", "老灯，你以前总说别听。"], ["deng", "因为我听了四十一次。"]],
  },
  {
    title: "归队", en: "ROLL CALL", type: "护送", place: "舰队中轴", time: "02:44", threat: 5, par: 380, start: [-60, -230, 0.2], foes: ["crab", "urchin", "ray", "wing", "limu", "rival.lan2", "blade", "shield", "yi", "chui"],
    text: ["四十一份乘员名单都装上了运输艇，要送回船队中间，立在第六道门底下。", "黑色的澜在附近。它也认得这条路。"],
    goals: ["护送名单", "击退黑色的澜"],
    stages: [
      function* (K) { K.hazard("debris", 0.6); K.heat(9, 0.5); K.say("xi", "慢慢走。船上是四百一十二个名字，四十一遍。"); yield* K.escort("运输艇", [[-40, -190], [-190, -120], [-200, 60], [-60, 150], [LX - 36, LZ - 44]], { label: "护送名单", to: "第六道门", hp: 6400, sp: 19, at: [
        [0.08, (S) => K.spawn("yi", 4, { at: [S.p.x + 95, S.p.z], r: 26, goal: S })], [0.24, (S) => { K.spawn("blade", 2, { at: [S.p.x - 100, S.p.z + 20], r: 26, goal: S }); K.heat(10, 0.7); }], [0.42, () => { K.spawn("wing", 2, { a: 0.4 }); K.spawn("ray", 2, { a: -0.8 }); }], [0.58, (S) => { K.spawn("limu", 1, { at: [S.p.x, S.p.z + 110], goal: S }); K.support(mate(K.G), 4); }], [0.76, (S) => { K.spawn("chui", 1, { at: [S.p.x + 90, S.p.z + 40], r: 14, goal: S }); K.spawn("yi", 2, { at: [S.p.x + 80, S.p.z + 70], r: 20, goal: S }); K.spawn("shield", 1, { at: [S.p.x - 90, S.p.z + 60], goal: S, elite: true }); }]] }); K.say("xi", "到了。放下来，立好。"); yield* K.clear(1, 45); K.cool(); K.calm(); yield 1; },
      function* (K) { K.heal(0.8, ""); K.G.music("boss"); K.say("xi", "来了。它一直跟在后面，等我们把东西放下。"); yield 2.4; yield* K.rival("lan2", { hpK: 1.5, learn: 3, elite: true, name: "黑色的澜 · 送行", intro: ["黑色的澜 · 送行", "它跟了一路，没有开火"], goal: ["击败黑色的澜", "你常往哪边闪，它就先封住哪边"] }); K.G.music("calm"); yield* K.talk([["ran", "它明明能从背后偷袭。"], ["xi", "它没有。我不知道为什么。"], ["zhi", "……它一直没想赢。"]]); },
    ],
    after: [["deng", "都到齐了。可以开门了。"]],
  },
  {
    title: "第六道门", en: "GATE SIX", type: "星门", boss: 1, place: "第六道门", time: "04:01", threat: 5, par: 440, start: [30, 190, 0.34], foes: ["jelly", "crab", "limu", "urchin", "boss", "rival.sui2", "rival.ting2", "blade", "shield", "yi", "ding"],
    text: ["第六道门立在四十一艘船中间。", "阿汐说，熔原那台掘星者的信号又出现了。它用船的钢，把自己重新长了出来。"],
    goals: ["打开第六道门", "击退守门的两台", "击毁掘星者 · 复"],
    stages: [
      function* (K) { K.hazard("debris", 0.6); K.heat(12, 0.7); yield* K.relight("第六道门", { T: 16, mid: () => { K.spawn("shield", 1, { d: 90, elite: true }); K.spawn("yi", 4, { a: 2, w: 1.4 }); K.spawn("ding", 2, { a: -1 }); K.pack(10, "back"); } }); yield* K.clear(1, 40); K.cool(); K.calm(); },
      function* (K) { K.heal(0.7, ""); K.say("shi", "……零件……我有……很多……"); yield 1.6; if (K.tale.away(K.G.chap)) { yield* K.talk([["xi", "守门的两台里……有一台是岳燃。"], ["ran2", "你们一直在重复同一个错误。"], ["ran2", "我不想再看着你们死一次。"]]); } yield* K.rival(["ting2", "sui2"], { hpK: 0.72, d: 110, names: K.tale.away(K.G.chap) ? [null, "岳燃 · 燧"] : null, ally: K.tale.away(K.G.chap) ? 2 : 0, goal: ["守门的两台", "先打掉脆的那台，别让它们夹住你"] }); if (K.tale.away(K.G.chap)) yield* K.talk([["ran2", "……打不过你。从来都打不过。"], ["zhi", "岳燃，回来。剩下的路，你帮我看着。"], ["ran2", "……就这一次。"]]); K.heal(0.4); },
      function* (K) { K.G.music("boss"); K.heal(1, ""); yield* K.talk([["xi", "地底下又站起来一台。这个外形……"], ["ran", "掘星者？那台不是拆了吗？"], ["shi", "……坏掉的……再长出来……就好……"]]); yield* K.boss("boss", 0, -20, { elite: true, hpK: 1.15, name: "掘星者 · 复", heat: [10, 0.6] }); },
      function* (K) { K.G.music("calm"); yield* K.talk([["xi", "六道。只剩最后一道了。"], ["xi", "它们停火了。所有的蚀，都在往归墟退。"], ["deng", "你们一直认为自己是在拯救人类。"], ["deng", "但有一个人，已经为此付出了四十一次代价。"]]); },
    ],
    after: [["ji", "第一次的她，什么都试过。提前撤离，换开门的顺序，一个人去，换人去。"], ["xi", "都没用？"], ["ji", "四十一次，都没用。所以她才不想让我们去。"]],
  },
  // ———————————————— 七 · 归墟 ————————————————
  {
    title: "黑日", en: "BLACK SUN", type: "扫荡", place: "归墟外缘", time: "——", threat: 5, par: 220, maw: 1, start: [0, -62, 0], foes: ["jelly", "urchin", "ray", "crab", "limu", "wing", "maw", "blade", "gunner", "yi", "ding", "chui"],
    text: ["归墟没有白天黑夜。太阳是黑的，星球是碎的。", "地上有几个看不见底的漩涡，会把你往里拖。远处那个巨大的影子，还没有醒。"],
    goals: ["在漩涡之间打开一条路"],
    stages: [
      function* (K) { const L = [[-110, 90], [120, 110], [-10, -210]]; K.wells(L); K.heat(13, 0.9); K.pack(10, "front"); K.say("xi", "离那些漩涡远一点。推进能挣脱出来，冲刺更快。"); K.goal("打开一条路", "把敌人引到漩涡边上，小的会被吸进去"); K.spawn("ray", 3, {}); yield* K.kills(34, "打开一条路"); K.heal(0.25); K.spawn("blade", 2, { w: 1.8, d: 95 }); K.spawn("limu", 1, { a: 1.4, d: 100 }); yield 8; K.spawn("gunner", 1, { d: 130 }); K.spawn("yi", 5, { a: 2.6 }); K.spawn("wing", 2, { a: 0.4 }); yield* K.clear(1, 80); K.heal(0.3); K.heat(14, 1); K.spawn("chui", 2, { w: 1.8 }); K.spawn("ding", 3, { a: -1 }); yield* K.clear(); K.cool(); },
      function* (K) { yield* K.lord(); yield* K.talk([["ran", "这里以前是什么？"], ["xi", "潮心第一次启动的地方。七道门，最后都连到这里。"], ["zhi", "那她就在里面。"], ["deng", "…………"]]); },
    ],
    after: [["xi", "门框上刻着一行字：「回去吧。」知潮，是你的笔迹。"]],
  },
  {
    title: "巢心", en: "HEART OF THE NEST", type: "拆巢", place: "归墟内环", time: "——", threat: 5, par: 430, maw: 1, start: [0, -62, 0], foes: ["jelly", "urchin", "crab", "limu", "ray", "pylon", "maw", "blade", "shield", "gunner", "yi", "ding", "chui"],
    text: ["蚀在六颗星球上来来回回，最后都回到这里。它们守着一台很大的机器。", "拆掉外面的巢，上中间那座控制台看看。"],
    goals: ["拆掉蚀巢", "夺下控制台"],
    stages: [
      function* (K) { const G = K.G; K.wells([[0, 150]]); K.heat(11, 0.7); const F = [["nest", -290, 60], ["nest", 300, 60], ["nest", 20, -340], ["pylon", 190, -190]].map(([t, x, z]) => { const q = K.spot(x, z, 16); return G.spawn(t, q.x, 0, q.z, 0, { hpK: 1.2 }); }); yield* K.raze("拆掉蚀巢", F, { gap: 9, waves: [() => K.spawn("blade", 2, { w: 1.6, d: 95 }), () => K.spawn("ding", 4, { w: 2.2 }), () => { K.spawn("shield", 1, { d: 95 }); K.spawn("gunner", 2, { w: 1.6, d: 130 }); }, () => K.spawn("yi", 5, { w: 3 }), () => K.spawn("chui", 2, { w: 1.6 }), () => K.spawn("jelly", 5, { a: 1 })], on: (d, n) => { K.heal(0.25); if (n === 2) K.support(mate(G), 5); if (n === 1) K.say("shi", "……还差……一个……人……"); } }); yield* K.clear(2, 40); },
      function* (K) { K.wells([[-120, 130], [120, 130]]); K.heal(0.4); K.heat(12, 0.8); K.goal("夺下控制台", "站进光圈，直到进度充满"); yield* K.capture("控制台", 0, 20, { kind: "desk", T: 15, mid: () => { K.spawn("limu", 2, { w: 2.4, d: 95 }); K.spawn("ray", 3, {}); K.pack(10, "back"); K.support(mate(K.G), 4); } }); yield* K.clear(0, 80); K.cool(); K.calm(); },
      function* (K) { yield* K.lord(); yield* K.talk([["xi", "这是归航网络的总图。七道门不是一条路，是一台机器。"], ["xi", "门全打开，就能把一个文明从大蚀里隔出来。可它得有一个锚点，一个不会变的人。"], ["zhi", "锚点是谁？"], ["xi", "……第一次的你。"]]); },
    ],
    after: [["deng", "知潮，回来以后，来机库找我一趟。"]],
  },
  {
    title: "三个影子", en: "THREE SHADOWS", type: "决斗", place: "黑日之下", time: "——", threat: 5, par: 320, maw: 1, music: "boss", start: [0, -62, 0], foes: ["rival.lan2", "rival.sui2", "rival.ting2", "urchin", "maw"],
    text: ["通往第七道门的路上站着三台机体。一台像「澜」，一台像「燧」，一台像「霆」。", "它们一台一台地上来，像是商量好的。"],
    goals: ["击败黑色的澜", "击败黑色的燧", "击败黑色的霆"],
    stages: [
      function* (K) { K.say("ran", "它们不一起上？"); yield 1.6; K.say("xi", "……它们在排队。"); yield 1.6; yield* K.rival("lan2", { learn: 4, hpK: 1.4, intro: ["黑色的澜", "第一个"], goal: ["击败黑色的澜", "它会用你上次用过的连招"] }); K.heal(0.5); K.prize(K.G.pl.p, 0); yield 2; },
      function* (K) { K.heal(0.6, ""); K.wells([[0, 130]]); yield* K.rival("sui2", { learn: 4, hpK: 1.25, intro: ["黑色的燧", "第二个"], goal: ["击败黑色的燧", "炮火很重，贴上去打，或者从天上打"] }); K.heal(0.5); K.prize(K.G.pl.p, 0); yield 2; },
      function* (K) { K.heal(0.6, ""); K.calm(); yield* K.rival("ting2", { learn: 4, hpK: 1.4, elite: true, intro: ["黑色的霆", "最后一个"], goal: ["击败黑色的霆", "它快，但是很脆，用导弹逼它躲"] }); K.prize(K.G.pl.p, 1); K.G.music("calm"); yield* K.talk([["ji", "它倒下之前敬了个礼。"], ["ran", "学你的？"], ["ji", "我从来不敬礼。"], ["xi", "第三十八次，你敬过。录像里有。"]]); },
    ],
    after: [["zhi", "老灯。操纵杆底下那些字条，是谁写的？"], ["deng", "……你自己写的。"], ["zhi", "我写竖，从来不带钩。"], ["deng", "……早点睡。明天还有一仗。"]],
  },
  {
    title: "最后一把钥匙", en: "THE LAST KEY", type: "护送", place: "第七道门前路", time: "——", threat: 5, par: 410, maw: 1, start: [0, -120, 0], foes: ["crab", "limu", "urchin", "ray", "wing", "jelly", "maw", "blade", "shield", "yi", "ding", "chui"],
    text: ["第七道门的钥匙早就不在了。长明号把主炉拆下一块，装上了运输艇。", "拆掉它，长明号就再也跳不了了。老灯说：那就不跳了。"],
    goals: ["护送门钥", "守住门座"],
    stages: [
      function* (K) { K.wells([[-150, 60], [170, 40]]); K.heat(11, 0.7); K.say("xi", "这一块，是长明号的心。没有它，氧气只够三天。"); yield* K.escort("门钥艇", [[0, -60], [120, -20], [130, 130], [-20, 170], [LX, LZ - 60]], { label: "护送门钥", to: "第七道门", hp: 14000, sp: 17, at: [
        [0.08, (S) => { K.spawn("yi", 4, { at: [S.p.x - 95, S.p.z + 30], r: 26, goal: S }); K.spawn("ray", 2, {}); }], [0.26, (S) => { K.spawn("blade", 2, { at: [S.p.x + 100, S.p.z], r: 26, goal: S }); K.heat(12, 0.8); }], [0.45, (S) => { K.spawn("limu", 1, { at: [S.p.x, S.p.z + 110], goal: S }); K.spawn("wing", 2, { a: 0.5 }); K.support(mate(K.G), 4); }], [0.65, (S) => { K.spawn("ding", 3, { at: [S.p.x - 90, S.p.z + 60], r: 30, goal: S }); K.spawn("yi", 4, { at: [S.p.x + 90, S.p.z + 40], r: 28, goal: S }); }], [0.84, (S) => { K.spawn("crab", 1, { at: [S.p.x - 100, S.p.z + 20], goal: S, elite: true }); K.spawn("ray", 3, {}); }]] }); K.calm(); K.heal(0.4); },
      function* (K) { K.heat(13, 0.9); K.say("deng", "给我九十秒。我亲自装。"); yield* K.survive("守住门座", 90, [() => K.spawn("chui", 2, { w: 2 }), () => K.spawn("ray", 3, {}), () => { K.spawn("limu", 1, { d: 100 }); K.spawn("yi", 5, { a: 2.6 }); }, () => { K.heal(0.25); K.spawn("wing", 3, {}); }, () => { K.spawn("shield", 1, { elite: true, d: 95 }); K.spawn("blade", 2, { elite: true, w: 2, d: 100 }); K.support(mate(K.G), 5); }, () => K.pack(12, "back")], { every: 14 }); yield* K.clear(2, 40); K.cool(); },
      function* (K) { yield* K.lord(); yield* K.talk([["deng", "装好了。"], ["xi", "长明号剩下的电，只够开一次门。"]]); },
    ],
    after: [["zhi", "老灯，要是这次也不行呢？"], ["deng", "那我就再抄一遍。……没什么。去吧。"]],
  },
  {
    title: "第七道门", en: "THE SEVENTH GATE", type: "终局", boss: 1, final: true, place: "归墟中心", time: "——", threat: 5, par: 530, music: "final", start: [0, -235, 3.14], foes: ["urchin", "jelly", "ray", "maw", "wing", "rival.one", "blade", "yi", "ding", "chui"],
    text: ["船上四百一十二个人，都知道了。没有人要求你一定要赢。", "门口张着一只巨大的眼睛。那是大蚀本身。把它逼退，门才露得出来。", "然后，去见第一次的自己。"],
    goals: ["杀出一条路", "击退归墟", "见到第一次的自己"],
    stages: [
      function* (K) { K.goal("最后一段路", "它知道你来了"); K.heat(17, 1.6); K.pack(12, "front"); K.spawn("yi", 5, { w: 1.8 }); K.spawn("ding", 2, {}); yield* K.talk([["deng", "钥匙装好了。这一次，三个人一起去。"], ["zhi", "好。一起去。"]]); yield* K.kills(46, "杀出一条路"); K.heal(0.4); K.spawn("chui", 1, {}); K.spawn("blade", 2, { w: 1.6, d: 95 }); K.pack(10, "back"); yield* K.clear(0, 60); K.cool(); K.heal(0.6); K.say("shi", "……回去……吧……"); yield 3; },
      function* (K) { K.heal(1, ""); yield* K.boss("maw", 0, -400, { heat: [8, 0.35], hpK: 0.62 }); },
      function* (K) { const G = K.G, T = K.tale, a = T.get("note") === "open", b = T.get("ran") === "chase"; G.music("calm"); K.cool(); K.heal(1, ""); yield* K.talk([["xi", "门口空了。里面……走出来一台澜。"], ["one", "你终于走到这里了。"], ["zhi", "你就是第一次的我。"], ["one", "四十一次，我都看着他们死。这一次，别过去。"]]); K.enter("lan"); G.music("final");
        if (b) G.later(24, () => G.rival && (K.say("ran", "别一个人扛！这一炮算我的！"), K.support("ran", 3))); if (a) G.later(44, () => G.rival && (K.say("ji", "她的出招我全算出来了。现在！"), K.support("ji", 3)));
        yield* K.rival("one", { hpK: 1.7, learn: 4, elite: true, name: "第一次的沈知潮", intro: ["第一次的沈知潮", "两台澜，面对面"], goal: ["见到第一次的自己", "她一个人试了四十一次。你们有三个人，多换人"], ally: 1 }); G.music("calm"); K.heal(1, "");
        yield* K.talk([["one", "我已经替你们选择了四十一次。"], ["one", "这一次，我不想再替你选择了。"], ["one", "那么，你准备怎么做？"]]);
        const E = ENDS, L = [{ k: "a", t: "松手", d: "让时间往前走。会怎么样，谁也不知道", say: E.a.pre }, { k: "b", t: "不松手", d: "再来一次。下一次，也许就行了", say: E.b.pre }]; if (T.third) L.push({ k: "c", t: "还有一条路", d: "岳燃和白霁好像发现了什么", say: E.c.pre }); yield* K.choose("end", "两台澜站在开着的门前。", L); },
    ],
    after: [],
  },
];

const CN = "一二三四五六七";
export const LEVELS = RAW.map((l, i) => { const w = Math.floor(i / 5), k = i % 5, W = WORLDS[w]; return { music: "battle", start: [0, -62, 0], ...l, ...(lordOf(i + 1) ? { goals: [...l.goals, `击败${lordOf(i + 1).name}`], foes: [...new Set([...l.foes, ...lordFoes(i + 1)])], par: l.par + 100, lord: lordOf(i + 1) } : {}), id: i + 1, w: w + 1, k: k + 1, code: `${w + 1}-${k + 1}`, no: `${W.name} · ${w + 1}-${k + 1}`, planet: W.id, seed: l.boss || [6, 18].includes(i) ? 0 : k + 1, place: l.place, maw: !!l.maw || !!l.final }; });
