/*
 * 《潮心防线》地面关的编排工具、无尽防线（无尽）、自由漫游、结局。
 * 七颗星球三十五关的脚本在 levels.js，各种玩法（竞速、护送、打捞……）在 stages.js，世界观见 ../世界观.md。
 */
import * as THREE from "three";
import { SHADE } from "./rival.js";
import { t as tr, PACE } from "./i18n.js";
import { SITES } from "./far.js";
import * as gear from "./gear.js";
import { extend } from "./stages.js";
import { POI, mate } from "./poi.js";
import { tale, habit } from "./tale.js";
import { lordOf } from "./lords.js";
export { POI, mate };
const V = THREE.Vector3, PI = Math.PI, R = Math.random;
/** 机甲敌人：从天上砸下来，一次最多三台 */
const TROOP = new Set(["blade", "shield", "gunner"]);
/** 杂兵：成群围上来；场上最多七台，多的排队等 */
const GRUNT = new Set(["yi", "ding", "chui"]), GMAX = 7;

/** 信使的路线按整张地图放大：追着它一路飞到外圈去 */
/** 打法换了：不再是一大片，是几台有招式的。三台同行时每台更结实，数量减下来 */
const LEAN = { yi: 0.6, ding: 0.6, jelly: 0.5, ray: 0.5, wing: 0.5, urchin: 0.6, blade: 0.5, shield: 0.5, gunner: 0.5, chui: 0.5, crab: 0.5, limu: 0.5 };
const CHASE = 1.55;
export function makeKit(G, hud) {
  const lean = (type, n) => (G.tac.on ? Math.max(1, Math.round(n * (LEAN[type] || 1))) : n), pl = G.pl, K = {
    G, say: (w, t) => G.say(w, t), goal: (a, b) => hud.goal(a, b), tut: (k) => hud.tut(k), wait: function* (n) { yield n; },
    lean,
    /** 连续台词，等说完 */
    *talk(L) { for (const [w, t0] of L) { if (w === "ran" && tale.away(G.chap)) continue; const t = tr(t0); G.say(w, t); yield 1.5 + t.length * 0.105 * PACE; } },
    /** 刷怪：type, 数量, {d 距离, a 相对镜头角度, w 扇面宽, at:[x,z], y, goal, elite, gap} */
    spawn(type, n = 1, o = {}) { if (GRUNT.has(type)) return K.mob(type, n, o); n = lean(type, n); if (n > 1 && type !== "limu") n = Math.min(TROOP.has(type) ? 3 : 9, Math.round(n * (type === "crab" || TROOP.has(type) ? (G.mass + 1) / 2 : G.mass))); for (let i = 0; i < n; i++) G.later(i * (o.gap ?? 0.35), () => { if (G.mode !== "play") return; const u = n > 1 ? i / (n - 1) - 0.5 : 0, c = o.at || [pl.p.x, pl.p.z], a = o.at ? (i / n) * 6.283 + R() : G.cam.yaw + (o.a || 0) + u * (o.w ?? 1.3), d = o.at ? (o.r ?? 26) : (o.d ?? (type === "wing" ? 300 : TROOP.has(type) ? 105 : type === "crab" || type === "limu" ? 125 : 175)), q = new V(c[0] + Math.sin(a) * d, 0, c[1] + Math.cos(a) * d), l = Math.hypot(q.x, q.z); if (l > G.R - 25 && type !== "wing") q.multiplyScalar((G.R - 25) / l); const fly = type === "jelly" || type === "ray" || type === "wing"; if (!fly) G.world.push(q, 9, 2); const y = fly ? o.y ?? (type === "wing" ? Math.max(70, pl.p.y) + R() * 40 : 48 + R() * 25) : type === "crab" ? -5 : 0, f = G.spawn(type, q.x, y, q.z, Math.atan2(pl.p.x - q.x, pl.p.z - q.z), { elite: o.elite || (G.mods.has("elite") && R() < 0.25) }); if (o.goal) f.goal = o.goal; if (!fly && !TROOP.has(type)) { G.fx.splash(new V(q.x, 0, q.z), 2.2); G.sfx("slam", q, 0.8); } }); K.pend = G.time + n * (o.gap ?? 0.35) + 0.1; },
    pend: 0,
    /** 杂兵一伙：type 可以是 "yi" / "ding" / "chui"。没给 at 就从正面一段弧上来；o.sleep = 趴在原地，走近才醒 */
    mob(type, n = 1, o = {}) { n = lean(type, Math.max(1, Math.min(6, Math.round(n * (G.mass + 1) / 2)))); const gap = o.gap ?? 0.3; for (let i = 0; i < n; i++) { const go = () => { if (G.mode !== "play") return; if (G.foes.reduce((s, f) => s + (f.on && !f.dead && GRUNT.has(f.type) ? 1 : 0), 0) >= GMAX) { K.pend = Math.max(K.pend, G.time + 1.2); G.later(0.9, go); return; } const u = n > 1 ? i / (n - 1) - 0.5 : 0, c = o.at || [pl.p.x, pl.p.z], a = o.at ? (i / n) * 6.283 + R() * 0.8 : G.cam.yaw + (o.a || 0) + u * (o.w ?? 1.5), d = o.at ? (o.r ?? 24) : (o.d ?? 82) + R() * 14, q = new V(c[0] + Math.sin(a) * d, 0, c[1] + Math.cos(a) * d), l = Math.hypot(q.x, q.z); if (l > G.R - 25) q.multiplyScalar((G.R - 25) / l); G.world.push(q, 8, 2); const f = G.spawn(type, q.x, 0, q.z, o.sleep ? R() * 6.28 : Math.atan2(pl.p.x - q.x, pl.p.z - q.z), { elite: o.elite || (G.mods.has("elite") && R() < 0.2), sleep: o.sleep }); if (f.slot !== undefined) f.slot = G.cam.yaw + (i / n) * 6.283; if (o.goal) f.goal = o.goal; }; G.later(o.sleep ? 0 : i * gap, go); } K.pend = Math.max(K.pend, G.time + n * gap + 0.1); },
    /** 把趴着的全叫醒 */
    rouse() { for (const f of G.foes) if (f.on && f.st === "sleep") f.wake(); },
    /** 等到剩下不超过 n 个敌人 */
    *clear(n = 0, tmax = 1e9) { let t = 0; while (G.time < K.pend || (G.heavy().length > n && t < tmax)) { t += G.dt || 0.03; yield 0; } },
    /** 战场热度：飞鳞数量、炮火强度（见 heat.js） */
    heat: (n, g) => G.heat.set(n * (G.mods.has("horde") ? 1.25 : 1), g * (G.mods.has("guns") ? 2 : 1)), cool: () => G.heat.cool(), pack: (n, from) => G.heat.pack(Math.round(n * G.mass), from),
    /** 击落一定数量的飞鳞 */
    *kills(n, label) { n = Math.max(1, Math.round(n / 13)); const k0 = G.heat.heads; let last = -1; K.goal(label, tr("打掉指挥机，整群就散") + ` 0 / ${n}`); while (true) { const k = Math.min(n, G.heat.heads - k0); if (k !== last) { last = k; const e = document.querySelector("#goal span"); if (e) e.textContent = tr("打掉指挥机，整群就散") + ` ${k} / ${n}`; } if (k >= n) return; if (!G.foes.some((f) => f.on && f.cmd) && G.time > (K.nextCmd || 0)) { K.nextCmd = G.time + 4; G.heat.pack(10, "front"); } yield 0; } },
    /** 突围：顶着炮火冲到路标 */
    *run(x, z, r, label, n, g) { G.heat.set(n, g); yield* K.reach(x, z, r, label); },
    /** 追击：信使沿路线逃跑，打下来返回 true，跑掉返回 false */
    *chase(label, path, o = {}) { path = path.map(([x, z]) => [x * CHASE, z * CHASE]); const a = Math.atan2(path[0][0] - pl.p.x, path[0][1] - pl.p.z), f = G.spawn("ray", pl.p.x + Math.sin(a) * 60, 24, pl.p.z + Math.cos(a) * 60, a, { flee: path, elite: true, hpK: o.hpK || 1.5 }), w = { x: 0, z: 0, label }; f.prio = 1; G.sfx("screech", f.p, 1); hud.warn("别让它跑了 —— 按住推进追上去"); while (f.on && !f.dead && !f.esc) { w.x = f.p.x; w.z = f.p.z; G.way = w; yield 0; } G.way = null; return !f.esc; },
    /** 走到路标 */
    *reach(x, z, r, label) { G.way = { x, z, r, label }; while (Math.hypot(pl.p.x - x, pl.p.z - z) > r) yield 0; G.way = null; G.sfx("ui", null, 0.6); },
    *boss(type, x, z, opt) { G.bossIntro(type, x, z, opt || {}); let t = 0, h = 0; const [n = 7, g = 0.3] = opt && opt.heat || []; while (!G.boss || !G.boss.gone_) { const b = G.boss; if (G.mode === "play" && b && b.on && !b.dead) { t += G.dt || 0.03; const w = b.pinned ? 3 : t < 9 ? 0 : b.phase >= 2 ? 2 : 1; if (w !== h) { h = w; if (w === 3 || !w) G.heat.cool(); else G.heat.set(n * (w === 2 ? 1.5 : 1), g * (w === 2 ? 1.8 : 1)); } } yield 0; } G.heat.cool(); G.boss = null; },
    /** 同级机体：kit lan / sui / ting；intro = [标题, 副标题] 时有登场镜头。打完才继续 */
    *rival(kit, o = {}) { if (o.learn > 1) { const s = habit.line(o.learn); G.later(6, () => G.mode === "play" && G.rival && K.say(mate(G, 1) === "ran" ? "xi" : "ji", s)); } const L = Array.isArray(kit) ? kit : [kit], F = L.map((k, i) => { const a = G.cam.yaw + (o.a || 0) + (i - (L.length - 1) / 2) * 0.9, q = new V(pl.p.x + Math.sin(a) * (o.d || 90), 0, pl.p.z + Math.cos(a) * (o.d || 90)), l = Math.hypot(q.x, q.z); if (l > G.R - 40) q.multiplyScalar((G.R - 40) / l); G.world.push(q, 14, 2); return G.spawn("rival", q.x, 70 + i * 20, q.z, a + PI, { kit: k, hpK: o.hpK || 1, elite: o.elite, name: (o.names && o.names[i]) || o.name, ally: o.ally === 1 || (o.ally === 2 && i === 1), learn: o.learn, sig: o.sig && !i, lord: o.lord }); }); G.rival = F[0]; if (o.intro) { yield 0; G.rivalIntro(F[0], ...o.intro); yield 0; while (G.mode !== "play") yield 0; } else { G.sfx("alarm", null, 0.6); G.sfx("alien", null, 0.7); hud.warn("同级机体接近"); } if (o.goal) K.goal(...o.goal); while (true) { const A = F.filter((f) => f.on && !f.dead && f.type === "rival"); if (!A.length) break; if (!A.includes(G.rival)) { G.rival = A[0]; } yield 0; } G.rival = null; yield 1; if (F[0].st === "yield" && F[0].on) yield* K.turn(F[0]); },
    /** 拦路者：每关最后那一台王牌（lords.js） */
    *lord() { const q = lordOf(G.chap); if (!q) return; K.cool(); K.heal(0.5, ""); K.say("xi", q.say); yield 2.4; G.music("boss"); yield* K.rival(q.kit, { lord: q, hpK: q.hp * [1.3, 2.1, 2.5][G.lvD ?? 1] * (1 + (Math.max(1, gear.foeScale()) - 1) * 1.4), learn: q.learn, d: 120, names: [q.name, q.name], intro: [q.name, q.sub], goal: [`击败${q.name}`, q.tip] }); G.music("calm"); K.cool(); },
    /** 镜头慢慢转过去看着它 */
    *turn(f) { const cm = G.lens, go = new V(); for (let t = 0; t < 2.2 && f.on; t += 1 / 40) { { /* 贴身倒下的：自己退开，别叠在一起 */ const dx = pl.p.x - f.p.x, dz = pl.p.z - f.p.z, d = Math.hypot(dx, dz), k = Math.min(38 - d, 0.9); if (k > 0) { const ux = d > 0.5 ? dx / d : -Math.sin(G.cam.yaw), uz = d > 0.5 ? dz / d : -Math.cos(G.cam.yaw); pl.p.x += ux * k; pl.p.z += uz * k; G.world.push(pl.p, 8, 2); } } const w = Math.atan2(f.p.x - pl.p.x, f.p.z - pl.p.z) + 0.44, e = Math.atan2(Math.sin(w - G.cam.yaw), Math.cos(w - G.cam.yaw)); go.set(f.p.x, f.p.y + 10, f.p.z).project(cm); /* 先大致转过去，再按它在屏幕上的位置细调：放在自己右边的空处，不许被自己的枪挡住 */ if (t > 0.7 && go.z < 1) G.cam.yaw += Math.max(-0.02, Math.min(0.02, ((cm.aspect < 1 ? 0.5 : 0.28) - go.x) * 0.06)); else G.cam.yaw += e * 0.1; G.cam.pitch += (-0.02 - G.cam.pitch) * 0.07; if (!pl.jet) { const b = w - 0.44, h = Math.atan2(Math.sin(b - pl.body), Math.cos(b - pl.body)); pl.body += h * 0.08; } yield 0; } },
    heal(k = 0.4, why = "无人机投送：装甲修复") { pl.hp = Math.min(pl.max, pl.hp + pl.max * k); G.tac.mend(k); if (why) hud.toast(why); G.sfx("heal", null, 0.8); },
    support: (w, n) => G.support(w, n), POI, tale,
    /** 三次选择之一：记下来，再把选完以后的话说完。L = [{k, t, d, say}] */
    *choose(key, q, L) { hud.sayClear(); G.choosing = 1; const Y = G.foes.find((f) => f.on && f.st === "yield"); if (Y) yield* K.turn(Y); const k = yield* G.choice.ask(q, L); G.choosing = 0; tale.set(key, k); const o = L.find((x) => x.k === k); if (o.say) yield* K.talk(o.say); return k; },
    /** 换到指定的机体（剧情要求）；它倒下了就先扶起来 */
    enter(u) { if (G.U.id === u || !G.tac.squad.length) return; const q = G.tac.squad.find((x) => x.u === u); if (q) { q.down = 0; q.hp = Math.max(q.hp, q.max * 0.7); G.tac.swap(u, true); } },
    /** 这一场谁不能上（u = null 全员回来） */
    bar(u) { for (const q of G.tac.squad) q.off = q.u === u ? 1 : 0; },
  };
  return extend(K, hud);
}
/** 无尽模式：无尽防线。守着星门，能撑多久撑多久；每五波，来的蚀影多学会你一样 */
export function* endless(K) {
  const G = K.G; let w = 0; K.goal("无尽防线", "它们每打一波，就多记住你一点"); yield 1.5;
  while (true) {
    w++; G.waveN = w; G.loot.lv = Math.max(G.loot.lv, 3 + Math.floor(w / 2)); gear.seen(G.loot.lv); G.hard = 1 + w * 0.05; hudBig(G, `第 ${w} 波`); K.heat(7 + w * 1.4, Math.min(2.4, 0.2 + w * 0.14)); K.pack(5 + Math.min(7, w), ["front", "back", "sky", "sea"][w % 4]);
    if (w % 5 === 0) { yield 3; K.cool(); G.music("boss"); yield* K.boss("boss", G.pl.p.x * 0.4, G.pl.p.z * 0.4 + 30, { hpK: 0.45 + w * 0.05, heat: [6 + w * 0.6, 0.3 + w * 0.04] }); G.music("battle"); }
    else if (w % 5 === 4) { const L = ["lan", "sui", "ting"].filter((k) => G.models[SHADE[k]]); yield 2; yield* K.rival(w > 9 ? [L[w % L.length], L[(w + 1) % L.length]] : L[Math.floor(R() * L.length)], { hpK: 0.55 + w * 0.05, elite: w > 12, learn: Math.min(4, 1 + Math.floor(w / 5)) /* 每五波多学一样 */, goal: ["击败蚀影", "掉落更好的装备"] }); K.goal("无尽防线", "它们每打一波，就多记住你一点"); }
    else if (w % 5 === 3) { K.goal("追上信使", "打下来有额外装甲"); const a = R() * 6.28, P = []; for (let i = 0; i < 8; i++) P.push([Math.sin(a + i * 0.8) * (210 + (i % 3) * 70), Math.cos(a + i * 0.8) * (210 + (i % 3) * 70)]); if (yield* K.chase("信使", P, { hpK: 1.2 + w * 0.08 })) K.heal(0.3); K.goal("无尽防线", "它们每打一波，就多记住你一点"); }
    else { let p = 4 + w * 2, a = 0; const pool = [["jelly", 1], ["urchin", 0.6], ["wing", 1.5], ["ray", 1.6], ["blade", 2.4], ["crab", 2.2], ["shield", 3.2], ["limu", 3.4], ["gunner", 2.6]]; pool.splice(1, 0, ["yi", 0.8], ["yi", 0.8]); if (w > 2) pool.splice(4, 0, ["ding", 0.9]); if (w > 4) pool.splice(6, 0, ["chui", 2.2]); pool.length = Math.min(pool.length, 3 + Math.floor(w / 1.2)); const m = {}; while (p > 0.5) { const [t, c] = pool[Math.floor(R() * pool.length)]; if ((m[t] || 0) >= (TROOP.has(t) || t === "chui" ? 2 : t === "limu" ? 3 : t === "ding" ? 3 : 6)) { p -= 0.5; continue; } m[t] = (m[t] || 0) + 1; p -= c; } for (const t in m) K.spawn(t, m[t], { a: (a += 1.3), w: 1.4, elite: w > 5 && R() < 0.3 }); yield* K.clear(); }
    K.heal(0.22, "装甲修复 +22%"); yield 1.6;
  }
}
/** 自由漫游（澄海）：八处遗迹是据点，天上有战机编队和悬赏王牌，海面漂着补给箱。没有终点，想走就走 */
const ACES = [["断轨之鬼", "lan"], ["赤尾", "ting"], ["守夜人", "sui"], ["猎潮者", "lan"], ["哑雷", "ting"], ["沉锚", "sui"], ["第八次的我", "lan"], ["残响", "ting"]];
export function* openSea(K) {
  const G = K.G, pl = G.pl, fx = G.fx, S = SITES.map((s) => ({ ...s, label: s.name, st: 0, L: [], t: 0 })), P = []; let t = 0, ev = 16, dg = 0, ace = null, an = 0, beep = 0, lastEv = -1; const lv0 = G.loot.lv, dist = (o) => Math.hypot(o.x - pl.p.x, o.z - pl.p.z), water = (x, z, r = 12) => { const q = new V(x, 0, z); G.world.push(q, r, 2); return q; };
  G.cleared = G.aces = 0; G.marks = S; K.goal("自由漫游", "橙色标记是据点，光柱是补给箱。想去哪就去哪"); K.tut("jet"); K.heat(4, 0); yield 1; K.say("xi", "外面我都标好了，八处遗迹。变形飞过去最快。"); G.later(9, () => G.mode === "play" && K.say("deng", "最远那圈礁石后面，日落很好看。……别问我怎么知道的。"));
  const put = (type, x, y, z, o = {}) => { const f = G.spawn(type, x, y, z, Math.atan2(pl.p.x - x, pl.p.z - z), o); return f; };
  /** 据点守军 */
  const guard = (s) => { s.st = 1; s.L = []; const n = Math.min(4, 1 + Math.floor(dg / 2)), add = (type, k, r0, y, o) => { for (let i = 0; i < k; i++) { const a = (i / k) * 6.283 + R(), q = y ? new V(s.x + Math.sin(a) * r0, y + R() * 20, s.z + Math.cos(a) * r0) : water(s.x + Math.sin(a) * r0, s.z + Math.cos(a) * r0); s.L.push(put(type, q.x, q.y, q.z, o)); } }; add("pylon", s.nest ? 3 : 1, s.nest ? 120 : 40); add("wing", 1 + n, s.r, 90); add(["crab", "limu", "ray", "urchin"][s.id.length % 4], ["crab", "limu"][s.id.length % 4] ? 2 : 3, s.r * 0.7); add("blade", Math.min(2, n), s.r * 0.6); add("jelly", 3, s.r * 0.6, 50); if (s.nest) { add("rival", 1, 90, 60, { kit: "ting", hpK: 0.7 }); add("rival", 1, 70, 60, { kit: "sui", hpK: 0.7 }); } G.sfx("horn", null, 0.8); G.big(s.name, s.nest ? "蚀的老巢 · 非常危险" : "蚀的据点", 1); K.goal(s.name, "清掉守军，打开补给舱"); K.pack(6, "front"); };
  const reward = (s) => { s.st = 2; s.t = 260; G.cleared++; dg += s.nest ? 2 : 0.7; const p = new V(pl.p.x, pl.p.y + 9, pl.p.z).addScaledVector(new V(Math.sin(pl.body), 0, Math.cos(pl.body)), 40); G.loot.lv = lv0 + Math.floor(dg); gear.seen(G.loot.lv); G.heat.coins(p, 8, 14 * (4 + G.loot.lv)); for (let i = 0; i < (s.nest ? 4 : 2); i++) G.loot.drop(p, gear.roll(G.loot.lv, 1.6, s.nest ? (i ? 1 : 2) : i ? 0 : 1)); hudBig2(G, "据点清空", `${G.cleared} / 8`); G.sfx("clear", null, 0.8); K.heal(0.35, "补给舱打开：装甲修复"); if (G.cleared === 8) { K.say("deng", "八处都清干净了。……要是能在这儿住下来，也不错。"); let first = true; try { first = !localStorage.getItem("wx.mech.sea8"); localStorage.setItem("wx.mech.sea8", "1"); } catch {} G.loot.drop(p, gear.roll(G.loot.lv + 2, 1.6, first ? 3 : 2)); /* 史诗只在第一次清完八处时必出 */ } else if (G.cleared === 1) K.say("xi", "这里清干净了。过一阵子它们还会回来的，趁现在。"); };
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
const hudBig2 = (G, a, b) => G.big(a, b, 1), hudToast = (G, s) => G.hud.toast(s, 3);
const hudBig = (G, a) => G.big(a, "无尽防线");

