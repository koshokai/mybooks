/*
 * 突发遭遇：每次出击，在两段任务之间随机插进一件事。没有哪一件会让任务失败；办成了有奖励，办不成就继续往前走。
 * pickEvent 在空降前决定（要先把用到的模型载好），runEvent 由 main.js 的 story 调用。
 */
import * as THREE from "three";
import { t as tr } from "./i18n.js";
const V = THREE.Vector3, R = Math.random, rr = (a, b) => a + (b - a) * R(), any = (L) => L[Math.floor(R() * L.length)];
/** 有剧情转折、不该被打断的关：第一颗星球的前两关、所有灯站关、归墟的头尾 */
const QUIET = (c) => c.boss || c.id <= 2 || c.id === 31 || c.id === 33;
const NAMES = { crab: ["碎壳者", "老锈", "推土机"], limu: ["独角", "犁地的", "撞门者"], ray: ["剪刀手", "黑鸢", "割风"], urchin: ["铁刺猬", "闷雷"], blade: ["断桅", "磨刀的", "卸船人"], shield: ["老闸门", "堵路的"], chui: ["打桩的", "老铁砧"], gunner: ["冷枪", "数星星的"] };

const EV = {
  /** 赏金目标：有名字的精英带着护卫 */
  bounty: { name: "赏金目标", w: 1, *run(K, c, ahead) {
    const G = K.G, ty = any(["crab", "limu", "ray", "chui", "blade", "blade", "shield", "gunner"].filter((q) => c.foes.includes(q)).concat(c.foes.includes("crab") ? [] : ["urchin"])), nm = any(NAMES[ty]), [x, z] = ahead(130);
    K.say("xi", any(["等一下，前面有个挂了名的。赏金单上有它。", "雷达上那个大的，我认得。它拆过两艘补给船。"])); G.sfx("alarm", null, 0.5); const f = K.wanted(ty, nm, x, z, { hpK: 2.4 + c.threat * 0.35 }); K.heat(6 + c.threat, 0.3); K.spawn(any(["jelly", "urchin"]), 3 + (c.threat >> 1), { d: 120, w: 1.6 });
    yield* K.raze(`${tr("赏金目标")} · ${tr(nm)}`, [f], { gap: 13, waves: [() => K.spawn("urchin", 4, { d: 110, a: 2 }), () => K.spawn("jelly", 4, { a: -1.6 })] }); K.prize(f.p, 1); return 1;
  } },
  /** 补给舱：从天上掉下来，抢在蚀前面打开它 */
  capsule: { name: "补给舱坠落", w: 1, *run(K, c, ahead) {
    const G = K.G, [x, z] = ahead(150), q = K.spot(x, z, 15), P0 = new V(q.x + 150, 260, q.z + 60), a = new V(), b = new V(); K.say("xi", any(["长明号投了一个补给舱，落点在你前面。别让蚀先拆了它。", "补给舱脱钩了！……落点还行，去把它打开。"])); K.goal("补给舱坠落", "赶到落点，站在旁边把它打开"); G.way = { x: q.x, z: q.z, y: 40, label: "补给舱" };
    for (let t = 0; t < 2.2; t += G.dt || 0.03) { a.lerpVectors(P0, q, t / 2.2); b.copy(a).lerp(P0, 0.16); G.fx.line(a, b, 3.2, 1, 2.4, 1.3, 0.5, 0); yield 0; }
    G.fx.boom(new V(q.x, 4, q.z), 1.2, [1.2, 0.8, 0.4]); G.fx.splash(new V(q.x, 0, q.z), 1.8); G.sfx("slam", q, 1); G.shake(0.7, q); K.heat(7 + c.threat, 0.35); K.spawn("urchin", 4, { at: [q.x, q.z], r: 60 }); K.spawn("jelly", 3, { a: 1.2 });
    yield* K.capture("补给舱", q.x, q.z, { fixed: 1, T: 9, kind: "box", goal: ["补给舱", "站在旁边，直到舱门打开"], mid: () => { K.spawn(c.foes.includes("crab") ? "crab" : "urchin", 2, { d: 100, a: 2.4 }); K.spawn("jelly", 3, { a: -1.4 }); } });
    K.heal(0.5, "补给舱打开了：装甲修复"); K.prize(new V(q.x, 4, q.z), 1); yield* K.clear(1, 25); return 1;
  } },
  /** 孵化：刚落地的巢，趁它没长好拆掉 */
  hatch: { name: "新巢", w: 2, *run(K, c, ahead) {
    const G = K.G, n = c.threat > 3 ? 3 : 2, F = []; K.say("xi", any(["地上有新巢，刚扎根。趁它们还软，拆掉。", "这几个巢昨天还没有。它们长得越来越快了。"])); for (let i = 0; i < n; i++) { const [x, z] = ahead(rr(95, 170), (i - (n - 1) / 2) * 0.9), q = K.spot(x, z, 16); F.push(G.spawn("nest", q.x, 0, q.z, 0, { hpK: 0.7 })); } K.heat(8 + c.threat, 0.3);
    yield* K.raze("拆掉刚扎根的巢", F, { gap: 12, waves: [() => K.spawn("urchin", 4, { d: 100, a: 1.8 }), () => K.spawn("jelly", 4, { a: -2 })] }); K.prize(F[F.length - 1].p, 1); yield* K.clear(1, 20); return 1;
  } },
  /** 信使：追上有奖，追丢也没关系 */
  courier: { name: "落单的信使", w: 1, need: ["ray"], *run(K, c) {
    const G = K.G, p = G.pl.p, a = R() * 6.28, L = []; for (let i = 0; i < 9; i++) { const u = a + i * 0.72 * (a > 3.14 ? 1 : -1), r = 190 + (i % 3) * 65; L.push([Math.sin(u) * r, Math.cos(u) * r]); } K.say("xi", any(["有个信使从你头上过去了！它带着我们的坐标。", "信使，单飞的。追得上就追。"])); K.goal("追上信使", "变形飞过去最快；追丢了也不影响任务");
    if (yield* K.chase("信使", L, { hpK: 1.2 + c.threat * 0.15 })) { K.prize(p, 1); K.heal(0.25); return 1; } K.say("xi", "跑掉了。没关系，先办正事。"); return 0;
  } },
  /** 鳞潮：一大片飞鳞压过来，拿它们攒潮涌 */
  scales: { name: "鳞潮", w: 1, *run(K, c) {
    const G = K.G, D = ["front", "back", "sky", "sea"]; G.warn("鳞潮来了"); G.sfx("screech", null, 0.9); K.say("xi", any(["整片雷达都白了……是飞鳞，很多。", "它们聚成一片往你那边去了。撞进去，别停。"])); K.heat(14 + c.threat * 2, 0.15); for (let i = 0; i < 3; i++) G.later(i * 5 + 0.4, () => G.mode === "play" && K.pack(12, D[(i + c.id) % 4]));
    yield* K.kills(70, "冲散鳞潮"); K.cool(); G.pl.tide = 100; G.sfx("relay", null, 0.9); K.heal(0.25, "鳞潮散了：潮涌充满"); yield 1; return 1;
  } },
  /** 航标：老航标还能用，限时点完 */
  beacon: { name: "老航标", w: 1, *run(K, c, ahead) {
    const G = K.G, pl = G.pl, k = G.easy < 0.8 ? 1.4 : 1; let T = 30 * k, beep = 0; const L = [], a0 = G.cam.yaw; let x = pl.p.x, z = pl.p.z; for (let i = 0; i < 5; i++) { const l = Math.hypot(x, z), a = l > 250 ? Math.atan2(-x, -z) + rr(-0.6, 0.6) : a0 + rr(-1, 1) + i * 0.7; x += Math.sin(a) * 120; z += Math.cos(a) * 120; L.push(K.spot(x, z, 14)); }
    K.say("deng", any(["这一带有五根老航标，还通着电。顺手点亮，回去的人用得着。", "看见那根歪的航标没有？……我装的。去点一下。"])); K.goal("点亮老航标", ""); K.heat(5, 0.3);
    for (let i = 0; i < L.length; i++) { const q = L[i]; G.way = { x: q.x, z: q.z, r: 20, label: `${tr("航标")} ${i + 1} / ${L.length}` }; while (K.dist(q.x, q.z) > 20) { T -= G.dt || 0.03; K.sub(`${tr("剩余")} ${Math.max(0, T).toFixed(0)} ${tr("秒")}　${i} / ${L.length}`); if (T < 8 && (beep -= G.dt || 0.03) < 0) { beep = 1; G.sfx("tick", null, 0.9); } if (T <= 0) { G.way = null; K.cool(); K.say("deng", "灭了就灭了吧。人没事就行。"); return 0; } yield 0; } T += 5 * k; G.sfx("relay", null, 0.7); G.fx.ball(new V(q.x, 6, q.z), 4, 40, 0.5, [1.9, 1.3, 0.6], 0.8, 0.05); const s = new V(q.x, 0, q.z); G.fx.line(s, new V(q.x, 200, q.z), 5, 1.6, 2, 1.3, 0.6, 0); }
    G.way = null; K.cool(); K.prize(pl.p, 1); K.heal(0.25); return 1;
  } },
  /** 蚀影路过 */
  shadow: { name: "蚀影路过", w: 4, need: ["rival"], *run(K, c) { K.say("xi", any(["有东西在模仿你的航线……是蚀影，它找上你了！", "单机，高速，正对着你。那是蚀影。"])); yield 1; yield* K.rival("lan", { hpK: 0.45 + c.threat * 0.05, d: 130, goal: ["击败蚀影", "它学的是你的打法：等它收招再还手"] }); K.prize(K.G.pl.p, 1); K.heal(0.25); return 1; } },
};
let last = "";
const is = (c, ty) => c.type === ty || c.type === tr(ty); // 日文、英文版里关卡类型已经翻过了
/** 这次出击会遇到什么：{ id, at（插在第几段之前）, need } */
export function pickEvent(c, want) {
  if (want && EV[want]) return { id: want, at: c.stages.length > 1 ? 1 : 0, need: EV[want].need || [] }; if (!c || QUIET(c)) return null; const air = is(c, "空战"), L = Object.keys(EV).filter((k) => c.w >= EV[k].w && k !== last && (!air || ["courier", "beacon", "shadow"].includes(k)) && !(k === "courier" && is(c, "追击")) && !(k === "hatch" && is(c, "拆巢")) && !(k === "beacon" && is(c, "竞速")) && !(k === "bounty" && is(c, "猎杀")) && !(k === "shadow" && (/决斗/.test(c.type) || is(c, "决斗"))));
  const id = any(L); last = id; const n = c.stages.length; return { id, at: n > 1 ? 1 + Math.floor(R() * (n - 1)) : 0, need: EV[id].need || [] };
}
export function* runEvent(K, c, ev) {
  const G = K.G, pl = G.pl, ahead = (d, a = 0) => { const y = G.cam.yaw + a; let x = pl.p.x + Math.sin(y) * d, z = pl.p.z + Math.cos(y) * d; const l = Math.hypot(x, z), m = G.R - 90; if (l > m) { const b = Math.atan2(-pl.p.x, -pl.p.z) + a; x = pl.p.x + Math.sin(b) * d; z = pl.p.z + Math.cos(b) * d; } return [x, z]; };
  yield 1; G.sfx("ui", null, 0.6); G.toast(`${tr("突发遭遇")} · ${tr(EV[ev.id].name)}`); /* 只在最下边出一行小字，不弹黑底横幅 */ const ok = yield* EV[ev.id].run(K, c, ahead); G.way = null; G.marks = null; G.assets.length = 0; K.cool(); run.n++; run.ok += ok ? 1 : 0; yield 1.2;
}
export const run = { n: 0, ok: 0 }, EVENTS = Object.keys(EV);
