/*
 * 星际样板关 · 剧情与关卡流程（跑在战斗内核里，没有画面也能走完）
 * 世界观见 ../../世界观.md。这一关是第一幕《碎环》：长明号第一次穿过潮门，去找四十年前失踪的归灯号。
 */
import { CAT } from "./launch.js";
import { Vector3 as V } from "three";
import { SITES, CARRIER } from "./world.js";
import { createAllies } from "./allies.js";
import { ACT } from "./acts.js";
import { STORY, RECS, flows } from "./story.js";
import { names, voice } from "./cast.js";

const ST = STORY[ACT];
export const STAGES = ST ? ST.stages : [
  { title: "碎环", sub: "潮门另一侧 · 环带外缘" },
  { title: "望舒船坞", sub: "归灯号的护卫机，四十年没有回港" },
  { title: "静噪", sub: "链路中断" },
  { title: "蚀影", sub: "归灯号残骸" },
];
export const OPENING = ST ? ST.opening : [
  "四十年前，「归灯号」从潮门另一侧送回来一样东西：潮心。一块拳头大的晶体，够一座城亮一百年。",
  "船没有回来，三百一十二个人也没有。跟着晶体来的，是另一种东西。我们叫它「蚀」。",
  "蚀只追潮心。哪里有，哪里就会烧起来。人类把潮心装进机甲，打了四十年。",
  "归灯号返航的路上，在七颗星球留下七座灯站。夜航队把它们一座一座夺了回来。",
  "第七盏灯亮起的那一夜，七盏灯连成一线。归灯号沉默了四十年的信标，自己亮了。",
  "长明号驶进潮门。打头阵的机体里，装着编号为零的那一块。",
];

export function createMission(S) {
  const { P } = S, e = (t, d) => S.emit(t, d), tmp = new V(), M = { i: -1, state: "idle", beacon: null, wait: 0, done: false }, A = createAllies(S); M.allies = A; A.home = CARRIER.p;
  let co = null, wait = 0, cond = null, side = [], chat = 0;
  const say = (who, text, d = 3.6) => { [who, text] = voice(S.unit, who, text); e("say", { who, text, d }); };
  /** 在玩家前方的扇面里找一块空地放敌人 */
  const at = (d, a = 0, y = 0) => { const s = SITES[M.i]; for (let k = 0; k < 24; k++) { const q = P.yaw + a + S.rr(-0.15, 0.15) * (1 + k * 0.3), p = new V(P.p.x + Math.sin(q) * d, P.p.y + y + S.rr(-12, 12) * (1 + k * 0.2), P.p.z + Math.cos(q) * d); if (p.distanceTo(s.p) < s.r && S.W.push(tmp.copy(p), 16) === 0) return p; } const p = s.p.clone(); S.W.push(p, 16); return p; };
  /** 有裂口开着，敌人就从裂口里出来；没有才从石头后面绕出来 */
  const src = () => { const r = S.foes.find((f) => f.kind === "rift"); return r ? tmp.copy(r.p).add(new V(S.rr(-1, 1), S.rr(-1, 1), S.rr(-1, 1)).multiplyScalar(26)).clone() : null; };
  const rift = (d, a = 0, y = 20, pour = 3) => { const f = S.spawn("rift", at(d, a, y), { pour }); f.t = 1.5; e("rift", { f }); return f; };
  const pack = (n, d, a = 0, sp = 0.7, kind = "mote") => { for (let i = 0; i < n; i++) S.spawn(kind, src() || at(d + S.rr(-30, 30), a + (i / Math.max(1, n - 1) - 0.5) * sp, S.rr(-30, 40))); };
  const clear = (n = 0) => () => S.foes.length <= n;
  /** 冲舰的一股：绕开玩家直扑长明号 */
  const siege = (n, d = 300, a = 0.9) => { for (let i = 0; i < n; i++) S.spawn("mote", src() || at(d + S.rr(-30, 30), (i % 2 ? a : -a) + S.rr(-0.2, 0.2), S.rr(-20, 50)), { siege: 1 }); };
  /** 信使：带着你的位置往外逃。逃掉就招来一批增援；截住有零件 */
  const courier = (t = 26) => { const f = S.spawn("wing", at(330, S.rr(-0.5, 0.5), 30), { flee: t, hp: 150, max: 150 }); e("courier", { f }); watch(() => f.dead, () => {}); return f; };
  S.onFled = null;
  const later = (t, fn) => side.push({ t, fn });
  const watch = (c, fn) => side.push({ c, fn });
  /** 友军从玩家身后赶到 */
  const behind = (d, x, y = 20) => { const p = new V().copy(P.p).addScaledVector(P.F, -d).addScaledVector(P.X, x); p.y += y; S.W.push(p, 14); return p; };
  const jets = (n) => { for (let i = 0; i < n; i++) { const a = A.add("jet", behind(150 + i * 30, (i % 2 ? 1 : -1) * (60 + i * 25), 30 + i * 8)); a.v.copy(P.F).multiplyScalar(200); a.yaw = P.yaw; S.axes(a); } };
  const ran = () => { const a = A.add("sui", behind(260, -70, 10)); a.v.copy(P.F).multiplyScalar(150); a.yaw = P.yaw; S.axes(a); return a; };
  const leave = () => { for (const a of S.allies) if (!a.out) { a.out = true; a.t = 0; } for (const f of S.foes) f.at = null; };
  // 友军的无线电：隔几秒才说一句，不抢主线台词
  const radio = (ev) => { if (ev.k === "down") { chat = 5; if (ev.a.role === "sui") say("ran", "推进器坏了……我退回长明号。剩下的拜托了！", 3.6); else if (ev.a.role === "ting") say("ji", "中弹，脱离。别回头。", 2.6); else say("yan", "雨燕中弹，返航。", 2.4); return; } if (ev.k === "low" || ev.k === "saved") chat = 0; if (chat > 0 || ev.a.role !== "sui") return; const L = { taunt: ["它盯着我呢！绕后，打喷口！", "我顶住它正面，你快去背后！"], loose: ["它转向你了，小心冲撞！"], low: ["装甲见底了！知潮，过来掩护我一下！"], saved: ["呼……欠你一次。潮涌的能量分你一半！"], engage: ev.f && ev.f.kind === "yuan" ? ["那台打冷枪的交给我来追！"] : null }[ev.k]; if (!L) return; chat = 7; say("ran", L[Math.floor(S.R() * L.length)], 3); };
  M.onAlly = radio;

  const FLOW = ST ? flows(ACT, { S, P, M, A, e, say, at, rift, pack, clear, siege, courier, later, watch, behind, jets, ran, leave }) : [
    function* () {
      A.carrier(CARRIER.p); e("music", { n: "calm" }); e("cat", {}); yield 3; say("xi", "夜航一号，弹射完成。链路正常，弹道我替你算。", 3.8); yield 3.4; jets(3); say("yan", "雨燕编队跟上了。小沈，前面交给我们开路。", 3.4); yield 3; say("deng", "先别往里冲。石头缝里有东西在动。", 3); yield 3;
      S.base = { p: CARRIER.p.clone().add(new V(0, 30, 0)), hp: 100, max: 100, name: "长明号", ship: 1 }; say("cap", "舰桥呼叫夜航一号。蚀只追潮心——这片环带里，最大的一块就在长明号的主炉里。", 4.6); yield 4.4; say("cap", "主炉一停，潮门就关，舰上两千人谁也走不了。把它们挡在外面。", 4.4); yield 2.2;
      pack(8, 330, 0, 0.7); e("goal", { h: "守住长明号", s: "清掉前哨。准星大致对着它们，自动跟枪" }); e("tut", { k: "fire" }); e("music", { n: "battle" }); yield clear(2);
      say("xi", "空间在裂开——它们是从那道口子里出来的！", 3); rift(380, 0.2, 40); pack(9, 310, 0.2, 1.5); later(3.2, () => { siege(6); say("cap", "有一股绕开你，直扑舰体！护罩只扛得住四下，近防炮扫不完，帮我们拦！", 3.8); e("goal", { h: "封住蚀隙", s: "敌人从裂口里出来。它张开的三秒最脆，那时集中火力；橙色的蜂会冲舰，先拦下" }); later(4.5, () => { say("cap", "夜航一号，我把一轮齐射留给你。报个位置，舰炮就到。", 3.6); e("tut", { k: "call" }); }); }); e("tut", { k: "mis" }); yield clear(3); yield 0.6;
      say("deng", "蚀翼。它俯冲的时候别站着不动。", 3.2); pack(3, 330, 0.3, 0.9, "wing"); pack(4, 300, -0.5, 0.6); later(4, () => { siege(7, 320, 1.2); say("cap", "又来一股！夜航一号，舰体交给你了。", 3); }); e("tut", { k: "dash" }); later(5, () => e("tut", { k: "guard" })); yield clear(); yield 0.8;
      say("xi", "有一台在往外跑——它要去报信！人形追不上，变形！", 3.6); const c = courier(30); e("goal", { h: "截住信使", s: "变成飞机追上去。贴到 240 米内子弹才打得穿，重型弹不受限制" }); e("tut", { k: "jet" }); yield () => c.dead; if (c.fledOut) { say("deng", "让它跑了。来了一批，打起精神。", 3); pack(8, 320, 0, 1.6); pack(2, 340, 1, 1, "wing"); yield clear(); } else say("ran", "漂亮！这下它们不知道我们在哪。", 3); yield 0.8; say("zhi", "清干净了。信标在船坞那边。飞过去更快。", 3);
    },
    function* () {
      jets(2); say("xi", "望舒船坞……归灯号的护卫机当年就停在这儿。灯还亮着，吊臂也在动。", 4.4); yield 3.6; say("zhi", "有东西在替它们干活。", 2.6); yield 1.2;
      S.base = { p: SITES[1].p.clone().add(new V(0, 20, 0)), hp: 100, max: 100, name: "望舒航标" }; say("cap", "长明号呼叫。船坞的航标里存着归灯号最后的航线——蚀正在拆它。", 4.4); yield 4.2; say("cap", "航标没了，就再也没人知道归灯号去了哪里，做了什么。守住它。", 4); yield 2;
      e("music", { n: "battle" }); { const q = S.spawn("duan", at(290)); q.quiet = 2.2; say("deng", "有一台出来了。手里拎着拆船刀……是船坞自己的检修机。", 3.4); e("intro", { f: q }); e("goal", { h: "击破「断锋」", s: "它举刀停住就要冲过来。举盾弹开或者闪开，砍空之后上去还它一刀" }); e("tut", { k: "sword" }); later(6, () => pack(4, 300, 0.6, 0.8)); yield () => q.dead; yield 0.8; }
      say("xi", "后面还有大的！", 2); const b = S.spawn("bi", at(260)); b.quiet = 1.5; pack(6, 280, 0.5, 0.9); later(9, () => { rift(360, -0.9, 50, 2); siege(4, 320, 1.1); say("xi", "船坞边上也裂开了！橙色那几台去拆航标了！", 3.2); }); e("intro", { f: b }); e("goal", { h: "击破「壁」", s: "正面打不穿。绕到背后，或等它冲过来再躲开" }); e("tut", { k: "flank" });
      later(2.5, () => { ran(); say("ran", "挡在前面的，交给我！知潮，你绕它背后！", 3.6); }); later(7, () => e("tut", { k: "team" }));
      let t0 = S.t; yield () => b.dead || b.hp < b.max * 0.6 || S.t - t0 > 36; const y = S.spawn("yuan", at(400, 0.7, 60)); y.quiet = 1.5; y.cd = 2.5; e("intro", { f: y }); say("xi", "红线！有人在瞄你！躲到石头后面去！", 3.4); e("goal", { h: "击破「远星」", s: "红线停住就要开火：躲到石头后面，或侧向闪避" }); e("tut", { k: "cover" }); later(1, () => { pack(6, 300, -0.6, 0.8); pack(2, 340, 2.4, 0.6, "wing"); }); later(8, () => { siege(5, 330, 1.3); say("cap", "又一股冲着航标去了。夜航一号，别被狙击手拖住。", 3.6); }); yield clear(); yield 0.6; { say("xi", "又有两台信使！一左一右！", 2.8); later(5, () => { const q = S.spawn("duan", at(300, -0.8)); q.quiet = 1.2; }); const c1 = courier(34), c2 = courier(34); e("goal", { h: "截住信使", s: "飞机形态追击。重型弹可以一次炸掉一片" }); yield () => c1.dead && c2.dead; if (c1.fledOut || c2.fledOut) { pack(7, 320, 0, 1.6); const b2 = S.spawn("bi", at(300, 0.4)); b2.quiet = 1.2; say("deng", "漏了一台。增援到了。", 2.6); yield clear(); } } yield 0.8;
      say("deng", "拿刀的、举盾的、打冷枪的，都是归灯号带出去的机型。蚀照着造了四十年。", 4.2); yield 3.6; say("deng", "残骸里有零件，能修装甲，也能学它们的打法。", 3.6); e("tut", { k: "salvage" });
    },
    function* () {
      jets(2); const r0 = ran(); say("ran", "信号越来越清楚了。喂，阿汐，你那边——", 3.4); yield 2.8; say("xi", "……全是杂音……知潮？链路要断……自己瞄——", 3.6); yield 2.2; leave(); e("link", { on: false }); say("ran", "我看不见你了！干扰太强，我去外面绕——", 3);
      e("music", { n: "battle" }); const j = S.spawn("jing", at(330, 0, 30)); j.quiet = 1.5; pack(8, 300, 0, 1.4); e("intro", { f: j }); e("goal", { h: "找出干扰源", s: "链路断了，没有人帮你算弹道。把准星压在天线环上自己打" }); e("tut", { k: "jam" });
      const t0 = S.t; yield () => j.dead || j.gun.off || S.t - t0 > 40;
      if (j.dead || j.gun.off) { e("link", { on: true }); say("xi", "——听得到吗？链路回来了！", 2.8); }
      const b = S.spawn("bi", at(280, 0.5)), y = S.spawn("yuan", at(430, -0.5, 50)); y.cd = 3.5; b.quiet = y.quiet = 1.2; later(1.5, () => { ran(); jets(2); say("ran", "我回来了！盾归我，冷枪归你！", 3.2); }); e("goal", { h: "拆掉它们的配合", s: names(S.unit, "壁会挡在远星前面。让岳燃牵住盾，你去追狙击手") }); later(9, () => { if (S.foes.length) { rift(360, 2.4, 40); pack(3, 340, 2.6, 0.9); S.spawn("duan", at(330, 2.2)).quiet = 1.4; say("yan", "背后开了一道口子！我们先咬住，你抽空来封！", 3.2); } }); yield clear(); yield 0.8; e("link", { on: true });
      say("xi", "信号源找到了。是归灯号的黑匣子。", 3.2); S.poi = { p: tmp.copy(SITES[2].p).add(new V(20, 10, 60)).clone(), poi: 1, k: 0, name: "归灯号 · 黑匣子" }; S.W.push(S.poi.p, 14); e("poiOn", { p: S.poi.p }); e("goal", { h: "读取黑匣子", s: "靠近后按住扫描" }); e("music", { n: "calm" }); e("tut", { k: "scan" }); yield () => S.poi.k;
      e("log", {}); say("wan", "这里是归灯号，舰长陆沉舟。三百一十二个人登舰的时候，都以为是去探路。", 5.6); yield 5.8; say("wan", "命令是去取一样东西。我们取到了。代价，是一颗太阳。", 4.6); yield 4.8; say("wan", "听到这段话的人，把潮心停下来。你每点亮一块，它们就多一个来的理由。", 5); yield 5.2; say("zhi", "……他们告诉我，潮心是挖出来的。", 3); yield 3.2; say("xi", "知潮，那信标不是求救，是诱饵。它在等你机体里的那一块。", 3.8); yield 1.6;
    },
    function* () {
      leave(); e("music", { n: null }); yield 1.2; const f = S.spawn("ace", at(300, 0, 20)); f.quiet = 5.5; f.inv = 5; e("aceIn", { f }); say("shi", "零……号……", 3); yield 3; say("zhi", "它在叫我的机体。它认得这块潮心。", 3.4); yield 2.4; say("ran", "知潮！等我们——", 1.8); yield 1.4; e("music", { n: "boss" }); e("intro", { f, big: 1 }); e("goal", { h: "击败蚀影", s: "别对着正面一直打。等它突进时弹反，或逼它过热" }); e("tut", { k: "ace" });
      watch(() => f.phase === 2, () => { say("shi", "那是……我们的……", 3.4); later(3.2, () => say("zhi", "七座灯站，全是你们先占的。想要，就自己来拿！", 4)); e("music", { n: "final" });
        later(7, () => { if (f.dead) return; say("shi", "都……拿回来。", 2.6); rift(380, 2.6, 60); pack(9, 330, 3.1, 2.4); pack(3, 360, 1.6, 1.2, "wing"); });
        later(10, () => { if (f.dead) return; A.carrier(tmp.copy(SITES[3].p).add(CARRIER.far)); e("carrier", { p: tmp.clone() }); say("cap", "这里是长明号。全舰火力，覆盖蜂群。给夜航一号开一条路。", 4); S.base = { p: tmp.clone().add(new V(0, 30, 0)), hp: 100, max: 100, name: "长明号", ship: 1 }; later(5, () => { if (!f.dead) { siege(6, 330, 1.4); say("cap", "它们冲着舰来了！夜航一号，舰体撑得住——你专心对付那一台。", 4); } }); later(2.6, () => { jets(4); ran(); say("ran", "小的归我们！那一台，交给你！", 3.2); }); later(6.5, () => { const a = A.add("ting", behind(300, 90, 40)); a.v.copy(P.F).multiplyScalar(200); a.yaw = P.yaw; S.axes(a); say("ji", "霆，入列。侧翼我来清。", 2.8); }); }); });
      yield () => f.dead; e("music", { n: null }); yield 2.2;
      say("shi", "看见了……都在……你们那里……", 4); yield 4.2; e("music", { n: "dawn" }); say("xi", "信标灭了。结束了……吗？", 3.2); yield 3.4; say("deng", "小沈。你抬头看看环。", 3); yield 1.6; e("answer", {}); yield 4.6; say("zhi", "……它不是在求饶。它在报位置。", 3.4); yield 3.8;
    },
  ];

  function run(i) { M.i = i; S.stage = i; M.state = "fight"; S.travel = false; S.site = SITES[i]; M.beacon = null; side = []; S.foes.length = 0; S.calm.length = 0; M.hold = null; S.wrecks.length = 0; for (const it of S.takeDrops()) e("loot", { it, p: S.P.p.clone() }); S.poi = null; S.base = null; M.hull = null; M.g0 = { dmg: S.stat.dmg, time: S.stat.time, kills: S.stat.kills, exec: S.stat.exec, saves: S.stat.saves || 0 }; S.clearOrd(); A.clear(); e("link", { on: true }); co = FLOW[i](); wait = 0; cond = null; e("stage", { i, ...STAGES[i] }); }
  /** 从某一段开始（首次进入或失败重来）；第一段第一次是从长明号弹射 */
  M.start = (i, fresh = true) => { S.place(i); if (i === 0 && !M.fails) { M.deck(); P.v.set(0, 0, 0); M.catT = CAT.T; } S.revive(fresh ? P.max : P.max * 0.8); run(i); if (M.catT > 0) S.travel = true; };
  /** 入学：不弹射、不记关卡，直接在第一段的空域里跑教学脚本 */
  M.flight = (gen) => { S.place(0); S.revive(P.max); M.i = 0; M.school = 1; S.stage = 0; M.state = "fight"; S.travel = true; /* 练习没有战区边界，也不会因为停着被集火 */ side = []; S.foes.length = S.calm.length = S.wrecks.length = S.recs.length = 0; S.base = S.poi = null; M.beacon = M.hold = null; S.clearOrd(); A.clear(); e("link", { on: true }); co = gen; wait = 0; cond = null; };
  /** 站到长明号的弹射轨起点 */
  M.deck = () => { const c = CARRIER; P.p.set(c.p.x + c.cat[0][0], c.p.y + c.cat[0][1] + 10.6, c.p.z + c.cat[0][2] + 6); P.v.set(0, 0, 0); P.yaw = 0; P.pitch = 0; S.axes(P); S.camPos(P.cam, false); };
  /** 连败支援：同一段每失败一次，受到的伤害少一成二，最多少四成 */
  /** 跳过弹射：直接放到弹射完的位置 */
  M.catSkip = () => { if (!(M.catT > 0)) return; const t = M.catT; P.p.z += Math.min(1, t / CAT.fire) * 300; P.v.set(0, 0, 120); M.catT = 1e-4; };
  M.fails = 0; M.catT = 0; M.retry = () => { M.fails++; S.aid = Math.max(0.6, 1 - M.fails * 0.12); M.start(M.i); };
  /** 呼叫长明号：打在锁定目标或准星前方 */
  const call = () => { const s = A.strike; if (!M.linked) { e("callNo", { why: "链路断了 · 舰桥听不见" }); return; } if (s.cd > 0) { e("callNo", { why: `舰炮装填中 · ${Math.ceil(s.cd)} 秒` }); return; } if (M.state !== "fight" || !S.foes.length) { e("callNo", { why: "附近没有目标" }); return; } A.call(P.tgt && !P.tgt.dead ? tmp.copy(P.tgt.p).addScaledVector(P.tgt.v, 1.2) : tmp.copy(P.p).addScaledVector(P.F, 300), (A.ship || { p: CARRIER.p }).p); S.stat.calls = (S.stat.calls || 0) + 1; };
  const PAR = ST ? ST.par : [150, 150, 150, 130];
  if (ST) S.recs = RECS.filter((r) => r.act === ACT && !(S.o.recGot || {})[r.id]).map((r) => { const p = new V(...r.at).add(SITES[r.s].p); S.W.push(p, 14); return { p, poi: 1, k: 0, name: r.name, rec: r }; });
  /** 过关评分：守得好、伤得少、没倒下、打得快 */
  const grade = () => { const g = M.g0, s = S.stat, hull = S.base ? Math.max(0, S.base.hp) : M.hull, dmg = s.dmg - g.dmg, t = s.time - g.time, fails = M.fails; let n = 100; if (hull != null) n -= (100 - hull) * 0.45; n -= Math.min(30, dmg / 45); n -= Math.min(36, fails * 14); n -= Math.min(15, Math.max(0, t - PAR[M.i]) / 6); n += Math.min(8, ((s.saves || 0) - g.saves) * 5 + (s.exec - g.exec) * 2); const r = n >= 88 ? "S" : n >= 74 ? "A" : n >= 55 ? "B" : "C"; const q = { i: M.i, r, n: Math.round(Math.min(100, n)), hull: hull == null ? null : Math.round(hull), name: S.base ? S.base.name : M.hullN, dmg: Math.round(dmg), sec: Math.round(t), fails, kills: s.kills - g.kills, saves: (s.saves || 0) - g.saves }; M.grades[M.i] = q; e("grade", { g: q }); return q; };
  M.grades = []; M.linked = true;
  S.script = (dt, I) => {
    M.dt = dt;
    if (M.catT > 0) { M.catT -= dt; if (wait > 0 && wait < 0.5) wait = 0.5; /* 飞出去之前不说话 */ P.v.x = 0; P.v.y = M.catT < 0.45 ? 14 : 0; P.v.z = M.catT > CAT.fire ? 0 : M.catT > 0.5 ? Math.min(200, P.v.z + 300 * dt) : P.v.z + (120 - P.v.z) * Math.min(1, dt * 6); if (M.catT <= 0) { S.travel = false; e("catOff", {}); } }
    if (S.base && S.base.ship && !P.dead) { const near = P.p.distanceTo(S.base.p) < 300; if (near) { if (P.hp < P.max) P.hp = Math.min(P.max, P.hp + 70 * dt); if (P.heat > 0) P.heat = Math.max(0, P.heat - 25 * dt); } if (near !== !!M.sup) { M.sup = near; if (near && !(M.catT > 0) && S.t > 8) e("resup", {}); } }
    { const b = S.base; if (b && b.to && !P.dead) { const d = tmp.copy(b.to).sub(b.p), l = d.length(); b.mov = l > 1; if (b.mov) b.p.addScaledVector(d.divideScalar(l), Math.min(l, b.sp * dt)); } }
    { const h = M.hold; if (h && !P.dead && S.base) { h.on = P.p.distanceTo(S.base.p) < h.r; if (h.on) h.k = Math.min(1, h.k + dt / h.d); } }
    for (const v of S.ev) if (v.t === "poi" && v.T.rec && !v.T.got) { v.T.got = 1; S.recN++; e("rec", { r: v.T.rec }); }
    chat -= dt; for (const q of [...side]) if (q.c ? q.c() : (q.t -= dt) <= 0) { side.splice(side.indexOf(q), 1); q.fn(); }
    for (const v of S.ev) { if (v.t === "ally" && !v.seen) { v.seen = 1; radio(v); if (v.k === "down" && M.state === "fight" && M.linked) { const i0 = M.i; if (v.a.role === "sui") later(24, () => { if (M.i === i0 && S.foes.length && !S.allies.some((q) => q.role === "sui" && !q.out)) { ran(); say("ran", "推进器换好了，我回来了！", 2.6); } }); else if (v.a.kind === "jet") later(18, () => { if (M.i === i0 && S.foes.length && S.allies.filter((q) => q.kind === "jet" && !q.out).length < 3) jets(1); }); } } if (v.t === "link") M.linked = v.on; }
    if (M.state === "travel") { const b = M.beacon; if (P.p.distanceTo(b) < 70) { const hp = Math.max(P.hp, P.max * 0.7); P.hp = hp; M.fails = 0; S.aid = 1; run(M.i + 1); } return; }
    if (I && I.call) call(); if (M.state !== "fight") return; if (wait > 0) { wait -= dt; return; } if (cond) { if (!cond()) return; cond = null; }
    const r = co.next(); if (r.done) { grade(); if (M.i >= FLOW.length - 1) { M.state = "end"; M.done = true; e("end", {}); return; } M.state = "travel"; S.travel = true; const n = SITES[M.i + 1]; M.beacon = n.p.clone().add(new V(0, 0, -n.r * 0.62)); e("travel", { p: M.beacon, next: STAGES[M.i + 1] }); e("goal", { h: "前往" + STAGES[M.i + 1].title, s: "跟着信标走。路上可以拆残骸修理" }); e("music", { n: "calm" }); return; }
    if (typeof r.value === "number") wait = r.value; else cond = r.value;
  };
  return M;
}
