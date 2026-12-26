/*
 * 入学（星际篇）：第一次出击之前的试飞，两分钟以内。
 * 一次只讲一件事：先圈出来说是什么，再让人动手做一遍；做到了才往下走，做不到到时间也会放行。
 * 打不死，不掉东西，不记战绩。
 */
import { Vector3 as V } from "three";
import { openLegend } from "../../js/coach.js";
const $ = (s) => document.querySelector(s), touch = () => document.body.classList.contains("touch");

/** C = 教学条；o = { S, M, hud, camera, jump(k) 键名, end() }；由 M.flight 当作任务脚本来跑，每一小步一次 */
export function* school(C, o) {
  const { S, M } = o, P = S.P, tx = (a, b) => (touch() ? a : b), kb = (k) => `<kbd>${k}</kbd>`, D = {}, prev = new V().copy(P.p); let moved = 0, turn = 0, y0 = P.yaw, p0 = P.pitch, n = 0, calm = true;
  /* 找一块看得见、打得着的空地 */
  const open = (d, a = 0, up = 0) => { const q = new V(); let best = null; for (const k of [0, 0.25, -0.25, 0.5, -0.5, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.8]) for (const h of [0, 26, -26]) { const w = P.yaw + a + k; q.set(P.p.x + Math.sin(w) * d, P.p.y + up + h, P.p.z + Math.cos(w) * d); if (S.W.push(new V().copy(q), 14) !== 0) continue; if (S.W.los(P.p, q)) return q.clone(); best = best || q.clone(); } return best || q.copy(P.p).addScaledVector(P.F, d).clone(); };
  const spawn = (k, d, a, up) => { const f = S.spawn(k, open(d, a, up), { here: 1 }); f.quiet = calm ? 99 : 1; return f; }, sweep = () => { for (const f of [...S.foes]) { f.dead = true; S.tok.delete(f); if (P.tgt === f) { P.tgt = null; P.lock = 0; } } S.foes.length = 0; P.marks = []; S.shots = S.shots.filter((s) => s.own !== "F"); };
  const at = (a, k) => () => { const e = document.querySelector(touch() ? a : k); if (!e) return null; const b = e.getBoundingClientRect(); return b.width > 2 ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; }, key = (i) => `.keys span:nth-child(${i})`, geo = (k) => () => o.hud().geo(k);
  const motes = (L, d, up = 0) => { for (const a of L) spawn("mote", d, a, up); };
  const steps = [
    { h: "先飞一段", s: tx("左边的圆盘：往哪推，就往哪飞。你看着哪里，前面就是哪里", `按 ${kb("W A S D")} 飞。你看着哪里，前面就是哪里`), at: at("#stick", key(1)), round: touch(), until: () => moved > 110, max: 40 },
    { h: "看四周", s: tx("在<b>右半边空白的地方</b>拖动，画面跟着转，上下也能转", "移动鼠标，画面跟着转，上下也能转"), at: () => (touch() ? { x: innerWidth * 0.56, y: innerHeight * 0.2, w: innerWidth * 0.2, h: innerHeight * 0.28 } : null), go: () => { turn = 0; }, until: () => turn > 1, max: 25 },
    { h: "加速", s: tx("<b>按住</b>「推进」。一直动着，敌人就很难打中你", `<b>按住</b> ${kb("Shift")}。一直动着，敌人就很难打中你`), at: at(".pads .boost", key(3)), round: touch(), go: () => { D.b = 0; }, tick: (t, dt) => { if (P.boost) D.b += dt; }, until: () => D.b > 0.9, max: 25 },
    { h: "闪避", s: tx("在右半边<b>快速一划</b>，往哪划就往哪闪。闪的那一瞬间打不中你", `<b>点一下</b> ${kb("Shift")}，往移动的方向闪。闪的那一瞬间打不中你`), at: () => (touch() ? { x: innerWidth * 0.56, y: innerHeight * 0.26, w: innerWidth * 0.2, h: innerHeight * 0.16 } : at("", key(3))()), go: () => { D.d = S.lastDash; }, until: () => S.lastDash !== D.d, max: 25 },
    { h: "红色的框，是敌人", s: "<b class=r>红框</b>最大的那个就是你正瞄着的，枪口和导弹都对着它。旁边是名字和距离，红条是它剩下的血", go: () => { motes([-0.25, 0, 0.25], 150); }, at: geo("tgt"), read: 9 },
    { h: "开火", s: tx("<b>按住</b>「射击」。准星大致对着它们就行，枪口会自己跟过去", `<b>按住</b> ${kb("左键")}。准星大致对着它们就行，枪口会自己跟过去`), at: at("#bFire", key(4)), round: touch(), go: () => { D.k = S.stat.kills; if (S.foes.length < 2) motes([-0.2, 0.2], 140); D.r = 11; }, tick: (t) => { if (t > D.r) { D.r = t + 9; sweep(); motes([-0.12, 0.12, 0], 110); } }, until: () => S.stat.kills - D.k >= 2, max: 40 },
    { h: "右边这条弧，是热量", s: tx("开火和推进都会发热。烧进<b>黄色那一段</b>，点「散热」：一下就冷，还会短时间变强。烧满就过热，三秒动不了手", `开火和推进都会发热。烧进<b>黄色那一段</b>，按 ${kb("空格")} 散热：一下就冷，还会短时间变强。烧满就过热，三秒动不了手`), at: () => (D.vt > 4.5 ? at("#bVent", key(2))() : geo("heat")()), go: () => { sweep(); D.v = S.stat.vent; D.vt = 0; }, tick: (t, dt) => { D.vt = t; P.ventCd = 0; if (P.over > 0) { P.over = 0; P.heat = 0; } if (S.stat.vent === D.v) { const w = (S.HOT[0] + S.HOT[1]) / 2; P.heat = Math.min(w, Math.max(P.heat, w * Math.min(1, t / 1.6))); } }, until: () => S.stat.vent > D.v, max: 26 },
    { h: "导弹", s: tx("<b>按住</b>「导弹」，圈里的目标会一个个锁上；<b>松手</b>全打出去，自己会追", `<b>按住</b> ${kb("E")}，圈里的目标会一个个锁上；<b>松手</b>全打出去，自己会追`), at: at("#bMis", key(6)), round: touch(), go: () => { D.m = S.missiles.filter((m) => m.own === "P").length; D.ms = 0; motes([-0.3, -0.15, 0, 0.15, 0.3], 230); }, tick: () => { if (S.missiles.some((m) => m.own === "P")) D.ms = 1; }, until: () => D.ms, max: 35, hold: 2.4 },
    { h: "拿刀的机甲来了", s: tx("它停住、举起刀，就是要冲过来。<b>快碰到你时点「护盾」</b>，能把刀弹开；来不及就往旁边闪", `它停住、举起刀，就是要冲过来。<b>快碰到你时按 ${kb("Q")}</b>，能把刀弹开；来不及就往旁边闪`), at: () => (D.f && D.f.st === "lungeT" ? at(".pads .guard", key(7))() : geo("tgt")()), go: () => { sweep(); calm = false; D.f = spawn("duan", 190, 0); D.l = 0; }, tick: () => { const f = D.f; f.skCd = 99; if (f.st === "lunge") D.l = 1; if (f.st === "move" && !D.l) f.cd = Math.min(f.cd, 0.6); }, until: () => D.f.dead || D.f.stag > 0 || (D.l && D.f.st !== "lunge"), max: 28 },
    { h: "轮到你了", s: tx("它失去平衡了。<b>飞近它，点「近战」</b>。撑不住的时候再点一次，就是处决", `它失去平衡了。<b>飞近它，按 ${kb("F")}</b>。撑不住的时候再按一次，就是处决`), at: at("#bMelee", key(8)), round: touch(), go: () => { calm = true; const f = D.f; if (!f.dead) { S.stagger(f, 8); f.hp = Math.min(f.hp, f.max * 0.55); } }, tick: () => { const f = D.f; f.skCd = 99; if (!f.dead && f.stag <= 0 && !P.exec) { S.stagger(f, 6); } }, until: () => D.f.dead && !P.exec, max: 32, fin: () => { if (!D.f.dead) S.kill(D.f); }, hold: 1.2 },
    { h: "左边这条弧，是装甲", s: "数字是还剩多少，见底就会坠机。装甲低的时候别硬扛，先飞开", at: geo("hp"), go: () => { D.hp = Math.round(P.max * 0.45); }, tick: () => { P.hp += (D.hp - P.hp) * 0.04; }, read: 7.5 },
    { h: "绿色的 ＋，能修装甲", s: tx("<b class=g>绿色 ＋</b>是残骸。飞到旁边，<b>按住「扫描」</b>，把零件拆过来修自己", `<b class=g>绿色 ＋</b>是残骸。飞到旁边，<b>按住 ${kb("V")}</b>，把零件拆过来修自己`), need: "scan", at: () => (o.near() ? at("#bScan", '.keys [data-c="scan"]')() || geo("fix")() : geo("fix")()), go: () => { P.hp = Math.min(P.hp, P.max * 0.5); let w = S.wrecks.find((q) => !q.k && q.p.distanceTo(P.p) < 420); if (!w) { w = { p: open(120), v: new V(), kind: "duan", t: 1, k: 0 }; S.wrecks.push(w); } D.w = w; }, tick: () => { P.hp = Math.min(P.hp, P.max * 0.8); }, until: () => D.w.k, max: 45, fin: () => { P.hp = P.max; } },
    { h: "齐射：攒满了就放", s: tx("打中敌人会攒。攒满后「齐射」会<b>亮起来</b>，点它，所有炮口一起开", `打中敌人会攒。最下面那条<b>亮起来</b>就是满了，按 ${kb("B")}，所有炮口一起开`), need: "ult", at: () => { const e = $(touch() ? "#bUlt" : "#ult"), b = e && e.getBoundingClientRect(); return b && b.width > 2 ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; }, go: () => { sweep(); motes([-0.4, -0.2, 0, 0.2, 0.4], 170); motes([-0.3, 0.3], 200, 30); P.ult = 100; D.u = 0; }, tick: () => { if (P.ultT > 0) D.u = 1; else if (!D.u) P.ult = 100; }, until: () => D.u, max: 30, hold: 2.8 },
    { h: "变成飞机", s: tx("点「变形」。飞机快得多，追人、赶路都靠它；<b>再点一下</b>变回来", `按 ${kb("G")}。飞机快得多，追人、赶路都靠它；<b>再按一下</b>变回来`), at: at("#bForm", ".keys span:last-child"), round: touch(), go: () => { sweep(); }, until: () => P.jet, max: 30, hold: 2.2 },
    { h: "跟着青色菱形飞", s: "<b class=c>青色菱形</b>就是目的地，数字是还有多远。看不见的时候，准星旁边的箭头会指着它", at: geo("way"), go: () => { M.beacon = open(300, 0.5, 30); }, until: () => M.beacon.distanceTo(P.p) < 80, max: 45, fin: () => { M.beacon = null; } },
    { h: "不知道该干什么？看左上角", s: "这里永远写着<b>现在要做的事</b>。忘了哪个标记是什么，点右上角暂停，再点「图解」", at: "#goal", go: () => { S.emit("goal", { h: "试飞完成", s: "回长明号，准备正式出击" }); }, read: 8.5 },
  ];
  yield 0.8;
  for (const s of steps) {
    S.need = s.need || ""; C.show({ ...s, n: ++n, of: steps.length }); s.go && s.go(); let t = 0, done = false; const max = s.max || s.read || 20;
    while (!done) {
      yield 0; const dt = M.dt || 0.016; t += dt; P.hp = Math.max(P.hp, P.max * 0.3); moved += Math.min(8, prev.distanceTo(P.p)); prev.copy(P.p); turn += Math.abs(Math.atan2(Math.sin(P.yaw - y0), Math.cos(P.yaw - y0))) + Math.abs(P.pitch - p0); y0 = P.yaw; p0 = P.pitch;
      if (calm) for (const f of S.foes) f.quiet = Math.max(f.quiet, 2); s.tick && s.tick(t, dt); done = s.until ? (t > 0.7 && s.until(t)) || t > max : C.next || t > max;
    }
    s.fin && s.fin(); if (s.until) { C.good(); yield s.hold || 0.9; }
  }
  S.need = ""; o.end(); while (true) yield 1;
}

/** 图解：画面上的标记、准星周围的弧、按键 */
export const legend = (sfx) => openLegend({ sfx, title: "图解", secs: [
  ["画面上的标记", [
    ["foe", "红框", "敌人。最大最亮的那个是正在瞄准的，旁边是名字、距离和剩下的血"], ["green", "绿框", "自己人。名字后面写着「求援」，就飞过去帮一把"], ["way", "青色菱形", "现在要去的地方，数字是距离。看不见时，准星旁的箭头指着它"], ["wreck", "绿色 ＋", "残骸。飞近按住扫描，修自己的装甲"], ["redl", "一条红线", "有狙击手在瞄你。线停住就要开火，躲到石头后面或者横着闪"], ["orange", "橙色标记", "可以读取的东西：靠近后按住扫描"],
  ]],
  ["准星周围", [
    ["arcL", "左边的弧：装甲", "数字是还剩多少，见底就坠机"], ["hot", "右边的弧：热量", "开火和推进会涨。进了黄色那段就散热，会变强；烧满就过热，三秒动不了手"], ["cue", "收缩的圈", "强敌放招了。圈缩到准星时按颜色出招：红闪避，金护盾，蓝近战打断，紫飞出圈"], ["arrow", "红弧", "有人从那个方向打中了你"], ["tide", "齐射", "打中敌人就会攒，亮起来就能放"],
  ]],
  ["按键", touch() ? [
    [{ k: "圆盘" }, "左边圆盘", "推着飞。右半边拖动转视角，快速一划是闪避"], [{ k: "射击" }, "射击", "按住开火，枪口自动跟着目标"], [{ k: "导弹" }, "导弹", "按住锁定，松手发射"], [{ k: "推进" }, "推进", "按住加速"], [{ k: "散热" }, "散热", "热量进了黄色那段就点"], [{ k: "护盾" }, "护盾", "按住减伤；快被打中时才点，能弹回去"], [{ k: "近战" }, "近战", "飞近挥刀。敌人撑不住时，再点就是处决"], [{ k: "变形" }, "变形", "变成飞机，再点一下变回来"], [{ k: "扫描" }, "扫描", "按住：拆残骸修装甲、读取信息。用得上时才出现"], [{ k: "舰炮" }, "舰炮", "叫长明号打一轮，落在你瞄的地方。用得上时才出现"], [{ k: "升降" }, "升和降", "竖着上下移动"], [{ k: "部位" }, "部位", "换要打的地方：喷口、武器、核心"],
  ] : [
    ["W A S D", "飞行", "移动鼠标转视角"], ["左键", "射击", "按住开火，枪口自动跟着目标"], ["E", "导弹", "按住锁定，松手发射"], ["Shift", "推进和闪避", "按住加速，点一下闪避"], ["空格", "散热", "热量进了黄色那段就按"], ["Q", "护盾", "按住减伤；快被打中时才按，能弹回去"], ["F", "近战", "飞近挥刀。敌人撑不住时，再按就是处决"], ["G", "变形", "变成飞机，再按一下变回来"], ["V", "扫描", "按住：拆残骸修装甲、读取信息"], ["B", "齐射", "攒满后所有炮口一起开"], ["H", "舰炮", "叫长明号打一轮，落在你瞄的地方"], ["Z|C", "升降", "竖着上下移动"], ["右键", "瞄准", "拉近镜头，打得更准"], ["滚轮", "部位", "换要打的地方：喷口、武器、核心"], ["Tab", "换目标", "切到下一个敌人"], ["X", "漂移", "按住保持惯性，边滑边转身"],
  ]],
] });
