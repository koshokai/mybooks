/*
 * 潮汐机关 · 三台机体与驾驶员（全部原创设定）
 * 数值都是相对「澜」的倍率；gun = 主武器，skill = 专属技能，ult = 潮涌（必杀）
 */
export const UNITS = [
  {
    id: "lan", model: "xluan2", jet: "xjluan", code: "TD-01", no: "1号机", name: "澜", latin: "LAN", role: "均衡 · 剑与枪", accent: "#f0700e",
    paint: null, // 用涂装系统
    hp: 1000, armor: 1, speed: 1, dash: 78, dashCd: 0.54, jump: 23, melee: 1, rate: 1, tideK: 1, kb: 1,
    gun: { name: "双枪「汐」", dmg: 10.4, cd: 0.072, mag: 60, reload: 1.1, sp: 350, spread: 0.004, sfx: "shot", vol: 0.5, w: 1, recoil: 1, len: 7.5, home: 14 },
    skill: { id: "missiles", name: "鱼群", desc: "八枚追踪导弹，自动分配目标", cd: 9, key: "E" },
    ult: { id: "lances", name: "潮汐枪阵", desc: "二十四道光枪在身后列阵，成对射出，最后天降一道巨枪" },
    follow: { id: "pierce", name: "穿云", desc: "闪避后接一刀 · 穿刺带剑气" }, branch: { id: "whirl", name: "回澜", desc: "两刀停一拍再砍 · 回旋两圈" },
    finisher: { id: "wave", name: "潮切", desc: "连斩第四击 · 飞出一道剑气" },
    pilot: { id: "zhi", name: "沈知潮", age: 17, sex: "女", blurb: "一号机驾驶员。话不多，从不迟到。答应过的事，会一直做到做成为止。", quote: "「这一次，一定到。」" },
    stats: { hp: 3, armor: 3, speed: 3, fire: 4, melee: 4, energy: 3 }, weapons: ["双枪「汐」", "潮刃"],
  },
  {
    id: "sui", model: "xsui2", jet: "xjluan", jetK: [1.12, 1.18, 0.96], code: "TD-02", no: "2号机", name: "燧", latin: "SUI", role: "重装 · 火力压制", accent: "#e2261a",
    paint: { id: "sui", name: "燧", A: 0x6b5641, A2: 0x33353a, B: 0x15161a, C: 0xc2402f, G: 0xffb347, metal: 0, fac: "xsui2" },
    hp: 1500, armor: 0.78, speed: 0.84, dash: 64, dashCd: 0.66, jump: 20, melee: 1.35, rate: 0.86, tideK: 1, kb: 0.4,
    gun: { name: "重炮「震」", dmg: 31, cd: 0.21, mag: 24, reload: 1.6, sp: 290, spread: 0.002, sfx: "cannon", sfx2: "boom", vol: 0.8, w: 2.4, recoil: 2.6, len: 11, splash: [10, 14.5], shake: 0.3, home: 7 },
    skill: { id: "grenades", name: "榴霰", desc: "五发榴弹覆盖目标区域", cd: 11, key: "E" },
    ult: { id: "beam", name: "燎原", desc: "一道炮光从左扫到右，扫过的地方烧成一条线，一起炸开" },
    follow: { id: "ram", name: "撞山", desc: "闪避后接一刀 · 顶进去拆护壳" }, branch: { id: "smash", name: "劈山", desc: "两刀停一拍再砍 · 跃起劈地" },
    finisher: { id: "erupt", name: "裂地", desc: "连斩第四击 · 前方三连爆" },
    pilot: { id: "ran", name: "岳燃", age: 19, sex: "男", blurb: "前拆船工。嗓门大，护短，饭量是别人的三倍。最怕别人替他受伤。", quote: "「挡在前面的，交给我。」" },
    stats: { hp: 5, armor: 5, speed: 2, fire: 5, melee: 4, energy: 2 }, weapons: ["重炮「震」", "热斧"],
  },
  {
    id: "ting", model: "xye", jet: "xjluan", jetK: [1.06, 1.08, 0.98], code: "TD-03", no: "3号机", name: "霆", latin: "TING", role: "强袭 · 机炮与导弹", accent: "#e3b63a",
    paint: { id: "ting", name: "霆", A: 0x76776b, A2: 0x5e5f54, B: 0x191a18, C: 0xcba230, G: 0xffb43a, metal: 0, fac: "xye" },
    hp: 1080, armor: 0.98, speed: 1.08, dash: 90, dashCd: 0.46, jump: 25, melee: 0.86, rate: 1.24, tideK: 1.2, kb: 0.9,
    gun: { name: "超级加特林「掣」", dmg: 6.2, cd: 0.045, mag: 90, reload: 1.1, sp: 360, spread: 0.014, sfx: "smg", sfx2: "shot", vol: 0.34, w: 0.7, recoil: 0.45, len: 5.5, chain: 8, home: 14 },
    skill: { id: "blink", name: "瞬步", desc: "闪到目标身后斩一刀，可连用两次", cd: 5, charges: 2, key: "E" },
    ult: { id: "storm", name: "千雷", desc: "站定扫射，导弹全部升空，停一拍，同时砸在每个敌人头上" },
    follow: { id: "shade", name: "掠影", desc: "闪避后接一刀 · 绕到背后刺" }, branch: { id: "flurry", name: "连霆", desc: "两刀停一拍再砍 · 五刀带雷" },
    finisher: { id: "fan", name: "雷扇", desc: "连斩第四击 · 扇形落雷" },
    pilot: { id: "ji", name: "白霁", age: 16, sex: "男", blurb: "天才。枪准，话少。什么都要算一遍，算不出来的，会一个人想很久。", quote: "「太慢了。」" },
    stats: { hp: 4, armor: 3, speed: 4, fire: 4, melee: 3, energy: 4 }, weapons: ["超级加特林「掣」", "盾下重刃"],
  },
];
export const unit = (id) => UNITS.find((u) => u.id === id) || UNITS[0];

/** 随剧情解除的限制器：在第几关（1–35）开始前解锁 */
export const UNLOCKS = [
  { k: "charge", ch: 3, name: "一闪", desc: "蓄力后放开，贯穿一条直线上的所有敌人", how: ["按住「潮刃」蓄力，放开出刀", "按住右键 / F 蓄力，放开出刀"] },
  { k: "skill", ch: 4, name: "专属技能", desc: "每台机体独有的技能，冷却后可再次使用", how: ["点「技能」", "按 C"] },
  { k: "guard", ch: 7, name: "镜潮", desc: "举盾减伤；在被击中的前一瞬举盾 = 弹反", how: ["按住「护盾」；看准时机再按是弹反", "按住 Q 或鼠标侧键；看准时机再按是弹反"] },
  { k: "finisher", ch: 8, name: "第四击", desc: "三连斩之后再按一次，放出机体的终结技", how: ["连点四下「潮刃」", "连按四下右键 / F"] },
  { k: "awaken", ch: 11, name: "潮心共鸣", desc: "必杀之后十秒：更快更狠。澜闪得更勤，燧少挨三成，霆暴击大涨", how: ["放出「潮涌」后自动进入", "放出潮涌（R）后自动进入"] },
];
export const CAST = { zhi: "沈知潮", ran: "岳燃", ji: "白霁", xi: "阿汐", deng: "老灯", shi: "蚀", one: "沈知潮", ran2: "岳燃" };
