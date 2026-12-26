/*
 * 入学（灯站篇）：第一次出击之前的试机场，九十秒左右。
 * 一次只讲一件事：先把它圈出来，说清楚是什么意思，再让人自己动手做一遍；做到了才往下走，做不到也不会卡住。
 * 打不死：装甲最低只会掉到三成。
 */
import * as THREE from "three";
import { openLegend } from "./coach.js";
import { t as tr } from "./i18n.js";
const V = THREE.Vector3, v = new V();
const touch = () => document.body.classList.contains("touch");

/** C = 教学条；o = { camera, hud, input, end() } */
export function* school(K, C, o) {
  const G = K.G, pl = G.pl, $ = (s) => document.querySelector(s); let n = 0, last = G.cam.yaw, turn = 0, walked = 0, px = pl.p.x, pz = pl.p.z, calm = true; const can = G.canAttack; G.school = true; G.canAttack = (b) => !calm && can(b); G.heat.cool();
  const front = (d, a = 0) => { const y = G.cam.yaw + a, q = new V(pl.p.x + Math.sin(y) * d, 0, pl.p.z + Math.cos(y) * d), l = Math.hypot(q.x, q.z); if (l > 400) q.multiplyScalar(400 / l); return q; };
  /* 挑一个看得见、打得着的地方，别让靶子出现在石柱后面 */
  const open = (d, a, y) => { let best = null, bl = -1; for (const k of [0, 0.3, -0.3, 0.6, -0.6, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.8]) { const q = front(d, a + k), o0 = new V(pl.p.x, pl.p.y + 11, pl.p.z), D = new V(q.x, Math.max(9, y), q.z).sub(o0), l = D.length(), L = G.world.ray(o0, D.normalize(), l); if (L >= l - 1) return q; if (L > bl) { bl = L; best = q; } } return best; };
  const spawn = (type, d, a, y = 18) => { const q = open(d, a, type === "blade" ? 9 : y); return G.spawn(type, q.x, y, q.z, Math.atan2(pl.p.x - q.x, pl.p.z - q.z)); }, sweep = (keep) => { for (const f of [...G.foes]) if (f.on && !f.dead && f !== keep) f.gone(); };
  const box = (f, h = 9, r = 8) => () => { if (!f || !f.on) return null; v.copy(f.w[0]).project(o.camera); if (v.z > 1 || Math.abs(v.x) > 1.05) return null; const s = Math.min(230, (r * 1500) / Math.max(20, f.p.distanceTo(o.camera.position)) * (innerHeight / 900 + 0.3)); return { x: (v.x * 0.5 + 0.5) * innerWidth - s / 2, y: (-v.y * 0.5 + 0.5) * innerHeight - s / 2, w: s, h: s }; };
  /** 红框和它旁边的字一起圈起来 */
  const lock = () => { const e = $("#ring"), i = e.querySelectorAll("i"), t = e.querySelector(".rt"); if (+e.style.opacity !== 1) return null; const a = i[0].getBoundingClientRect(), b = i[2].getBoundingClientRect(), c = t.getBoundingClientRect(), x = Math.min(a.x, b.x), y = Math.min(a.y, c.y), X = Math.max(a.right, b.right, c.right), Y = Math.max(a.bottom, b.bottom, c.bottom); return { x, y, w: X - x, h: Y - y }; };
  const key = (i) => `.keys span:nth-child(${i})`, at = (a, i) => () => { const e = $(touch() ? a : key(i)); if (!e) return null; const b = e.getBoundingClientRect(); return b.width > 2 ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; }, tx = (a, b) => (touch() ? a : b);
  const L = [
    { h: "先走两步", s: tx("左边的圆盘：往哪推，就往哪走", "按 <kbd>W A S D</kbd> 走路"), at: at("#stick", 1), round: touch(), until: () => walked > 34, max: 40 },
    { h: "看四周", s: tx("在<b>右半边空白的地方</b>拖动，画面跟着转", "移动鼠标，画面跟着转"), at: () => (touch() ? { x: innerWidth * 0.56, y: innerHeight * 0.24, w: innerWidth * 0.2, h: innerHeight * 0.26 } : null), go: () => { turn = 0; }, until: () => turn > 1.1, max: 25 },
    { h: "推进和瞬闪", s: tx("<b>按住</b>是贴地滑行，<b>点一下</b>是瞬闪。敌人打过来，靠它躲开", "<b>按住</b> <kbd>Shift</kbd> 贴地滑行，<b>点一下</b>是瞬闪。敌人打过来，靠它躲开"), at: at(".pads .boost", 5), round: touch(), until: (t) => t > 1.2 && (pl.boost || pl.dash > 0), max: 30 },
    { h: "跳跃和悬停", s: tx("点一下起跳；在空中<b>按住</b>，就能一直悬着", "<kbd>空格</kbd> 起跳；在空中<b>按住</b>，就能一直悬着"), at: at(".pads .jump", 4), round: touch(), until: () => pl.p.y > 11, max: 30 },
    { h: "红色的框，是敌人", s: "<b class=r>红框</b>套住谁，枪口和导弹就对着谁。旁边是它的名字和距离，红条是它剩下的血", go: () => { for (const a of [-0.42, 0, 0.42]) spawn("jelly", 74, a, 22); }, at: lock, read: 9 },
    { h: "开火", s: tx("<b>按住</b>「普攻」。枪口会自己跟着红框，不用你瞄", "<b>按住</b> <kbd>左键</kbd>。枪口会自己跟着红框，不用你瞄"), at: at("#bAtk", 2), round: touch(), go: () => { o.k0 = G.kills; if (!G.alive().length) for (const a of [-0.3, 0.3]) spawn("jelly", 70, a, 20); }, tick: (t) => { /* 打了一阵还没打中：多半被石头挡着，换到眼前来 */ if (t > (o.kt || 11)) { o.kt = t + 9; sweep(); for (const a of [-0.2, 0.2]) spawn("jelly", 52, a, 16); } }, until: () => G.kills - o.k0 >= 2, max: 40 },
    { h: "导弹", s: tx("<b>按住</b>「导弹」，圈里的敌人会一个个被锁上；<b>松手</b>，导弹自己追过去", "<b>按住</b> <kbd>X</kbd>，圈里的敌人会一个个被锁上；<b>松手</b>，导弹自己追过去"), at: at("#bMis", 6), round: touch(), go: () => { sweep(); o.s0 = G.salvo.fired; for (const a of [-0.36, -0.12, 0.12, 0.36]) spawn("jelly", 150, a, 30); }, until: () => G.salvo.fired > o.s0, max: 40, hold: 1.6 },
    { h: "拿刀的机甲来了", s: "它停住、举起刀，<b class=r>地上亮起红线</b>，就是要顺着这条线砍过来。<b>往旁边闪开</b>", go: () => { sweep(); calm = false; o.b = spawn("blade", 96, 0, 60); }, at: () => box(o.b, 9, 9)(), until: () => { const b = o.b; return !b.on || b.dead || b.st === "rec" || b.st === "stag" || b.st === "throw"; }, max: 26 },
    { h: "轮到你了", s: tx("它砍空了，正在喘气。<b>靠近它，点「潮刃」</b>，连点三下是三连斩", "它砍空了，正在喘气。<b>靠近它，按 <kbd>右键</kbd> 或 <kbd>F</kbd></b>，连按三下是三连斩"), at: at(".pads .melee", 3), round: touch(), go: () => { calm = true; if (o.b.on && !o.b.dead) o.b.stagger(9); o.h0 = G.hits; }, tick: () => { const b = o.b; if (b.on && !b.dead && b.st === "hunt") b.stagger(6); }, until: () => !o.b.on || o.b.dead, max: 32, fin: () => { if (o.b.on && !o.b.dead) o.b.damage(9999, o.b.w[0].clone(), null, true); } },
    { h: "这一条是装甲", s: "见底就会坠机。每打完一段，会有无人机飞来补；情况不妙就先躲开，别硬扛", at: ".st .row", read: 7.5 },
    { h: "雷达", s: "中间的箭头是你。<b class=r>红点</b>是敌人，<b class=c>青色的圈</b>是要去的地方，<b class=g>绿色方块</b>是要你守住的东西", at: ".rd", read: 8.5 },
    { h: "跟着青色菱形走", s: "<b class=c>青色菱形</b>就是目的地，数字是还有多远。看不见的时候，它会贴在屏幕边上指路", go: () => { const q = front(130, 0.5); G.world.push(q, 14, 2); G.way = { x: q.x, z: q.z, r: 20, label: "目标" }; }, at: () => { const e = $("#way i").getBoundingClientRect(); return { x: e.x - 16, y: e.y - 22, w: e.width + 32, h: e.height + 46 }; }, until: () => Math.hypot(pl.p.x - G.way.x, pl.p.z - G.way.z) < 24, max: 45, fin: () => { G.way = null; } },
    { h: "潮涌：攒满了就放", s: tx("打中敌人会攒潮能。这个键<b>转满一圈发亮</b>，点它放必杀", "打中敌人会攒潮能。右下角的圆<b>转满一圈发亮</b>，按 <kbd>Q</kbd> 放必杀"), at: () => { const b = $("#bTide").getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }, round: true, go: () => { for (const a of [-0.5, -0.2, 0.2, 0.5]) spawn("jelly", 66, a, 18); pl.tide = 100; o.u0 = G.ults; }, tick: () => { if (G.ults === o.u0) pl.tide = 100; }, until: () => G.ults > o.u0, max: 30, hold: 2.6 },
    { h: "变成飞机", s: tx("点「变形」。飞机跑得快，去远的地方就靠它；<b>再点一下</b>落地", "按 <kbd>G</kbd>。飞机跑得快，去远的地方就靠它；<b>再按一下</b>落地"), at: at("#bJet", 7), round: touch(), go: () => { sweep(); o.f0 = G.J.flights; }, until: () => G.J.flights > o.f0 && G.J.k > 0.9, max: 30, hold: 3.4, fin: () => { if (G.J.on) o.back = 1; } },
    { h: "不知道该干什么？看左上角", s: "这里永远写着<b>现在要做的事</b>。忘了哪个标记是什么，点右上角暂停，再点「图解」", go: () => { K.goal("试机完成", "回长明号，准备正式出击"); }, at: "#goal", read: 8.5 },
  ];
  yield 1.1; /* 等过场的白光散掉 */
  for (const s of L) {
    C.show({ ...s, n: ++n, of: L.length }); s.go && s.go(); let t = 0, done = false; const max = s.max || s.read || 20;
    while (!done) {
      yield 0; const dt = G.dt || 0.03; t += dt; pl.hp = Math.max(pl.hp, pl.max * 0.3); const y = G.cam.yaw; turn += Math.abs(Math.atan2(Math.sin(y - last), Math.cos(y - last))); last = y; walked += Math.min(3, Math.hypot(pl.p.x - px, pl.p.z - pz)); px = pl.p.x; pz = pl.p.z;
      s.tick && s.tick(t); done = s.until ? (t > 0.7 && s.until(t)) || t > max : C.next || t > max;
    }
    s.fin && s.fin(); if (s.until) { C.good(); yield s.hold || 0.9; }
  }
  C.end(); G.school = false; G.canAttack = can; o.end(); while (true) yield 1;
}

/** 图解：画面上的东西和按键 */
export const legend = (sfx) => openLegend({ tr, sfx, title: "图解", secs: [
  ["画面上的标记", [
    ["foe", "红框", "你正在瞄准的敌人。旁边是名字和距离，下面红条是它剩下的血"], ["way", "青色菱形", "现在要去的地方，数字是距离。看不见时贴在屏幕边上指路"], ["save", "绿色名牌", "要你守住的东西和它的血。变红就是正在挨打"], ["line", "地上的红线", "敌人马上要从这里打过来或冲过来，赶快离开"], ["arrow", "屏幕中间的红弧", "有人要从那个方向打你"], ["dot", "雷达", "中间是你。红点敌人，青圈目的地，绿方块要守的，亮色小条是掉落的装备"], ["crate", "橙色标记", "漫游时的据点和补给箱"],
  ]],
  ["你的状态", [
    ["hp", "装甲", "左上角第一条。见底就坠机，打完一段会有无人机来补"], ["<svg viewBox='0 0 46 46' fill='none'><path stroke='#8fe6ff' stroke-width='6' d='M8 23h8M20 23h8'/><path stroke='rgba(255,255,255,.25)' stroke-width='6' d='M32 23h6'/></svg>", "导弹", "左上角第二条，一格一发，会自己装填"], ["ammo", "弹匣", "右下角的数字。打空了自动装填"], ["tide", "潮涌", "打中敌人就会攒。转满一圈发亮，就能放必杀"],
  ]],
  ["按键", touch() ? [
    [{ k: "圆盘" }, "左边圆盘", "推着走。右半边空白处拖动，是转视角"], [{ k: "普攻" }, "普攻", "按住开枪，自动瞄准。贴近地上的敌人会自动挥刀"], [{ k: "潮刃" }, "潮刃", "近身挥刀，连点三下是三连斩。它冲过来时挥刀，能把它弹开"], [{ k: "推进" }, "推进", "按住滑行，点一下瞬闪"], [{ k: "跳跃" }, "跳跃", "点一下起跳，按住悬停"], [{ k: "导弹" }, "导弹", "按住锁定，松手发射"], [{ k: "变形" }, "变形", "变成飞机，再点一下落地"], [{ k: "护盾" }, "护盾", "按住减伤；被打中前一瞬举盾，能弹回去（打到第二颗星球解锁）"], [{ k: "技能" }, "技能", "每台机体自己的绝招（第四关解锁）"], [{ k: "锁定", sq: 1 }, "锁定", "开关自动瞄准"], [{ k: "视角", sq: 1 }, "视角", "切换驾驶舱里外"],
  ] : [
    ["W A S D", "移动", "移动鼠标转视角"], ["左键", "射击", "按住，自动瞄准"], ["右键|F", "潮刃", "近身挥刀，连按三下是三连斩。它冲过来时挥刀，能把它弹开"], ["Shift", "推进", "按住滑行，点一下瞬闪"], ["空格", "跳跃", "点一下起跳，按住悬停"], ["X", "导弹", "按住锁定，松手发射"], ["G", "变形", "变成飞机，再按一下落地"], ["C", "护盾", "按住减伤；被打中前一瞬举盾，能弹回去（打到第二颗星球解锁）"], ["E", "技能", "每台机体自己的绝招（第四关解锁）"], ["Q", "潮涌", "潮能攒满后放必杀"], ["R", "装填", "提前换弹匣"], ["Tab", "锁定", "开关自动瞄准"], ["V", "视角", "切换驾驶舱里外"],
  ]],
] });
