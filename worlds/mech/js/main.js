/* 潮心防线 · 主流程：载入 → 机库（选机体 / 章节）→ 简报 → 登机弹射 → 空降 → 战斗（检查点）→ 结算 → 下一章 → 结局 */
import * as THREE from "three";
import { lordOf } from "./lords.js";
import { createPipeline, MOBILE, phonePR } from "./render.js";
import * as L from "./level.js";
import { foldWings } from "../space/js/wings.js";
import { entrance } from "./entrance.js";
import { createCover } from "./cover.js";
import { tale, noteOf, NOTES, ENDS, CREDITS, createChoice } from "./tale.js";
import { NEAR, loadModel, createRig, PAINTS } from "./lan.js";
import { createAnimator } from "./anim.js";
import { createFX } from "./fx.js";
import { createGame, createWorld } from "./game.js";
import { SPECS } from "./foes.js";
import "./foes/index.js";
import { createHud } from "./hud.js";
import { createInput } from "./input.js";
import { createCockpit } from "./cockpit.js";
import { createAudio } from "./audio.js";
import { createShow, CAST } from "./show.js";
import { preloadCast, portrait as makePortrait } from "./portraits.js";
import { createWeather } from "./weather.js";
import { UNITS, UNLOCKS, unit } from "./units.js";
import { POI, endless, openSea, makeKit } from "./missions.js";
import { createCoach } from "./coach.js"; import { markDock } from "./oneline.js";
import { school } from "./school.js"; import { legend } from "./legend.js"; import { openLog } from "./log.js";
import { LEVELS, WORLDS, HUBSAY } from "./levels.js";
import { MODS, modsOf } from "./stages.js";
import { createProps, createHazard, HAZ } from "./props.js";
import { createStarmap } from "./starmap.js";
import { progress as survey, readCamp, CHAPS, NODES, ACTS, nodeOf, chapOf, actOf, after, deepOpen as chDeep, spaceURL } from "./campaign.js";
import { pickEvent, runEvent, EVENTS } from "./events.js";
import { SHADE } from "./rival.js";
import { t as tr, html, deep, page, watch, LANG, EN, PACE, setLang } from "./i18n.js";
import * as gear from "./gear.js"; import { SIG } from "./boss.js"; import { KITS, kitOf } from "./kits.js";
import { cut, release } from "./cut.js";
import { outfit } from "./firepower.js";
import { warmThumbs, allThumbs, soon as soonThumb, sample as armSample } from "./arms.js"; import { ready as prime } from "./warm.js";
import { createBay } from "./bay.js"; import { PLANS, loadPlan, savePlan, intel } from "./plan.js";
import { createFar, FAR_COLS } from "./far.js";
import { OUT } from "./outpost.js"; import { createCaches } from "./cache.js";
import { createPlanets, createSky, PLANETS } from "./planet.js";
import { autoQuality } from "../../../shared/perf.js";
import { createQuality } from "../space/js/quality.js";

const $ = (s) => document.querySelector(s), V = THREE.Vector3, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, out = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3), ex = (dt, k) => 1 - Math.exp(-dt * k);
preloadCast(); page(); if (EN) watch(); /* 拼出来的句子里漏网的全角标点 */ for (const o of [UNITS, UNLOCKS, LEVELS, WORLDS, HUBSAY, MODS, HAZ, PAINTS, ACTS, CHAPS, NODES]) deep(o); for (const k in SPECS) { SPECS[k].name = tr(SPECS[k].name); SPECS[k].tip = tr(SPECS[k].tip); }
if (MOBILE) document.body.classList.add("touch");
const canvas = $("#c"), qs = new URLSearchParams(location.search), TEST = qs.has("test");
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("wx.mech." + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("wx.mech." + k, JSON.stringify(v)); } catch {} } };
const AR = window.WXArcade || { getStardust: () => 0, addStardust: () => 0, spendStardust: () => false, getBest: () => null, recordBest: () => false, unlock: () => false };

release(canvas); const P = createPipeline(canvas), { renderer, tier, fin } = P, W = L.createWorldUniforms();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.5, 4200), audio = createAudio(), hud = createHud(), input = createInput($("#ui"), canvas);
const sun = new THREE.DirectionalLight(0xffa866, 4.5), rimL = new THREE.DirectionalLight(0x7fb0ff, 1.2), flash = new THREE.PointLight(0xffffff, 0, 90, 1.6); sun.castShadow = true; sun.shadow.mapSize.set(tier.shadow, tier.shadow); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 220 }); scene.add(sun, sun.target, rimL, rimL.target, flash);
const mirror = L.createMirror(renderer, tier.mirror), hangarG = new THREE.Group(), cityG = new THREE.Group(); scene.add(hangarG, cityG); cityG.visible = false;
const show = createShow({ sfx: (n) => audio.play({ card: "card", type: "type", ui: "ui", unlock: "unlock", mission: "mission" }[n] || n, n === "type" ? 0.35 : 0.8, 0, 1) }); hud.talk = (w, t, d) => show.talk(w, t, { dur: d }); hud.talkHold = show.holdTalk; hud.talkWait = show.waitTalk; hud.talkClear = () => show.clearTalk();
const cover = createCover({ calm: TEST && qs.has("still") }); const covReady = cover.load("lan"); let viewK = "all", handy = false; /* 主页的封面画：拖动、换涂装、看部位、进机库时让位给三维机体 */
let caches, H, planets, water, floorGloss, ripples, rig, anim, fx, G, sky, envs = {}, wx, U = UNITS[0], K, far = null, shop, run = { ch: null, sea: false, stage: 0, tries: 0 }, mode = "load", time = 0, cine = null, sceneName = "hangar", paint = PAINTS[0], quality, prScale = 1, paused = false;

// ———————————————— 载入 ————————————————
const BOOT = 8, gate = window.__gate, shell = (() => { try { return parent !== window && parent.__mechShell; } catch { return null; } })(); let done = 0, gated = 0; const tick = () => { done++; gate.p(Math.min(0.99, done / BOOT)); };
/** 机库里闲着的时候先备好：下一关的背景图、星图上的星球、装备小图。点开时就是现成的 */
async function idle() {
  const calm = () => mode === "hangar" && !show.busy && !shop.busy && !document.hidden, nap = (ms) => new Promise((ok) => setTimeout(ok, ms)); new Image().src = new URL(`assets/planet/${nextCh().planet}.webp`, document.baseURI).href; await nap(2400);
  while (!calm() || !cityReady) await nap(400); smap ||= createStarmap({ sfx: (n) => audio.play(n, 0.6), t: tr }); for (const w of WORLDS) { while (!calm()) await nap(400); smap.sphere(w.id); new Image().src = new URL(`assets/planet/${w.id}.webp`, document.baseURI).href; await nap(60); }
  warmThumbs(renderer, allThumbs(gear.SLOTS.map((q) => q.id), Object.keys(SIG).map((x) => ({ s: SIG[x].s, r: 2, x }))), calm);
}
/** 载入完：门后先画几帧把着色器编好，然后停下等玩家点启动；点火、开门，镜头从远处推进机库 */
async function openGate() {
  const back = qs.has("back"), go = nodeOf(qs.get("sortie")), then = () => { const mv = gear.told(); if (mv >= 0) setTimeout(() => hud.toast(tr(mv ? `地面和太空合成一个游戏了。太空的 ${mv} 件装备已经搬进同一个背包` : "地面和太空合成一个游戏了。太空的强化和零件已经搬过来"), 5.5), 900); if (go && CP.st[go.key].open) sortie(go); else if (qs.has("bay")) openShop(); idle(); }; if (TEST && !/[?&]gate/.test(location.search)) { gate.skip(); setTimeout(then, 60); return; } gated = 1; document.body.classList.add("gated");
  await Promise.race([covReady, new Promise((ok) => setTimeout(ok, 6000))]);
  await gate.ready(back); audio.unlock(); shell && !back && shell.full(); audio.play("chargeup", 0.8); audio.play("alarm", 0.25);
  await gate.open((n) => { if (n === 1) return audio.play("boot", 0.9); gated = 0; orbit.yaw = 1.15; orbit.dist = 58; audio.play("door", 1); audio.play("steam", 0.8); audio.play("tide", 0.5); }); document.body.classList.remove("gated"); then();
}
async function boot() {
  audio.preload(); const pm = (n) => loadModel(n, "assets/lan/", tick);
  const [wave, h, lan] = await Promise.all([L.tex("assets/level/wave.webp", { repeat: true, aniso: tier.aniso }, tick), L.loadHangar(W, tier, tick), pm(U.model)]);
  sky = createSky(W); scene.add(sky); H = h; hangarG.add(H.group); floorGloss = L.createFloorGloss(W, mirror, H.mats.FLOOR.uniforms.tMap.value); hangarG.add(floorGloss);
  models[U.model] = lan; rigs.lan = mkRig(lan); ({ rig, anim } = rigs.lan); rig.group.visible = true; ripples = L.createRipples(renderer);
  fx = createFX(scene, W, tier.particles); fx.light = flash; fx.ripples = ripples; water = L.createWater(W, mirror, wave, ripples); cityG.add(water); planets = createPlanets({ renderer, W, sky, water, tier, POI, low: tier.name === "low" || MOBILE }); cityG.add(planets.group); planets.space();
  applyPaint(savedPaint(U)); makeEnv(); wx = createWeather({ scene, W, fin, sky, sunL: sun, rimL, audio, tier, envs }); cockpit = createCockpit(envs.city); resize(); fin.uBloom.value = 0.5; quality = MOBILE ? createQuality({ id: "mechground4", ...phonePR(tier), set: (p) => { prScale = p; resize(); } }) : autoQuality({ id: "mech", maxPR: Math.min(devicePixelRatio || 1, tier.pr), setPR: (p) => { prScale = p; resize(); }, setBloom: (b) => { P.bloomOn = b; fin.uBloom.value = b ? 0.5 : 0; } });
  G = createGame({ scene, camera, fx, rig, anim, unit: U, hud, audio, input, ripples, models, fin, sun, W, haptic: MOBILE, low: tier.name === "low" || MOBILE, finisher, onFail, onPhase, wear });
  G.note = (id, n = 1, key) => { if (!G.school && !G.free) gear.note(id, n, G.lvD ?? 1, key); }; gear.onTrial(({ g, k, t }) => { hud.toast(`${tr("考核通过")} · ${tr(t.name)}　${tr(g)} ${tr(k ? "三段开放，可以选路线" : "二段开放")}`, 4); G.sfx("unlock", null, 1); });
  Object.assign(G, { I: input, bossIntro, music: (n) => audio.music(n), big: (a, b, s) => hud.big(a, b, s), toast: (q, d) => hud.toast(q, d) }); G.props = createProps(W, G); G.choice = createChoice({ input, html, tr, sfx: (n) => audio.play(n, 0.8) }); G.hint = (t) => hud.hint(t); G.haz = createHazard(G, G.props); G.onClear = () => { G.props.clear(); G.haz.off(); hud.hint(null); }; G.ticks.push((dt) => G.haz.update(dt), (dt) => G.props.update(dt)); G.lamp = (m) => wx.lamp(m); G.kingIntro = kingIntro; K = makeKit(G, hud); caches = createCaches(G, { fx, K }); G.ticks.push((dt) => caches.tick(dt)); G.prizeBy(K); G.gearN = 0; G.onGear = () => { G.gearN++; gearUp(); }; G.rivalIntro = rivalIntro; hud.thumb = (it, put) => soonThumb(renderer, it, put || (() => {})); shop = createBay({ renderer, sfx: (n) => audio.play(n, 0.7), onChange: () => { G.regear(); refreshUI(); }, onView: (k, d) => { if (mode !== "hangar") return; document.body.classList.toggle("bayd", d > 0); setView(k || "all"); if (d > 1) orbit.gd *= 0.86; }, onHunt: (k) => (hunt = k), toast: (s) => hud.toast(s) }); G.regear(); useJet(); enterHangar(true); buildHangarUI(); openGate(); requestAnimationFrame(loop);
  far = createFar(W, tier.name === "low" || MOBILE, planets.rockM); far.group.visible = false; cityG.add(far.group);
  cityP = (async () => { const n = nextCh(); await usePlanet(n.planet, n.seed); cityReady = true; await needModels(n.foes); audio.preloadBattle(); })(); cityP.catch((e) => { console.error(e); });
  const want = store.get("unit", "lan"); if (want !== "lan" && UNITS.some((u) => u.id === want)) setUnit(want).catch(() => {});
}
const models = {}, rigs = {};
const mkRig = (m) => { const r = createRig(m, { physical: tier.physical, glow: 3.4 }); r.group.visible = false; scene.add(r.group); const a = createAnimator(r); if (m.name === "xluan2") { let wf = 1; const up = a.update; a.update = (dt, S) => { up(dt, S); wf += ((a.st.spread > 0.95 ? 0 : 1) - wf) * (1 - Math.exp(-dt * 5.5)); foldWings(r, wf); }; } return { rig: r, anim: a }; };
/** 换星球：生成地形和碰撞；同一时间只留一颗。seed 换了，石头的摆法就换 */
/** 第二关起三台一起出击；入学和第一关只有自己选的那台 */ const teamOf = (o) => !o.school && !(o.ch && o.ch.id < 2); let planetJob = Promise.resolve(); const usePlanet = (id, seed = 0) => (planetJob = planetJob.catch(() => {}).then(() => swapPlanet(id, seed)));
async function swapPlanet(id, seed) { const q = await planets.load(id, seed); if (q !== planetNow) { planetNow = q; cityWorld = createWorld(id === "sea" ? [...q.cols, ...FAR_COLS] : q.cols); planetEnv(); } if (sceneName === "city") { G.world = cityWorld; planets.enter(); } return q; } let planetNow = null;
/** 飞行形态的模型：后台下载，没到之前先用简模顶着 */
const jetJob = {}; const needJet = (n) => models[n] || (jetJob[n] ||= loadModel(n, "assets/lan/").then((m) => (models[n] = m)).catch((e) => { delete jetJob[n]; console.warn(n, e); return null; }));
function useJet() { const id = U.id, n = U.jet, k = U.jetK; G.J.use(id, models[n] || null, savedPaint(U), tier.physical, k); if (!models[n]) needJet(n).then((m) => m && U.id === id && !G.J.on && G.J.use(id, m, savedPaint(U), tier.physical, k)); }
/** 手上的光剑和枪换成身上装备的样子 */
function gearUp() { const g = G.U.arms; if (!g || !rig) return; const a = outfit(rig, { blade: g.blade, gun: g.gun }); if (a.blade) fx.bladeCol.value.setRGB(...a.blade.col); else fx.bladeCol.value.copy(rig.glowColor); }
const RIV = { rival: ["xace", "xjet"], "rival.sui": ["xbi2", "xjet"], "rival.ting": ["xyuan", "xjet"], "rival.lan2": ["xluan2", "xjet"], "rival.sui2": ["xsui2", "xjet"], "rival.ting2": ["xye", "xjet"], "rival.one": ["xluan2", "xjet"] };
async function needModels(types = []) { const names = [...new Set(["xgnat", "xwing", ...types].flatMap((t) => RIV[t] || (SPECS[t] ? [SPECS[t].model || t] : t[0] === "x" ? [t] : [])))].filter((n) => !models[n]); await Promise.all(names.map(async (n) => { models[n] = await loadModel(n, "assets/lan/"); })); }
/** 换机体：模型第一次用到时才下载 */
let unitJob = 0; async function setUnit(id) { const u = unit(id), job = ++unitJob; if (!rigs[id]) { const m = (models[u.model] ||= await loadModel(u.model, "assets/lan/")); rigs[id] ||= mkRig(m); } if (job !== unitJob) return; if (rig) rig.group.visible = false; U = u; ({ rig, anim } = rigs[id]); rig.group.visible = true; paintNext = null; paintK = 9; anim.reset(); G.setUnit(u, rig, anim); useJet(); applyPaint(savedPaint(u)); gearUp(); lights(sceneName); if (mode === "hangar") { G.pl.p.set(0, 0.18, 0); anim.st.power = 0.6; rig.setGlow(0.75); flare(); } refreshUI(); }
/** 打法教学：碰到的时候才说，一种最多在两场里各说一次 */
let taughtNow = {}, teachT = 0; function teach(k) { if (!G.tac.on || G.mode !== "play" || taughtNow[k] || G.playT < 3) return; const m = store.get("taught", {}); if ((m[k] || 0) >= 2) return; if (hud.teach(k)) { taughtNow[k] = 1; m[k] = (m[k] || 0) + 1; store.set("taught", m); } }
function teaching(dt) { if (!G.tac.on || (teachT -= dt) > 0) return; teachT = 0.5; if (G.tac.win) return teach("win"); if (G.foes.some((f) => f.on && f.cmd)) teach("cmd"); const f = G.target; if (f && f.on && f.shM && f.wk) { teach("wk"); if (G.pl.tide >= 45 && G.has("skill") && G.tac.stat.swaps > 1) teach("up"); } }
/** 三台一起出击：模型、涂装、装备外观、飞行形态在标题卡后面全部备好，打的时候换人只是切显示，不下载也不编译 */
async function needTeam() {
  await Promise.all(UNITS.map(async (u) => { if (!rigs[u.id]) { const m = (models[u.model] ||= await loadModel(u.model, "assets/lan/")); rigs[u.id] ||= mkRig(m); } await needJet(u.jet); })); const a = U.id; for (const u of [...UNITS.filter((q) => q.id !== a), unit(a)]) wear(u.id);
}
function wear(id) { const u = unit(id), q = rigs[id]; if (!q) return false; if (rig) rig.group.visible = false; U = u; ({ rig, anim } = q); rig.group.visible = true; anim.reset(); anim.st.power = 1; G.setUnit(u, rig, anim); const pt = savedPaint(u); G.J.use(u.id, models[u.jet] || null, pt, tier.physical, u.jetK); paint = pt; if (q.look !== pt.id + G.gearN) { q.look = pt.id + G.gearN; rig.setPaint(pt); fx.bladeCol.value.copy(rig.glowColor); gearUp(); q.blade = fx.bladeCol.value.clone(); } else fx.bladeCol.value.copy(q.blade); fx.plumeCol.value.copy(rig.glowColor); lights(sceneName); rig.setGlow(1); return true; }
/** 机库亮相：翅膀展开，停一拍，收拢 */
let flT = 0; function flare() { clearTimeout(flT); G.S.spreadO = 1.1; flT = setTimeout(() => { if (mode === "hangar") G.S.spreadO = 0.5; }, 2200); }
const hallWorld = createWorld([]); hallWorld.floor = () => 0.18; let cityWorld = null, cityP, cityReady = false; const warmed = new Set();
function makeEnv() { // 环境反射：直接拍一张机库 / 天空
  const pg = new THREE.PMREMGenerator(renderer); const s = new THREE.Scene(); renderer.autoClear = true; s.add(H.group); H.group.position.y = -9; W.uCam.value.set(0, 0, 0); W.uFog.value.z = 0; H.uDoor.value = 0; envs.hangar = pg.fromScene(s, 0, 0.1, 200).texture; H.uDoor.value = 1; H.parts.doorL.visible = H.parts.doorR.visible = false; s.add(sky); envs.door = pg.fromScene(s, 0, 0.1, 200).texture; H.parts.doorL.visible = H.parts.doorR.visible = true; H.uDoor.value = 0; H.group.position.y = 0; hangarG.add(H.group);
  envs.city = envs.hangar; scene.add(sky); renderer.autoClear = false; pg.dispose();
}
/** 机体上的反光：换星球时重新拍一张那里的天空 */
let envRT = null; function planetEnv() { const pg = new THREE.PMREMGenerator(renderer), s2 = new THREE.Scene(), vis = sky.visible, c = sky.material.uniforms, d0 = c.uDisc.value, z0 = W.uSkyV.value.z; planets.enter(); renderer.autoClear = true; sky.visible = true; s2.add(sky); c.uDisc.value = 0.25; W.uSkyV.value.z = 1; const rt = pg.fromScene(s2, 0, 0.1, 200); envs.city = rt.texture; if (envRT) envRT.dispose(); envRT = rt; c.uDisc.value = d0; W.uSkyV.value.z = z0; sky.visible = vis; scene.add(sky); renderer.autoClear = false; pg.dispose(); if (sceneName !== "city") planets.space(); }
/* 显卡画面被系统收走：先停住（不会看不见还挨打），还回来就把当场拍的天空、影子、反光重做一遍，从那一刻接着打 */
let noPic = false; window.__glBack = {
  hold() { noPic = true; document.body.classList.add("nopic"); },
  redo() { if (planets && envs.hangar) { const d = H.uDoor.value; envRT = null; planets.again(); makeEnv(); H.uDoor.value = d; if (planetNow) planetEnv(); if (sceneName === "city") planets.enter(); W.uFog.value.z = sceneName === "city" ? 1 : 0; scene.environment = envs[sceneName]; if (cockpit) cockpit.relight(envs.city); renderer.shadowMap.needsUpdate = true; } if (quality) quality.reset(); noPic = false; dirty = true; document.body.classList.remove("nopic"); },
};
let dirty = false; function resize() { dirty = true; const w = innerWidth, h = innerHeight; P.setSize(w, h, prScale); mirror.setSize(P.w, P.h); camera.aspect = w / h; camera.updateProjectionMatrix(); document.body.classList.toggle("port", w < h); if (cockpit) { cockpit.camera.aspect = w / h; cockpit.camera.fov = w < h ? 82 : 62; cockpit.camera.updateProjectionMatrix(); } }
addEventListener("resize", () => { if (rig) resize(); });

// ———————————————— 场景切换 ————————————————
function lights(name, k = 0) {
  if (name === "hangar") { sun.position.set(9, 34, 26); sun.target.position.set(0, 7, 0); sun.color.setRGB(0.92, 0.97, 1.0); sun.intensity = 2.6; rimL.position.set(-22, 16, -18); rimL.target.position.set(0, 9, 0); rimL.color.setRGB(0.50, 0.74, 1.0); rimL.intensity = 3.0; rig.shared.uRimCol.value.setRGB(0.55, 0.85, 1.3); fin.uExp.value = 0.92; fin.uCool.value = 0.8; }
  else { sun.color.setRGB(1.0, 0.60, 0.33); rimL.position.set(-0.5, 0.6, -0.8).multiplyScalar(60); rimL.color.setRGB(0.42, 0.60, 1.0); rimL.intensity = 1.3; rig.shared.uRimCol.value.setRGB(1.5, 0.82, 0.48); }
}
function useScene(n) { sceneName = n; if (n === "city") L.SUN.copy(planets.live.sunDir); hangarG.visible = n === "hangar"; cityG.visible = n === "city"; sky.visible = n === "city"; W.uSun.value.copy(L.SUN); W.uFog.value.z = n === "city" ? 1 : 0; scene.environment = envs[n]; G.world = n === "city" ? cityWorld : hallWorld; if (n === "city") planets.enter(); else planets.space(); fx.land = n === "city" ? planets.land : null; fx.onWater = n === "city"; fx.water = n === "city" && !fx.land ? L.WATER_Y : 0.05; lights(n); renderer.shadowMap.needsUpdate = true; W.uSunCol.value.setRGB(7.2, 3.35, 1.25); if (wx) { wx.on(n === "city"); if (n !== "city") { wx.off(); wx.lamp("off"); } } }

// ———————————————— 机库 ————————————————
const orbit = { yaw: 0.52, pitch: 0.06, dist: 34, tx: 0, ty: 9.6, tz: 0, ox: 0, gy: 0.52, gp: 0.06, gd: 34, g: [0, 9.6, 0], drag: null, spin: 0, ang: 0, off: -0.13 };
const VIEWS = { test: [0.5, 0.0, 45, [0, 9.4, 2]], all: [0.46, -0.11, 43.8, [0, 9.2, 0]], head: [0.40, -0.10, 12.7, [0, 16.0, 0]], arm: [-0.95, 0.02, 19.1, [-2.2, 10.6, 2]], wing: [2.55, 0.16, 33.0, [0, 11.5, 0]], leg: [0.75, -0.02, 21.6, [0, 4.6, 0]], /* 机库里点哪个部位，镜头就看哪里 */ gun: [-0.62, 0.02, 25, [-1.6, 9.6, 3]], blade: [0.95, 0.04, 26, [1.6, 9.4, 0]], pod: [2.62, 0.26, 25, [0, 13.2, 0]], core: [0.12, -0.02, 17, [0, 12.6, 0]], armor: [0.52, 0.02, 23, [0, 11, 0]], drive: [2.95, 0.02, 27, [0, 11, 0]] };
function setView(k) { viewK = k; const v = VIEWS[k]; orbit.gy = v[0]; orbit.gp = v[1]; orbit.gd = v[2]; orbit.g = k === "test" && camera.aspect > 1.2 ? [1.9, 9.4, 1.0] : v[3]; /* 横屏右边有资料栏，机体往左让 */ orbit.spin = 0; document.querySelectorAll("#views button").forEach((b) => b.classList.toggle("on", b.dataset.v === k)); }
function enterHangar(first) {
  mode = "hangar"; G.mode = "hangar"; G.clear(); G.R = 470; const lead = store.get("unit", "lan"); if (U.id !== lead && rigs[lead]) wear(lead); /* 打的时候换过人：回来还是自己选的那台 */ G.regear(); useScene("hangar"); cine = null; setCockpit(false); document.body.classList.remove("fp"); G.cam.fp = false; hud.view(false); hud.show(false); hud.sayClear(); bars(0); document.body.dataset.mode = "hangar"; input.enabled = false; input.release(); if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
  Object.assign(G.pl, { body: 0, dead: 0, hp: G.U.hp, grounded: true, aimT: 0, hurtT: 0, boost: false, dash: 0 }); G.pl.p.set(0, 0.18, 0); G.pl.v.set(0, 0, 0); anim.reset(); anim.st.power = 0.6; anim.stop(); H.uDoor.value = 0; H.uLamp.value = 1; doorK = armK = 0; parts(); fx.bladeOn = false; fx.bladeClear(); rig.setGlow(0.75); rig.shared.uScan.value = 999; Object.assign(fin.uSpeed, { value: 0 }); fin.uHurt.value = 0; fin.uMono.value = 0; G.cineSpeed = 0; G.S.power = 0; if (!first) { orbit.yaw = 1.4; orbit.dist = 46; } setView("all"); $("#more").hidden = true; $("#bMore").classList.remove("on"); document.body.classList.remove("moon"); hSel = null; CP = survey(); if (first) { /* 从太空回来：没打过的停在那一关；打过了就指向战役线上的下一关 */ const L = LEVELS.find((q) => q.code === qs.get("lv")), k = qs.get("sortie") || qs.get("at") || (L && "g" + L.id); if (nodeOf(k) && CP.st[k].open && !CP.st[k].done) hSel = k; const u = new URLSearchParams(location.search); for (const x of ["lv", "at", "sortie", "back", "bay"]) u.delete(x); try { history.replaceState(history.state, "", location.pathname + (u.size ? "?" + u : "").replace(/=(?=&|$)/g, "")); } catch {} } audio.music("hangar"); refreshUI(); comm(first ? 0 : 1); fade(1, first ? 1.2 : 0.7);
}
let doorK = 0, armK = 0; function parts() { const d = sm(doorK) * 15.4, a = sm(armK) * 9; H.parts.doorL.position.x = d; H.parts.doorR.position.x = -d; H.parts.armL.position.x = a; H.parts.armR.position.x = -a; H.uDoor.value = sm(doorK * 1.2); if (sceneName === "hangar") sky.visible = doorK > 0; }
const offG = () => { const c = document.body.classList; return c.contains("bayd") ? 0.2 : c.contains("moon") ? 0.12 : c.contains("ov") ? (demo.on ? -0.05 : 0.02) : -0.13; }; // 机体在画面里的左右位置：主页靠右，给左下的标题让地方
function hangarCam(dt) {
  if (!orbit.drag) { orbit.idle = (orbit.idle || 0) + dt; } if (orbit.idle > 6 && orbit.gd > 32) orbit.gy += dt * 0.045; const k = ex(dt, 3.6); orbit.yaw += (orbit.gy - orbit.yaw) * k; orbit.pitch += (orbit.gp - orbit.pitch) * k; orbit.dist += (orbit.gd - orbit.dist) * k; orbit.tx += (orbit.g[0] - orbit.tx) * k; orbit.ty += (orbit.g[1] - orbit.ty) * k; orbit.tz += (orbit.g[2] - orbit.tz) * k;
  const port = camera.aspect < 1; let d = orbit.dist * (port ? 1.25 : 1), cp = Math.cos(orbit.pitch); camera.fov = port ? 42 : 32; const x = Math.sin(orbit.yaw) * cp * d, z = Math.cos(orbit.yaw) * cp * d; const s = Math.min(1, 23 / Math.max(1, Math.abs(x)), (z > 0 ? 44 : 30) / Math.max(1, Math.abs(z))); camera.position.set(orbit.tx + x * s, clamp(orbit.ty + Math.sin(orbit.pitch) * d + 1, 1.2, 29), orbit.tz + z * s); camera.up.set(0, 1, 0); camera.lookAt(orbit.tx, orbit.ty, orbit.tz);
  if (port) camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.10, innerWidth, innerHeight); else camera.setViewOffset(innerWidth, innerHeight, innerWidth * (orbit.off += (offG() - orbit.off) * k), 0, innerWidth, innerHeight); camera.updateProjectionMatrix();
}
addEventListener("pointerdown", (e) => { audio.unlock(); if (mode === "hangar" && e.target === canvas) { orbit.drag = [e.clientX, e.clientY]; orbit.idle = 0; } });
addEventListener("pointermove", (e) => { if (!orbit.drag) return; const dx = e.clientX - orbit.drag[0], dy = e.clientY - orbit.drag[1]; if (Math.abs(dx) + Math.abs(dy) > 1) handy = true; orbit.drag = [e.clientX, e.clientY]; orbit.gy -= dx * 0.006; orbit.gp = clamp(orbit.gp + dy * 0.004, -0.22, 0.62); });
addEventListener("pointerup", () => (orbit.drag = null)); addEventListener("pointercancel", () => (orbit.drag = null));
canvas.addEventListener("wheel", (e) => { if (mode === "hangar") { orbit.gd = clamp(orbit.gd * (1 + e.deltaY * 0.0009), 11, 50); orbit.idle = 0; handy = true; } }, { passive: true });
// ———— 存档 ————
const DIFF = deep([["巡航", 0.62, 1, 1.15, 0.7], ["标准", 1.2, 1.45, 1.7, 1.15], ["深渊", 1.5, 1.65, 1.95, 1.45]]); // 名称、受伤、敌人数量、出手频率、炮火
/** 三档难度；深渊档另加两条每日词缀 */
let stale = 0, staleN = 0; const staleTick = (dt) => { /* 一段任务拖太久：蚀越聚越多，下手越来越重（巡航没有；首领战不算） */ if (mode !== "play" || !run.ch || !diff || G.boss || G.rival) return; if (staleN !== run.stage + 1) { staleN = run.stage + 1; if (stale > 240) applyEasy(); stale = 0; } const o = stale; stale += dt; if (o < 240 && stale >= 240) { G.say("xi", "拖得太久了，附近的蚀都在往你那边聚。……快把目标办完！"); G.warn("蚀正在集结"); easy0 = G.easy; } if (stale > 240) G.easy = easy0 * Math.min(2.4, 1 + (stale - 240) / 60); }; let easy0 = 1; const applyEasy = () => { G.easy = easy0; };
const applyDiff = () => { const d = DIFF[diff], c = run.ch, M = G.mods; M.clear(); if (diff === 2 && c) for (const m of modsOf(c.id)) M.add(m.id); G.easy = d[1] * (M.has("glass") ? 1.35 : 1); G.mass = d[2] * (M.has("horde") ? 1.25 : 1); G.aggr = d[3]; G.gunK = d[4]; G.healK = [1, 0.4, 0.35][diff]; G.lvD = diff; G.misK = [0, 1, 1.5][diff]; G.bossK = [1, 1.6, 1.8][diff]; /* 首领、同级机体的重击 */ G.heavyK = c && diff ? [1.3, 1.5, 1.65, 1.8, 1.95, 2, 2.05][c.w - 1] : diff ? 1.4 : 1; stale = 0; staleN = 0; G.dealK = M.has("glass") ? 1.45 : 1; G.pace = (0.5 + 0.5 * U.speed) * [0.92, 1, 1.08][diff]; if (c) G.easy *= 1 + (c.w - 1) * 0.06; if (c) G.hard = (1.12 + (c.id - 1) * 0.03) * [0.95, 1.3, 1.6][diff] * (M.has("iron") ? 1.35 : 1); }; let diff = store.get("diff", 1); if (!DIFF[diff]) diff = 1;
/** 存档：camp2 = { open: 已开放到第几关, done: { 关卡号: { 难度: { rank, score } } } }。老存档（七章版）打到哪颗星球就开放到哪颗，从头玩新故事 */
const camp = readCamp; /* 战役线的进度在 campaign.js，这里只管地面关的记录 */
const chRec = (id, t) => { const r = camp().done[id]; return r ? (t === undefined ? r[2] || r[1] || r[0] : r[t]) || null : null; }, chDone = (id) => !!camp().done[id], progress = () => { const S = camp(); return Math.min(35, Math.max(S.open || 1, ...Object.keys(S.done).map((k) => +k + 1), 1)); }, chOpen = (id) => id <= progress(), nextCh = () => { const n = survey().next; return n.kind === "g" ? LEVELS[n.id - 1] : LEVELS[progress() - 1]; }, allDone = () => chDone(35), deepOpen = (w) => { const r = camp().done[w * 5]; return !!(r && (r[1] || r[2])); }, anyDeep = () => WORLDS.some((w) => deepOpen(w.w)), lit = (w) => chDone(w * 5);
const paintsOf = (u) => (u.paint ? [{ ...u.paint, sub: tr("原厂涂装"), cost: 0 }, ...PAINTS.slice(1)] : PAINTS), savedPaint = (u) => { const L = paintsOf(u), id = store.get(u.id === "lan" ? "paint" : "paint." + u.id, L[0].id); return L.find((p) => p.id === id && owned(p)) || L[0]; };
const owned = (p) => !p.cost || store.get("own", []).includes(p.id);
function applyPaint(p) { paint = p; rig.setPaint(p); fx && (fx.bladeCol.value.copy(rig.glowColor), fx.plumeCol.value.copy(rig.glowColor)); if (G && G.J) { G.J.body && G.J.body.setPaint(p); gearUp(); } G && G.S && store.set(U.id === "lan" ? "paint" : "paint." + U.id, p.id); }
let paintK = 9, paintNext = null;
function buildHangarUI() {
  const box = $("#paints");
  box.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const p = paintsOf(U).find((x) => x.id === b.dataset.p); if (!owned(p)) { if (AR.getStardust() < p.cost) { hud.toast(`星尘不够：「${p.name}」需要 ${p.cost}，出击可以赚星尘`); audio.play("empty", 0.6); return; } AR.spendStardust(p.cost); store.set("own", [...store.get("own", []), p.id]); audio.play("heal", 0.8); hud.toast(`已解锁涂装「${p.name}」`); } if (p !== paint && paintK > 1) { paintNext = p; paintK = 0; audio.play("servo", 0.5); } refreshUI(p); };
  $("#views").onclick = (e) => { const b = e.target.closest("button"); if (b) { setView(b.dataset.v); audio.play("ui", 0.6); } };
  $("#bGo").onclick = () => sortie(hubSel()); $("#wPrev").onclick = () => hubGo(-1); $("#wNext").onclick = () => hubGo(1); $("#comm").onclick = () => { audio.play("type", 0.4); comm(1); }; $("#track").onclick = (e) => { const b = e.target.closest("button"); if (!b || b.disabled) return; const n = nodeOf(b.dataset.k); audio.play("ui", 0.6); if (n === hubSel()) return sortie(n); hubSet(n.key); }; $("#bMore").onclick = () => more($("#more").hidden); $("#moX").onclick = () => more(false); $("#bFree").onclick = () => launch({ sea: true }); $("#bShop").onclick = openShop; $("#bSch").onclick = () => toSchool(); $("#bLgd").onclick = $("#pLgd").onclick = () => legend({ where: "g", sfx: sfxUi, tr }); $("#bLog").onclick = () => openLog({ tr, sfx: sfxUi }); $("#bSch2").onclick = () => { if (mode === "hangar" && !show.busy) { more(false); away("space/index.html?act=6&school"); } }; $("#bEnd").onclick = () => { if (!lit(1)) return hud.toast("打开第一道门之后开放无尽防线"); launch({ endless: true }); }; $("#bChap").onclick = () => pickChapter(); $("#bUnit").onclick = pickUnit; $("#bDiff").onclick = () => { diff = (diff + 1) % 3; if (diff === 2 && !anyDeep()) { diff = 0; hud.toast("用标准难度打开一道门，就能开放深渊"); } store.set("diff", diff); audio.play("ui", 0.7); refreshUI(); }; $("#bSkip").onclick = () => (skipOut ? skipOut() : cine && cine.skip && cine.skip());
  for (const b of $("#langs").children) b.setAttribute("aria-pressed", b.dataset.l === LANG); if (shell) try { parent.document.title = document.title; } catch {} if (shell) document.querySelectorAll("a.back").forEach((a) => (a.onclick = (e) => { e.preventDefault(); shell.home(); })); $("#langs").onclick = (e) => { const b = e.target.closest("button"); if (b && b.dataset.l !== LANG) setLang(b.dataset.l); }; $("#bMute").onclick = () => { audio.unlock(); audio.setMuted(!audio.muted); refreshUI(); }; $("#bPause").onclick = () => pause(true); $("#pGo").onclick = () => pause(false); $("#pQuit").onclick = () => { pause(false); if (run.sea && mode === "play") return result(true); G.loot.flush(); toHangar(); }; $("#pRe").onclick = () => { pause(false); if (run.school) return schoolEnd(true); again(run.stage); }; refreshUI();
}
/** 现在买得起几项改装：比上次看的时候多了，机库就亮红点 */
const upN = () => gear.upReady();
let uiUnit = null; const hex = (n) => "#" + n.toString(16).padStart(6, "0");
function refreshUI(sel = paint) {
  $("#dustN").textContent = AR.getStardust(); $("#shP").textContent = gear.totalPower(); $("#bShop").classList.toggle("nw", gear.SLOTS.some((s) => gear.better(s.id)) || gear._state().found > store.get("bagSeen", 0) || upN() > store.get("upSeen", 0)); const PL = paintsOf(U);
  if (uiUnit !== U.id) { uiUnit = U.id; $("#paints").innerHTML = PL.map((p) => `<button data-p="${p.id}" aria-label="${tr("涂装：" + p.name)}"><i style="--a:${hex(p.A)};--b:${hex(p.A2)};--c:${hex(p.C)};--g:${hex(p.G)}"></i><b>${p.name}</b><em></em></button>`).join(""); $("#uPilot").textContent = `${U.pilot.name} · ${U.name}`; $("#crewF").replaceChildren(makePortrait(U.pilot.id, { size: "100%", crop: "face" })); }
  document.querySelectorAll("#paints button").forEach((b) => { const p = PL.find((x) => x.id === b.dataset.p); b.classList.toggle("on", p.id === sel.id); b.classList.toggle("lk", !owned(p)); b.querySelector("em").textContent = owned(p) ? p.sub : `✦ ${p.cost}`; });
  $("#bMute").classList.toggle("off", audio.muted); CP = survey(); hubTitle(); $("#chSub").textContent = tr(`战役 ${CP.done} / ${CP.total}`); $("#best").textContent = tr(lit(1) ? (store.get("night", 0) ? `最高 ${store.get("night", 0)} 波` : "无尽模式") : "打开第一道门后开放"); $("#bEnd").classList.toggle("off", !lit(1)); $("#diff").textContent = DIFF[diff][0];
}
/** 主页左下：当前星球的五关。默认停在下一关，玩家可以点别的 */
let hSel = null, cI = 0, CP = survey(); const hubSel = () => (hSel && CP.st[hSel].open ? nodeOf(hSel) : CP.next), codeOf = (n) => (chapOf(n).route ? tr("航路") : n.code), nameOf = (c) => (c.kind === "g" ? WORLDS[c.w - 1].name : actOf(c.act).name);
function hubSet(key) { const o = hubSel(), n = nodeOf(key); hSel = key; if (n.ch !== o.ch) cI = 0; hubTitle(); comm(0); }
function hubGo(d) { const i = hubSel().ch + d; if (!CHAPS[i] || !CP.chOpen(i)) return; audio.play("ui", 0.6); const L = NODES.filter((n) => n.ch === i); hubSet((L.find((n) => !CP.st[n.key].done && CP.st[n.key].open) || L[0]).key); }
function hubTitle() {
  const n = hubSel(), c = chapOf(n), a = n.kind === "s" ? actOf(n.act) : null, l = a ? null : LEVELS[n.id - 1]; $("#wN").textContent = `${c.label} · ${nameOf(c)}`; $("#wPrev").disabled = !c.i; $("#wNext").disabled = !CHAPS[c.i + 1] || !CP.chOpen(c.i + 1); $("#lvT").textContent = n.title; $("#lvP").textContent = a ? [a.type, a.sub].join("　") : [l.type, l.place].join("　"); $("#goSub").textContent = `${codeOf(n)}　${n.title}`;
  $("#track").innerHTML = html(NODES.filter((x) => x.ch === n.ch).map((x) => { const q = CP.st[x.key], r = q.rank[2] || q.rank[1] || q.rank[0]; return `<li><button data-k="${x.key}" class="${q.done ? "ok" : ""}${x.boss ? " bs" : ""}${x === n ? " on" : ""}"${q.open ? "" : " disabled"}><i>${r || x.k + 1}</i><span>${q.open ? x.title : "未开放"}</span></button></li>`; }).join(""));
}
function comm(d = 0) { const c = chapOf(hubSel()), L = (c.kind === "s" ? actOf(c.act).say : HUBSAY[CP.chDone(c.i) && allDone() ? 7 : c.w - 1]).filter((x) => x[0] !== U.pilot.id); cI = (cI + d) % L.length; const [w, t] = L[cI], el = $("#comm"), C = CAST[w]; el.querySelector("i").replaceChildren(makePortrait(w, { size: "100%", crop: "face" })); el.querySelector("b").textContent = C.name; el.style.setProperty("--w", C.ac); el.querySelector("em").textContent = t; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); }
function more(on) { $("#more").hidden = !on; $("#bMore").classList.toggle("on", on); document.body.classList.toggle("moon", on); audio.play("ui", 0.6); if (!on) setView("all"); }
let hunt = null; /* 机库里点了「去打这一关」：关掉机库，星图直接翻到那一关 */
async function openShop(path) { if (mode !== "hangar" || show.busy || shop.busy) return; audio.unlock(); overlay(true); if (paintNext) { applyPaint(paintNext); paintNext = null; paintK = 9; rig.shared.uScan.value = 999; } setView("all"); await shop.open({ path: Array.isArray(path) ? path : [] }); document.body.classList.remove("bayd"); store.set("bagSeen", gear._state().found); store.set("upSeen", upN()); overlay(false); refreshUI(); if (hunt) { const n = nodeOf(hunt); hunt = null; if (n) pickChapter(n); } }
// ———— 选机体 / 选章节 / 简报 ————
const unitCard = (u) => ({ ...u, en: u.latin, locked: false, lockHint: "" });
const overlay = (b) => { document.body.classList.toggle("ov", b); orbit.idle = 0; };
async function pickUnit() {
  if (mode !== "hangar" || show.busy) return false; audio.unlock(); overlay(true); setView("all"); const was = U.id; const r = await show.select({ units: UNITS.map(unitCard), current: U.id, onPreview: (id) => { audio.play("servo", 0.6); demoFire(false); setUnit(id).then(() => { if (!show.busy) return; setView("test"); demoFire(true); rig.shared.uScan.value = -0.5; scanK = 0; }).catch(() => hud.toast("网络不太顺，机体没有载入成功")); } }); demoFire(false); setView("all"); overlay(false);
  if (r) { await setUnit(r.id); store.set("unit", r.id); return true; } if (U.id !== was) await setUnit(was); return false;
}
let scanK = 9;
/** 选机体时原地试射：机体侧过身，对着一块全息靶打。子弹都落在靶上，不会飞出机库。每台打三轮，看得出谁快谁重 */
const demo = { on: false, t: 0, n: 0, k: 0 }, dd = new V(-0.86, 0, 0.51).normalize(), ds = new V(0.51, 0, 0.86).normalize(), dA = new V(), dB = new V(), tgt = () => (camera.aspect < 1 ? 11 : camera.aspect < 2 ? 14.5 : 16.5);
hallWorld.ray = (p, d, L) => { const k = d.dot(dd), t = demo.on && k > 0.2 ? (tgt() - p.dot(dd)) / k : 1e9; return t >= 0 && t < L ? t : 1e9; };
function demoFire(on) { demo.on = on; demo.t = demo.n = demo.k = 0; if (G) { G.pl.show = null; G.pl.aimT = 0; } }
function demoTick(dt) {
  const p = G.pl; if (!p.show && p.aimT <= 0 && p.body) p.body = Math.abs(p.body) < 0.004 ? 0 : p.body - Math.atan2(Math.sin(p.body), Math.cos(p.body)) * ex(dt, 4); if (!demo.on) return;
  demo.t += dt; const T = 1.0, F = U.id === "sui" ? 2.1 : 1.9, on = demo.n < 3 && demo.t > T && demo.t < T + F, k = clamp(Math.min((demo.t - 0.45) / 0.4, (T + F + 0.7 - demo.t) / 0.5), 0, 1); demo.k = demo.n < 3 ? clamp(Math.min((demo.t - 0.2) / 0.3, (T + F + 0.5 - demo.t) / 0.3), 0, 1) : 0; if (on) p.show = dd; else if (p.show) { p.show = null; p.aimT = 0; }
  if (demo.t > T + F + 3.6) { demo.t = 0.4; demo.n++; } if (k <= 0 || demo.n > 2) return; const D = tgt();
  for (const [r, n, w, q] of [[6.6 * k, 6, 0.14, 0.9], [4 * k, 6, 0.09, 0.5], [1.2 * k, 6, 0.1, 1]]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + time * (r > 5 ? 0.25 : -0.4), b = a + 6.283 / n; dA.copy(dd).multiplyScalar(D).addScaledVector(ds, Math.cos(a) * r); dA.y = 11 + Math.sin(a) * r; dB.copy(dd).multiplyScalar(D).addScaledVector(ds, Math.cos(b) * r); dB.y = 11 + Math.sin(b) * r; fx.line(dA, dB, w, w, 0.3 * q * k, 1.3 * q * k, 1.8 * q * k); }
}
/** 星图：选星球 → 选关卡 → 简报 */
let smap = null;
async function pickChapter(focus) { if (mode !== "hangar" || show.busy) return; audio.unlock(); overlay(true); smap ||= createStarmap({ sfx: (n) => audio.play(n, 0.6), t: tr }); const n = await smap.open(survey(), { focus }); overlay(false); if (!n) return; hubSet(n.key); sortie(n); }
/** 出击：先看简报，再走。地面关当场空降；太空关飞出去（换到太空战场那一页） */
async function sortie(n) {
  if (mode !== "hangar" || show.busy) return; const c = n.kind === "g" ? LEVELS[n.id - 1] : null, a = c ? null : actOf(n.act), ch = chapOf(n); audio.unlock(); if (c) needModels(c.foes).catch(() => {}); overlay(true);
  if (!store.get("met", 0)) { store.set("met", 1); await show.logo({ dur: 3.2 }); }
  if (c && !store.get("school", 0) && progress() === 1) { overlay(false); return toSchool(n); }
  const P = survey(), q = P.st[n.key], deepOK = chDeep(P, n), tier = { tiers: DIFF.map((d, i) => ({ name: d[0], rank: q.rank[i], locked: i === 2 && !deepOK })), onTier: (i) => { diff = i; store.set("diff", diff); audio.play("ui", 0.7); refreshUI(); } }; if (diff === 2 && !deepOK) diff = 1; let r;
  if (c) { const ul = UNLOCKS.find((u) => u.k === c.unlock), W = WORLDS[c.w - 1]; r = await show.brief({ ...tier, tier: diff, no: `${W.name}　${c.code}`, title: c.title, en: c.en, place: c.place, time: c.time, note: noteOf(c.id), kit: KITS[kitOf(c.w)], text: c.text, goals: c.goals, threat: c.threat, unit: U, pilot: U.pilot, unlock: ul && c.id >= progress() ? ul : null, hold: 1, type: c.type, haz: W.haz, tip: (Object.values(HAZ).find((h) => h[0] === W.haz) || [])[1], planet: c.planet, mods: modsOf(c.id), intel: c.id > 1 ? intel(c) : [], units: UNITS, plans: UNLOCKS.some((u) => u.k === "skill" && u.ch <= Math.max(c.id, progress())) ? { def: PLANS, now: loadPlan(), set: savePlan } : null }); }
  else r = await show.brief({ ...tier, tier: diff, no: `${a.name}　${codeOf(n)}`, title: n.title, en: a.en, place: a.sub, text: [a.lead, a.levels.length > 1 ? "从长明号弹射。这一章会一段接一段往下打，中途退出，下次从那一段接着来。" : "从长明号弹射。"], goals: ch.route ? a.goals : a.goals.slice(n.k), threat: a.thr, unit: U, pilot: U.pilot, type: a.type, haz: "真空", tip: "没有地面。上下左右都能飞，也都会来敌人", hold: 1, art: `story${a.art}_s` });
  if (r === "go" && a) { store.set("diff", diff); return leave(n); } overlay(false); if (r === "map") return pickChapter(n); if (r !== "go") return; store.set("diff", diff); launch({ ch: c });
}
/** 去太空：门一关，换页；回来的时候带着 ?back */
const leave = (n) => away(spaceURL(n)); function away(url) { mode = "wait"; audio.play("launch", 0.9); audio.music(null); cut(url + (TEST ? "&test" : ""), { tr }); }

// ———————————————— 镜头脚本 ————————————————
const bars = (k) => { bars.g = k; }; bars.v = 0; bars.g = 0; let fadeG = 1, fadeS = 1; const fade = (to, d = 0.5, from) => { if (from !== undefined) fin.uFade.value = from; fadeG = to; fadeS = 1 / Math.max(0.01, d); };
const whiteout = (a, d) => { fin.uFlash.value.set(1, 0.97, 0.92, a); wo = d; }; let wo = 1;
/** shots: [{d, at(t01,t,dt), in()}] */
function play(shots, onEnd, skip) { let i = 0, t = 0; const c = { next() { i++; t = 0; if (i >= shots.length) { if (cine === c) cine = null; onEnd && onEnd(); } else shots[i].in && shots[i].in(); }, tick(dt) { const s = shots[i]; t += dt; s.at && s.at(Math.min(1, t / s.d), t, dt); if (s.end ? s.end() || t > s.d * 3 : t >= s.d) c.next(); }, skip: skip ? () => { cine = null; skip(); } : null }; cine = c; NEAR.value = 0; camera.clearViewOffset(); $("#bSkip").classList.toggle("on", !!skip); shots[0].in && shots[0].in(); return c; }
const cam = (p, l, fov, roll = 0) => { camera.up.set(0, 1, 0); camera.position.set(...p); camera.lookAt(...l); if (roll) camera.rotateZ(roll); camera.fov = camera.aspect < 1 ? Math.min(95, fov * 1.5) : fov; G.applyShake(0.016, camera); camera.updateProjectionMatrix(); };
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const line = (id, s) => { const e = $("#boot"); if (s === null) { e.classList.remove("on"); e.innerHTML = ""; return; } e.classList.add("on"); const d = document.createElement("div"); d.innerHTML = html(">" + s + "<").slice(1, -1); e.append(d); while (e.children.length > 7) e.firstChild.remove(); };

/** 出击：不再走机库那一段，标题卡直接盖上来，卡后面备战区，备好才掀开，接着从天上砸下来 */
function launch(o) { if (mode !== "hangar") return; audio.unlock(); if (paintNext) { applyPaint(paintNext); paintNext = null; } input.enabled = false; audio.play("launch", 0.8); setCockpit(false); drop(o); }
let plumeK = 0, cockpit = null, cockK = 1;
const wait = (b, pid) => { const e = $("#wait"); if (b && pid) e.style.backgroundImage = `linear-gradient(rgba(6, 16, 26, .3), rgba(6, 16, 26, .62)), url("assets/planet/${pid}.webp")`; e.classList.toggle("on", !!b); }, ENDLESS = ["yi", "ding", "chui", "jelly", "crab", "urchin", "ray", "limu", "boss", "wing", "rival", "blade", "shield", "gunner"], SEA = ["yi", "ding", "chui", "jelly", "crab", "urchin", "ray", "limu", "pylon", "wing", "blade", "rival", "rival.sui", "rival.ting"];
async function needCity(types = [], planet = "sea", seed = 0, stay) { try { wait(true, planet); if (!cityReady) await cityP.catch(() => {}); await usePlanet(planet, seed); cityReady = true; await needModels(types); if (!stay) wait(false); return true; } catch (e) { console.error(e); wait(false); hud.toast("网络不太顺，战区没有载入成功，请重试"); return false; } }
const cineIn = () => { G.J.off(); hud.clear(); mode = "cine"; document.body.dataset.mode = "cine"; G.mode = "cine"; hud.show(false); bars(1); input.release(); input.enabled = false; G.cam.fp = false; hud.view(false); setCockpit(false); G.pl.boost = false; };
const cineOut = () => { bars(0); $("#bSkip").classList.remove("on"); G.cineSpeed = 0; plumeK = 0; G.S.dive = 0; mode = "play"; document.body.dataset.mode = "play"; G.mode = "play"; hud.show(true); input.enabled = true; input.release(); };
const near = (T, d) => { const p = G.pl.p, l = Math.hypot(T.x - p.x, T.z - p.z) || 1; return [(T.x - p.x) / l, (T.z - p.z) / l, l, d]; };

/** 无尽防线：每次换一颗去过的星球 */
function pickPlanet() { const L = WORLDS.filter((w) => lit(w.w)).map((w) => w.id), q = L.filter((p) => p !== lastPlanet); return (lastPlanet = (q.length ? q : L.length ? L : ["sea"])[Math.floor(Math.random() * (q.length || L.length || 1))]); } let lastPlanet = "";
/** 入学：试机场。没有入场演出，直接站在水面上开始；学完（或跳过）回到长明号，再正式出击 */
markDock($("#dock")); const coach = createCoach({ dock: $("#dock"), tr, sfx: (n) => audio.play(n === "good" ? "relay" : n, 0.7), onSkip: () => schoolEnd(true) }), sfxUi = (n) => audio.play(n, 0.6);
const toSchool = (next) => { if (mode !== "hangar" || show.busy) return; more(false); launch({ school: 1, next: next || null }); };
async function schoolEnd(skip) { if (!run.school || run.over) return; run.over = 1; const nx = run.next; store.set("school", skip ? 1 : 2); coach.end(); G.school = false; if (paused) pause(false); input.enabled = false; if (!skip) { G.sfx("clear", null, 0.9); hud.big("入学完成", "剩下的，打着打着就会了"); await new Promise((ok) => setTimeout(ok, 1900)); } endPlay("result"); hud.sayClear(); await toHangar(); if (nx && mode === "hangar") sortie(nx); }
/** 战区第一次用到的东西（地形、敌人、特效）先一件一件备好。都用过的就立刻开始，重来不用等 */
let hush = null; async function getSet(types, me) {
  const cold = types.filter((t) => !warmed.has(t)), pk = "p:" + planets.live.key; if (!cold.length && warmed.has("gl") && warmed.has(pk)) return; if (cold.length) G.warm(types); const w = warmed.has("gl") ? null : armSample(); if (w) scene.add(w);
  await prime(renderer, scene, camera, { samples: tier.msaa, skip: [hangarG], stop: () => run !== me }); if (w) { scene.remove(w); w.traverse((q) => q.geometry && q.geometry.dispose()); } if (cold.length) G.clear(); if (run !== me) return; cold.forEach((t) => warmed.add(t)); warmed.add("gl"); warmed.add(pk);
}
/** 空降：头朝下俯冲 → 翻身收势 → 双脚踩水滑行 → 起身举枪。o = {ch, stage} | {sea} | {endless} */
async function drop(o) {
  mode = "wait"; const me = (run = { stage: 0, tries: 0, ...o }), c = me.ch, first = !!c && !me.stage; line(0, null); $("#bSkip").classList.remove("on"); document.body.dataset.mode = "wait"; hud.sayClear(); let open; const until = new Promise((ok) => (open = ok)), back = (stay) => { wait(false); if (hush === me) hush = null; if (!stay) open(); }, shown = async () => { await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 0)))); open(); }; /* 新画面真的画出来了，标题卡才掀开 */
  if (me.ev === undefined) me.ev = c ? pickEvent(c, me.want) : null; const types = me.school ? ["jelly", "blade"] : c ? [...c.foes, ...(me.ev ? me.ev.need : [])] : me.endless ? ENDLESS : SEA, card = me.school ? show.card({ no: "澄海", title: "入学", en: "FIRST FLIGHT", sub: "试机场 · 九十秒", img: "sea", dur: 2.2, until }) : first && !me.tries ? show.card({ no: `${WORLDS[c.w - 1].name}　${c.code}`, title: c.title, en: c.en, sub: `${c.type} · ${c.place} · ${c.time}`, img: c.planet, dur: 3.0, until }) : null;
  const pid = (me.planet ||= c ? c.planet : me.sea || me.school ? "sea" : pickPlanet()), ok = await needCity(types, pid, (me.seed ??= me.endless ? 1 + Math.floor(Math.random() * 60) : c ? c.seed : me.school ? LEVELS[0].seed : 0), true) && (!teamOf(me) || (await needTeam().then(() => true, (e) => (console.error(e), hud.toast("网络不太顺，机体没有载入成功"), false)))); if (run !== me) return back(); if (!ok) { back(); toHangar(); return; } if (!card) P.keep(0.45); hush = me; /* 从这里到备好为止不画新的一帧：屏幕上留着标题卡，或者上一个画面 */
  setCockpit(false); G.clear(); useScene("city"); wx.set(pid); wx.lamp((c ? lit(c.w) && !c.boss : me.sea ? lit(1) : true) ? "spin" : "off"); anim.reset(); anim.st.power = 1; Object.assign(G.S, { power: 1, boostO: 0, spreadO: 0, crouch: 0, dive: 1 }); plumeK = 0; rig.setGlow(1); H.uLamp.value = 1; armK = doorK = 0; parts(); audio.duck(1); audio.music(c ? c.music : "battle");
  if (me.school) { const p = G.pl; Object.assign(p, { grounded: true, body: 0, dead: 0, hp: G.U.hp, aimT: 0, show: null, tide: 0 }); p.p.set(0, 0, -62); G.world.push(p.p, 7, 2); p.p.y = G.world.floor(p.p.x, p.p.z, 0, 0.5); p.v.set(0, 0, 0); G.S.dive = 0; G.cam.yaw = 0; G.cam.pitch = -0.05; G.cam.tp = null; G.cam.d2 = undefined; G.sunVis = 1; await getSet(types, me); back(run === me); if (run !== me) return; fin.uFlash.value.set(1, 0.95, 0.86, 1); wo = 0; await shown(); if (card) await card; if (run !== me) return; wo = 1.6; hud.tutReset(); begin(me); return; }
  const [sx, sz, yaw] = c ? c.start : [0, -62, 0], O = new V(sx, 0, sz), p = G.pl; G.world.push(O, 7, 2); Object.assign(p, { grounded: false, body: yaw, dead: 0, hp: G.U.hp, aimT: 0, show: null }); p.v.set(0, -60, 0);
  const E = entrance({ G, rig, anim, fx, cam, fin, tier, O, yaw, types, models, land: fx.land, short: !!(me.stage || me.tries), plume: (k) => { plumeK = k; }, big: () => hud.big(`${U.name} · ${U.code}`, me.sea ? "自由漫游" : me.endless ? "无尽防线" : c.goals[Math.min(me.stage, c.goals.length - 1)]) });
  E.start(); G.cam.yaw = yaw; G.cam.pitch = -0.05; G.cam.tp = null; G.cam.d2 = undefined; G.sunVis = 1;
  await getSet(types, me); back(run === me); if (run !== me) return; fin.uFlash.value.set(1, 0.95, 0.86, 1); wo = 0; await shown();
  if (card) await card; if (run !== me) return; wo = 2.2; mode = "cine"; document.body.dataset.mode = "cine"; if (!me.tries) hud.tutReset(); bars(1); const done = () => { E.stop(); G.S.dive = 0; begin(me); }; play(E.shots, done, done);
}
function begin(o) {
  bars(0); $("#bSkip").classList.remove("on"); G.cineSpeed = 0; plumeK = 0; mode = "play"; document.body.dataset.mode = "play"; hud.show(true); hud.lock(G.lockOn); input.enabled = true; input.release(); G.cam.dist = 30; G.S.spreadO = 0; const c = o.ch;
  G.chap = c ? c.id : 36; G.hard = 1; G.needAssets = 0; applyDiff(); $("#pRe").textContent = tr(o.school ? "跳过入学" : "从本阶段重来"); G.unlock = new Set(o.school ? [] : c ? UNLOCKS.filter((u) => u.ch <= Math.max(c.id, progress())).map((u) => u.k) : UNLOCKS.map((u) => u.k));
  G.R = o.sea ? 2150 : OUT; G.soft = ["sea", "dunes"].includes(planets.live.id); G.outs = planets.live.outs || []; G.town = planets.live.town || null; for (const q of G.outs) q.used = 0; caches.begin(o.school || o.sea ? null : G.outs, c ? "c" + c.id : "e", !o.snap); const lv = (G.loot.lv = c ? c.w + (c.k > 3 ? 1 : 0) + diff * 2 : o.sea ? 2 + WORLDS.filter((w) => lit(w.w)).length + diff * 2 : 3 + diff * 2); G.loot.luck = [1, 1.2, 1.5][diff]; G.loot.sig = c ? gear.sigAt("g" + c.id) : null; G.loot.deep = diff === 2; gear.seen(lv); gear.setSrc(c ? kitOf(c.w) : "");
  taughtNow = {}; G.ups = 0; G.plan = loadPlan(); G.tacOn = teamOf(o); G.team = G.tacOn ? UNITS.map((u) => u.id).filter((u) => !(u === "sui" && c && tale.away(c.id))) : null; if (G.team && !G.team.includes(U.id)) wear(G.team[0]); G.choice.shut(); G.choosing = 0; G.start(false, o.school ? () => { coach.begin(); return school(K, coach, { camera, hud, input, end: () => schoolEnd(false) }); } : c ? () => story(c, o.stage) : o.sea ? () => openSea(K) : () => endless(K)); if (o.snap) Object.assign(G, o.snap); if (c && c.maw) mawOn(); if (store.get("school", 0) === 2) hud.learned(["move", "boost", "jump", "aim", "mis", "melee", "tide", "jet"]); if (c && c.id === 1 && !o.stage) K.tut("move"); if (G.mods.size) hud.toast([...G.mods].map((m) => MODS.find((q) => q.id === m).name).join(" · "), 3);
  if (G.mods.has("ace")) aceIn = 55 + Math.random() * 40; else aceIn = 0;
}
/** 深渊词缀「王牌」：中途来一台蚀影 */
let aceIn = 0; const aceTick = (dt) => { if (!aceIn || G.mode !== "play" || G.boss || G.rival || (aceIn -= dt) > 0) return; const k = ["lan", "sui", "ting"].find((q) => models[SHADE[q]]); aceIn = 0; if (!k) return; const a = G.cam.yaw + 0.8, f = G.spawn("rival", G.pl.p.x + Math.sin(a) * 150, 70, G.pl.p.z + Math.cos(a) * 150, a, { kit: k, hpK: 0.6 }); f.prize = 1; hud.warn("王牌接近"); G.sfx("alien", null, 0.9); };
/** 归墟的远处能看见那个东西；最后一关之前它一直睡着 */
function mawOn() { if (!SPECS.maw || !models.maw || (run.ch && run.ch.final)) return; const f = G.spawn("maw", POI.maw[0], 0, POI.maw[1], 0, { dormant: true }); f.passive = true; }
const snap = () => ({ score: G.score, kills: G.kills, playT: G.playT, dmgTaken: G.dmgTaken, maxCombo: G.maxCombo });
function* story(c, from) { for (let i = from; i < c.stages.length; i++) { run.stage = i; run.snap = snap(); if (i > from) hud.toast("检查点已记录"); G.haz.off(); if (run.ev && run.ev.at === i && !(i === from && run.tries)) yield* runEvent(K, c, run.ev); yield* c.stages[i](K); } yield 0.6; outro(); }

// ———————————————— 首领登场 / 终结 ————————————————
function bossIntro(type = "boss", x = 20, z = 40, opt = {}) {
  const P0 = G.pl.p; { const [dx, dz, l] = near({ x, z }, 0); if (type === "boss" && l < 52) { x = P0.x + dx * 60; z = P0.z + dz * 60; } } if (type === "boss") { const w = new V(x, 0, z); G.world.push(w, 13, 2); x = w.x; z = w.z; }
  if (opt.arena) { const [ax, az, ar] = opt.arena, l = Math.hypot(P0.x - ax, P0.z - az); if (l > ar * 0.8) { P0.x = ax + ((P0.x - ax) / l) * ar * 0.7; P0.z = az + ((P0.z - az) / l) * ar * 0.7; P0.y = 0; } } // 首领场地在开阔水面：人离得远就带到场边
  const b = G.spawnBoss(type, x, z, opt), I = SPECS[type].intro, nm = opt.name || b.name; cineIn(); hud.sayClear(); const f = b.yaw, ff = new V(Math.sin(f), 0, Math.cos(f)), sd = new V(Math.cos(f), 0, -Math.sin(f)); let q = 0; const once = (n, fn) => { if (q < n) { q = n; fn(); } }; G.pl.v.set(0, 0, 0); G.pl.body = f + Math.PI; const pt = (a, s, y) => [b.p.x + ff.x * a + sd.x * s, y, b.p.z + ff.z * a + sd.z * s];
  const back = (after) => () => { after && after(); cineOut(); G.cam.yaw = Math.atan2(b.p.x - P0.x, b.p.z - P0.z); G.cam.pitch = 0.05; hud.boss(b); hud.goal("首领 · " + nm, SPECS[type].tip || "它散热时两侧炉子会亮，打那里"); };
  if (I) { const r = I(b, { G, fx, hud, cam, pt, lerp, sm, out, once, rig, V }); play(r.shots, back(r.end), back(r.end)); return; }
  const y0 = -30; b.p.y = y0; const end = back(() => { b.p.y = 0; b.set("stalk"); b.cd = 1.8; if (!opt.name) G.say("xi", "开矿用的工程机，比长明号还老。……它朝星门过来了！"); });
  play([
    { d: 2.6, in: () => { G.sfx("bigstep", null, 1); audio.duck(0.6); }, at: (k, t) => { b.p.y = lerp(y0, -9, sm(k)); G.shake(0.25); if (Math.random() < 0.7) { const a = Math.random() * 6.28, r = 6 + Math.random() * 9; fx.splash(new V(b.p.x + Math.cos(a) * r, 0, b.p.z + Math.sin(a) * r), 1 + Math.random()); } if (t > 1.2) once(1, () => G.sfx("bigstep", null, 1)); cam(pt(30, 13, 3.2), [b.p.x, lerp(4, 12, k), b.p.z], 50, 0.05); } },
    { d: 2.6, in: () => { G.sfx("spin", null, 1); }, at: (k, t) => { b.p.y = lerp(-9, 0, out(k * 1.6)); G.shake(0.2); if (Math.random() < 0.4) { const a = Math.random() * 6.28; fx.splash(new V(b.p.x + Math.cos(a) * 12, 0, b.p.z + Math.sin(a) * 12), 1.4); } if (t > 0.9) once(2, () => { b.set("roar"); }); cam(pt(lerp(24, 30, k), lerp(-17, -12, k), 5), [b.p.x, 17, b.p.z], lerp(58, 52, k), -0.08); } },
    { d: 2.0, in: () => { hud.big(nm, "EXCAVATOR · 打过仗的矿山"); audio.duck(1); }, at: (k) => { G.shake(0.12); cam(pt(lerp(52, 47, k), 5, 11), [b.p.x, 15, b.p.z], 44); } },
  ], end, end);
}
/** 大型头目登场：从地里拱出来，抬钳，亮名字 */
function kingIntro(f, nm, sub) {
  cineIn(); hud.sayClear(); const a = Math.atan2(G.pl.p.x - f.p.x, G.pl.p.z - f.p.z), k0 = f.k || 1, ff = new V(Math.sin(a), 0, Math.cos(a)), sd = new V(Math.cos(a), 0, -Math.sin(a)), at = (u, s, y) => [f.p.x + ff.x * u + sd.x * s, y, f.p.z + ff.z * u + sd.z * s]; G.pl.v.set(0, 0, 0); f.yaw = a; let q = 0; const once = (n, fn) => { if (q < n) { q = n; fn(); } };
  const end = () => { f.p.y = 0; cineOut(); G.cam.yaw = Math.atan2(f.p.x - G.pl.p.x, f.p.z - G.pl.p.z); G.cam.pitch = 0.05; hud.boss(f); }, up = (k) => { f.p.y = lerp(-13 * k0, 0, sm(k)); f.yaw = a; f.g.position.copy(f.p); f.g.rotation.y = a; if (Math.random() < 0.6) { const b = Math.random() * 6.28, r = (5 + Math.random() * 6) * k0; fx.splash(new V(f.p.x + Math.cos(b) * r, 0, f.p.z + Math.sin(b) * r), 1.2 + Math.random()); } G.shake(0.22); };
  play([
    { d: 2.0, in: () => { audio.duck(0.5); G.sfx("rumble", null, 1); }, at: (k, t) => { up(k * 0.7); if (t > 1) once(1, () => G.sfx("bigstep", null, 1)); cam(at(34 * k0 / 2 + 14, 15, 3), at(0, 0, lerp(1, 5 * k0, k)), 54, 0.06); } },
    { d: 1.4, in: () => { G.sfx("slam", null, 1); }, at: (k) => { up(0.7 + k * 0.3); cam(at(lerp(20, 24, k) * k0 / 1.6, -14 * k0 / 2, 4), at(0, 0, 5 * k0), 56, -0.07); } },
    { d: 1.9, in: () => { f.p.y = 0; hud.big(nm, sub); audio.duck(1); G.sfx("alien", null, 0.9); G.wave(f.p, 90, 60, 0); G.shake(1.2); }, at: (k) => { cam(at(lerp(27, 24, k) * k0 / 1.4, 4, 3.2 * k0), at(0, 0, 4.6 * k0), 44); } },
  ], end, end);
}
/** 收刀跪地：劈开首领后单膝砸进水里，跪住不动，等身后炸完再抬头起身。hold=true 时停在跪姿 */
const kneel = () => { const st = anim.st; anim.reset(); anim.play("land"); Object.assign(st, { lnd: 0, vdy: 0, dy: -2.6, air: 0.2, mt: 0.04, mw: 1 }); G.sfx("slam", null, 0.9); G.shake(0.9); fx.ripples && fx.ripples.drop(G.pl.p.x, G.pl.p.z, 7, -1.1); }, kneelHold = (hold) => { const st = anim.st; if (hold && st.move === "land" && st.mt > 0.95) st.mt = 0.95; };
/** 最后一关：七号灯亮起来的那一刻 */
function onPhase(b) {
  if (!b || !run.ch || !run.ch.final || b.phase < 3 || run.lamp) return; run.lamp = true; cineIn(); hud.sayClear(); audio.duck(0.35); let q = 0; const once = (n, f) => { if (q < n) { q = n; f(); } }, Lp = POI.lamp, M = POI.maw, pl = G.pl;
  const lit = () => { wx.lamp("pin"); b.pin && b.pin(true); }, end = () => { lit(); cineOut(); audio.duck(1); pl.hp = pl.max; pl.tide = 100; pl.awake = 30; G.cam.yaw = Math.atan2(b.p.x - pl.p.x, b.p.z - pl.p.z); G.cam.pitch = 0.08; hud.boss(b); hud.goal("门稳住了", "它动不了了。最后一击，交给你"); hud.toast("潮心共鸣：装甲修复 · 潮涌全满", 3); G.say(U.pilot.id, U.pilot.id === "zhi" ? "我答应过他们，要带他们回家。" : U.pilot.id === "ran" ? "全船的人都看着呢，砸下去！" : "……好亮。那就，快一点结束吧。"); };
  play([
    { d: 3.6, in: () => G.say("shi", "……别……过来……", 2.2), at: (k, t) => { G.shake(0.2); if (t > 2.0) once(1, () => G.say("deng", "长明号，炉子全开。电都给那道门，一盏灯也别留。", 3.2)); cam([M[0] + lerp(-120, -96, k), 14, M[1] + 150], [b.p.x, 46, b.p.z], 56, 0.05); } },
    { d: 3.4, at: (k, t) => { cam([Lp[0] + lerp(46, 38, k), 9, Lp[2] - lerp(78, 62, k)], [Lp[0], lerp(34, 50, sm(k)), Lp[2]], 48); if (t > 1.5) once(2, () => { G.sfx("lamp", null, 1.2); G.say("deng", "门亮了。……这一幕，我也是头一回看见。", 2.6); }); if (t > 2.5) once(3, () => { wx.lamp("pin"); whiteout(0.85, 1.6); G.shake(0.5); }); } },
    { d: 3.0, in: () => { lit(); audio.duck(1); G.sfx("alien", null, 1.2); G.sfx("burst", null, 1); fin.uImpact.value = 1; }, at: (k) => { G.shake(0.35); cam([M[0] + lerp(110, 88, k), lerp(20, 34, k), M[1] + 160], [b.p.x, 40, b.p.z], 54, -0.05); } },
  ], end, end);
}
/** 终结演出要从首领身边冲过去：挑一个跑道和机位都没有楼挡着的方向（空旷程度相同时尽量不转向） */
function clearDir(c, f0) {
  const P = [[18, 24], [-46, 6], [-35, 5], [-30, 26], [-12, 26], [6, 26], [44, 5], [54, 7]]; for (let a = -52; a <= 48; a += 10) P.push([a, 0]); let best = f0, bs = 1e9; const q = new V();
  for (let i = 0; i < 24; i++) { const f = f0 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 12, x = Math.sin(f), z = Math.cos(f); let s = i * 0.5; for (const [a, d] of P) { const X = c.x + x * a + z * d, Z = c.z + z * a - x * d; q.set(X, 3, Z); G.world.push(q, 11, 3); s += Math.hypot(q.x - X, q.z - Z); if (G.world.under(X, Z)) s += 6; } if (s < bs) { bs = s; best = f; } if (s < 1) break; }
  return best;
}
function finisher(b) {
  G.J.off(); hud.clear();  mode = "cine"; document.body.dataset.mode = "cine"; G.mode = "cine"; hud.show(false); hud.boss(null); hud.sayClear(); bars(1); input.release(); input.enabled = false; G.cam.fp = false; setCockpit(false); for (const f of G.alive()) if (f !== b) f.damage(9999, f.w[0]); const p = G.pl, f = clearDir(b.p, Math.atan2(b.p.x - p.p.x, b.p.z - p.p.z)), fv = new V(Math.sin(f), 0, Math.cos(f)), sd = new V(Math.cos(f), 0, -Math.sin(f)), B0 = b.p.clone(); let q = 0; const once = (n, fn) => { if (q < n) { q = n; fn(); } }; const at = (a, s, y) => [B0.x + fv.x * a + sd.x * s, y, B0.z + fv.z * a + sd.z * s];
  p.inv = 99; G.slow(0.25, 0.5); fin.uImpact.value = 1; G.sfx("break", null, 1); const end = () => { bars(0); $("#bSkip").classList.remove("on"); if (b.on) b.gone(); b.gone_ = true; G.cineSpeed = 0; plumeK = 0; anim.stop(); p.v.set(0, 0, 0); p.inv = 1.5; cineOut(); hud.boss(null); if (!b.paid) { b.paid = 1; G.onKill(b); } /* 大首领走的是终结演出，战利品和击破数在这里结 */ };
  if (SPECS[b.type].outro) { // 母体太大：冲刺跃起，劈开眼睛，背对着它落水，身后整座平台垮掉
    const O = SPECS[b.type].outro(b, { G, cam, pt: at, lerp, sm }), E = b.w[0].clone();
    play([
      { d: 1.5, at: (k) => { p.v.set(0, 0, 0); p.body = f; cam(at(-104, 40, 6), [E.x, 32, E.z], 54, 0.05); if (Math.random() < 0.12) { const c = E.clone().add(new V((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 22)); fx.boom(c, 1.6); G.sfx("boom", c, 0.8); } } },
      { d: 1.1, in: () => { const s = at(-120, 0, 0); p.p.set(s[0], 0, s[2]); p.grounded = true; p.body = f; anim.reset(); G.S.spreadO = 1.1; anim.play("tide"); G.sfx("tide", null, 1); }, at: (k) => { plumeK = sm(k) * 1.2; p.v.set(0, 0, 0); G.shake(0.2); cam([p.p.x + fv.x * lerp(11, 9, k) + sd.x * 5, lerp(4, 6, k), p.p.z + fv.z * lerp(11, 9, k) + sd.z * 5], [p.p.x, 12.5, p.p.z], 50, -0.10); } },
      { d: 0.95, in: () => { anim.play("slash1"); G.sfx("launch", null, 1); G.cineSpeed = 1; G.S.spreadO = 0.8; }, at: (k) => { plumeK = 1.35; const e = k * k, s = at(lerp(-120, -12, e), 0, 0); p.p.set(s[0], lerp(1, E.y - 9, sm(k)), s[2]); p.v.set(fv.x * 10, 4, fv.z * 10); p.body = f; p.grounded = false; fx.bladeOn = true; if (k > 0.3) fin.uRadial.value = 1.2; if (k > 0.86) once(1, () => { fin.uImpact.value = 1; whiteout(1, 3.2); G.sfx("cleave2", null, 1.3); G.sfx("boom2", null, 1); G.shake(1.8); fx.ball(E, 6, 90, 0.7, G.pc(1.4), 1.0, 0.06); fx.emit(E.x, E.y, E.z, 0, 0, 0, 0.6, 90, 90, 8, ...G.pc(4)); }); cam([p.p.x - fv.x * 24 + sd.x * 15, p.p.y + 11, p.p.z - fv.z * 24 + sd.z * 15], [lerp(p.p.x, E.x, 0.6), lerp(p.p.y + 8, E.y, 0.6), lerp(p.p.z, E.z, 0.6)], 60, 0.10); } },
      { ...O.shots[1], in: () => { G.cineSpeed = 0; plumeK = 0; const s = at(-86, 0, 0); p.p.set(s[0], 0, s[2]); p.v.set(0, 0, 0); p.grounded = true; p.body = f + Math.PI; kneel(); G.slow(0.35, 0.9); }, at: (k, t) => { kneelHold(true); b.collapse(k * 0.42); p.v.set(0, 0, 0); G.shake(0.4 * (1 - k)); if (Math.random() < 0.16) { const c = E.clone().add(new V((Math.random() - 0.5) * 34, (Math.random() - 0.7) * 26, (Math.random() - 0.5) * 34)); fx.boom(c, 2.2); G.sfx("boom", c, 0.9); } cam(at(lerp(-64, -70, k), 22, lerp(40, 30, k)), [E.x, lerp(34, 27, k), E.z], 56, -0.05); } },
      { d: 5.2, in: () => { G.S.spreadO = 0.7; G.sfx("alien", null, 1.1); }, at: (k, t) => { b.collapse(0.42 + k * 0.58); p.v.set(0, 0, 0); p.body = f + Math.PI; kneelHold(t < 1.9); G.shake(0.22 * (1 - k)); if (t > 1.0) once(2, () => { G.slow(0.3, 0.7); fin.uImpact.value = 1; for (let i = 0; i < 6; i++) fx.boom(E.clone().add(new V((i - 2.5) * 9, Math.sin(i * 2) * 9 - 6, Math.cos(i * 3) * 9)), 3.6, [1.5, 0.42, 0.1]); fx.ball(E, 8, 110, 1.0, [1.8, 1.0, 0.5], 0.9, 0.05); fx.debris(E, 70, 60); G.sfx("boom2", null, 1.4); whiteout(0.6, 2); G.shake(1.6); G.wave(B0, 150, 46, 0); }); cam(at(lerp(-108, -112, k), lerp(9, 12, k), lerp(3.2, 5, k)), [p.p.x + fv.x * 20, lerp(17, 14, k), p.p.z + fv.z * 20], 52, 0.03); } },
    ], end, end); return;
  }
  play([
    { d: 1.7, at: (k, t) => { p.v.set(0, 0, 0); p.body = f; cam(at(18, 24, 6), [b.p.x, 14, b.p.z], 56, 0.05); if (Math.random() < 0.10) { const c = b.w[0].clone().add(new V((Math.random() - 0.5) * 9, (Math.random() - 0.3) * 9, (Math.random() - 0.5) * 9)); fx.boom(c, 0.9); G.sfx("boom", c, 0.8); } } },
    { d: 1.0, in: () => { const s = at(-46, 0, 0); p.p.set(s[0], 0, s[2]); p.grounded = true; p.body = f; anim.reset(); G.S.spreadO = 1.1; anim.play("tide"); G.sfx("tide", null, 1); }, at: (k, t) => { plumeK = sm(k) * 1.2; p.v.set(0, 0, 0); G.shake(0.2); cam([p.p.x + fv.x * lerp(11, 9, k) + sd.x * 5, lerp(4, 6, k), p.p.z + fv.z * lerp(11, 9, k) + sd.z * 5], [p.p.x, 12.5, p.p.z], 50, -0.10); } },
    { d: 0.62, in: () => { anim.play("slash1"); G.sfx("launch", null, 0.9); G.cineSpeed = 1; G.S.spreadO = 0.8; }, at: (k, t) => { plumeK = 1.35; const a = lerp(-46, 34, k * k * (3 - 2 * k)); const s = at(a, 0, 0); p.p.set(s[0], lerp(1, 9, Math.sin(k * 3.14)), s[2]); p.v.set(fv.x * 10, 0, fv.z * 10); p.body = f; fx.bladeOn = true; const bl = rig.bones.blade; if (k > 0.3) { fin.uRadial.value = 1.2; } if (k > 0.5) once(1, () => { fin.uImpact.value = 1; whiteout(0.9, 5); G.sfx("cleave2", null, 1.2); G.shake(1.4); fx.ball(b.w[0], 3, 40, 0.5, G.pc(1.2), 1.0, 0.08); fx.emit(b.w[0].x, b.w[0].y, b.w[0].z, 0, 0, 0, 0.6, 50, 70, 6, ...G.pc(4)); }); const c = at(lerp(-30, 6, k), 26, 6); cam(c, [lerp(p.p.x, b.p.x, 0.3), 11, lerp(p.p.z, b.p.z, 0.3)], 62, 0.12); } },
    { d: 4.8, in: () => { G.cineSpeed = 0; const s = at(34, 0, 0); p.p.set(s[0], 0, s[2]); p.v.set(0, 0, 0); p.grounded = true; G.S.spreadO = 0.9; kneel(); G.slow(0.32, 1.1); fx.splash(p.p, 1.8); }, at: (k, t) => { plumeK = 0; p.v.set(0, 0, 0); kneelHold(t < 2.3); if (t > 0.55 && Math.random() < 0.18) { const c = b.w[0].clone().add(new V((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14)); fx.boom(c, 1.3); G.sfx("boom", c, 0.9); } if (t > 1.5) once(2, () => { G.slow(0.2, 0.7); fin.uImpact.value = 1; const c = b.w[0].clone(); for (let i = 0; i < 5; i++) fx.boom(c.clone().add(new V((i - 2) * 4, Math.sin(i * 2) * 5, Math.cos(i * 3) * 4)), 3.0, [1.5, 0.42, 0.1]); fx.ball(c, 6, 70, 0.8, [1.8, 1.0, 0.5], 0.9, 0.05); fx.debris(c, 60, 52); G.sfx("boom2", null, 1.3); G.sfx("burst", null, 1); whiteout(0.5, 2.4); G.shake(1.6); b.g.visible = false; G.wave(B0, 120, 46, 0); }); cam([p.p.x + fv.x * lerp(17, 19, k) + sd.x * lerp(5, 7, k), lerp(3.0, 4.2, k), p.p.z + fv.z * lerp(17, 19, k) + sd.z * lerp(5, 7, k)], [p.p.x - fv.x * 6, lerp(7.5, 12, sm(clamp((t - 2.3) / 2, 0, 1))), p.p.z - fv.z * 6], 50, 0.03); } },
  ], end, end);
}
/** 同级机体登场：落水、抬头、亮眼 */
function rivalIntro(f, title, sub) {
  cineIn(); hud.sayClear(); f.st = "in"; const a = Math.atan2(G.pl.p.x - f.p.x, G.pl.p.z - f.p.z), ff = new V(Math.sin(a), 0, Math.cos(a)), sd = new V(Math.cos(a), 0, -Math.sin(a)), at = (u, s, y) => [f.p.x + ff.x * u + sd.x * s, f.p.y + y, f.p.z + ff.z * u + sd.z * s]; G.pl.v.set(0, 0, 0); let q = 0; const once = (n, fn) => { if (q < n) { q = n; fn(); } }, end = () => { f.p.y = Math.min(f.p.y, 2); f.st = "hunt"; f.dc = 1; f.cd = 0.8; cineOut(); G.cam.yaw = Math.atan2(f.p.x - G.pl.p.x, f.p.z - G.pl.p.z); G.cam.pitch = 0.05; hud.boss(f); };
  play([
    { d: 1.5, in: () => { audio.duck(0.4); G.sfx("alarm", null, 0.5); f.p.y = 90; f.v.set(0, -70, 0); f.gr = false; }, end: () => f.gr, at: (k) => { f.body = f.yaw = a; const y = f.p.y; cam([f.p.x + ff.x * 30 + sd.x * 14, 4, f.p.z + ff.z * 30 + sd.z * 14], [f.p.x, y + 9, f.p.z], 60, 0.08); } },
    { d: 1.5, in: () => { G.shake(1.3); G.sfx("slam", null, 1); G.wave(f.p, 60, 60, 0); f.an.play("touch"); f.an.st.mt = 0.1; }, at: (k) => { f.body = f.yaw = a; cam(at(lerp(24, 17, k), lerp(-10, -6, k), lerp(2, 4, k)), at(0, 0, lerp(6, 9, k)), 50, -0.05); } },
    { d: 1.9, in: () => { hud.big(title, sub); audio.duck(1); G.sfx("alien", null, 0.8); }, at: (k, t) => { f.body = f.yaw = a; f.q.r.setGlow(t < 0.35 ? 0.2 : 1 + 3 * Math.exp(-(t - 0.35) * 3)); if (t > 0.35) once(1, () => { G.sfx("boot", null, 0.8); fin.uCA.value = 1; }); f.q.r.bones.head.getWorldPosition(sp); cam([sp.x + ff.x * lerp(8.5, 7, k) + sd.x * 2.4, sp.y - 0.8, sp.z + ff.z * lerp(8.5, 7, k) + sd.z * 2.4], [sp.x, sp.y + 0.4, sp.z], 40, 0.05); } },
  ], end, end);
}
function onFail(q) { const me = run; if (q) hud.warn(q.why || `${q.name}失守`); setTimeout(() => { if (mode === "play" && run === me) result(false); }, 1900); }
const endPlay = (m) => { G.choice.shut(); G.choosing = 0; G.loot.flush(); G.J.off(); mode = m; document.body.dataset.mode = m; G.mode = m; G.cam.fp = false; G.cam.fp_ = 0; hud.view(false); setCockpit(false); hud.show(false); input.enabled = false; input.release(); if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock(); resT = 0; };
/** 本章收尾：绕着机体转一圈，把话说完，再结算 */
function outro() {
  const c = run.ch, L = (c.after || []).filter(([w]) => !(w === "ran" && tale.away(c.id))); if (c.final) { finale(); return; } endPlay("result"); bars(1); hud.sayClear(); G.sfx("clear", null, 0.9); audio.music("calm"); if (!L.length) { bars(0); result(true); return; } let t = 1.2; const me = run; L.forEach(([w, s], i) => { setTimeout(() => run === me && G.say(w, s, 1.6 + s.length * 0.1 * PACE), t * 1000); t += 1.9 + s.length * 0.1 * PACE; }); outT = setTimeout(() => { if (run === me) { bars(0); result(true); } }, t * 1000 + 300); $("#bSkip").classList.add("on"); skipOut = () => { clearTimeout(outT); skipOut = null; bars(0); hud.sayClear(); result(true); };
}
let outT = 0, skipOut = null;
async function finale() { endPlay("result"); G.clear(); bars(1); hud.sayClear(); const me = run; endCam = true; wx.set("dawn", 9); wx.lamp("spin"); audio.music("dawn", 3); saveWin(true); const e = tale.get("end") || "a", E = ENDS[e]; await show.ending({ lines: E.lines.map(([who, text]) => ({ who, text })), credits: CREDITS, final: E.final }); tale.ended(e); endCam = false; bars(0); if (run === me) result(true); }
let endCam = false, lastWin = null;
function score(win) { const t = G.playT, c = run.ch, par = c ? c.par : 300, sc = Math.max(0, Math.round(G.score + (win ? 3000 + Math.max(0, par * 1.6 - t) * 8 + Math.max(0, 3000 - G.dmgTaken) * 0.6 + Math.min(100, G.maxCombo) * 8 - run.tries * 500 : 0))); const q = 40 * Math.min(1, par / t) + 40 * Math.max(0, 1 - G.dmgTaken / (G.U.hp * 4)) + (G.tac.on ? Math.min(20, G.tac.stat.breaks * 3 + G.tac.stat.chains * 1.5 + G.tac.stat.reacts * 2) : Math.min(20, (G.maxStreak || 0) / 2)) - run.tries * 10 + (diff - 1) * 6; return { t, sc, rk: !win ? "—" : q >= 80 ? "S" : q >= 62 ? "A" : q >= 44 ? "B" : "C" }; }
const RK = { S: 4, A: 3, B: 2, C: 1 };
function saveWin() { const c = run.ch, S = camp(), R = (S.done[c.id] ||= {}), o = R[diff], { sc, rk } = score(true); lastWin = { first: !o, fresh: Object.keys(R).length === 0, deep: c.boss && diff >= 1 && !deepOpen(c.w) }; R[diff] = { rank: o && RK[o.rank] >= RK[rk] ? o.rank : rk, score: Math.max(sc, o ? o.score : 0) }; store.set("camp2", S); /* 首领身上的试作件；没人倒下，记一笔「全员归队」 */ if (lordOf(c.id) || c.boss) { lastWin.pt = gear.prize("g" + c.id, diff, c.boss); if (!(run.tries > 0) && G.tac.squad.every((q) => !q.down && !q.fell)) G.note("all", 1, "g" + c.id); } }
async function result(win) {
  endPlay("result"); hud.sayClear(); $("#bSkip").classList.remove("on"); audio.duck(0.6); const c = run.ch, me = run, { t, sc, rk } = score(win), time = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`; let dust, rows = [["用时", time], ["击破", G.kills], ...(G.tac.on ? [["破防", G.tac.stat.breaks], ["连携 · 反应", `${G.tac.stat.chains} · ${G.tac.stat.reacts}`]] : [["最高连破", G.maxStreak || 0]]), ["承受伤害", Math.round(G.dmgTaken)]], best = false, o; const L = G.loot;
  if (run.sea) { dust = Math.min(60, 6 + (G.cleared || 0) * 12 + Math.floor(G.kills / 6)); G.sfx("clear", null, 0.7); rows.unshift(["清掉据点", G.cleared || 0]); if (G.aces) rows.push(["击落王牌", G.aces]); o = { win: true, no: "澄海", title: "漫游归来", rank: G.cleared >= 6 ? "S" : G.cleared >= 3 ? "A" : G.cleared ? "B" : "C", next: false }; }
  else if (run.endless) { const w = Math.max(0, G.waveN - 1), r = store.get("night", 0); best = w > r; if (best) store.set("night", w); dust = Math.min(80, w * 6); G.sfx("clear", null, 0.7); rows.unshift(["撑过", tr(`${w} 波${best ? "　新纪录" : ""}`)]); o = { win: w >= 5, no: "无尽防线", title: `第 ${G.waveN} 波`, rank: w >= 15 ? "S" : w >= 10 ? "A" : w >= 5 ? "B" : "C", next: false }; }
  else if (win) { if (!c.final) saveWin(); const first = lastWin && lastWin.first; L.coin(Math.round((180 + c.id * 22 + (c.boss ? 220 : 0) + (first ? 260 : 0) + { S: 220, A: 140, B: 60, C: 0 }[rk]) * [0.85, 1, 1.7][diff])); if (first || rk === "S") { const it = gear.roll(L.lv, 1.6, first && (c.boss || diff === 2) ? 1 : 0); L.items.push(it); gear.take(it); G.regear(); } dust = { S: 40, A: 30, B: 22, C: 15 }[rk] + (first ? (c.boss ? 60 : 20) : 0); best = AR.recordBest("mech", sc, "high"); AR.unlock("mech:first-win", tr("第一道门")); if (rk === "S") AR.unlock("mech:rank-s", tr("王牌驾驶员")); if (c.final) AR.unlock("mech:ending", tr("第四十二次")); o = { win: true, no: c.no, title: c.title, rank: rk, next: true, lamp: c.boss ? c.w : 0, tier: DIFF[diff][0] }; }
  else { dust = Math.min(20, 4 + G.kills); G.sfx("fail", null, 0.8); o = { win: false, no: c ? c.no : "", title: c ? c.title : "", rank: "—", next: false }; }
  AR.addStardust(dust, "mech"); if (L.gold) rows.push(["金币", "+" + L.gold]); if (win && c && lastWin && lastWin.pt) rows.push(["试作件", "+" + lastWin.pt]); if (rows.length > 6) rows.splice(rows.findIndex((q) => q[0] === "承受伤害"), 1); L.items.sort((a, b) => gear.rank(b) - gear.rank(a)); const r = await show.result({ ...o, score: sc, best: best && !run.endless && !run.sea, rows, reward: "✦ +" + dust, loot: L.items.slice(0, 14).map((it) => ({ r: it.r, x: it.x, img: shop.thumb(it), name: tr(gear.itemName(it)) })), sig: L.miss ? { img: shop.thumb({ s: SIG[L.miss].s, r: 2, x: L.miss }), name: tr(SIG[L.miss].name), left: gear.sigNeed(L.miss) } : null, more: Math.max(0, L.items.length - 14) }); if (run !== me) return;
  if (r === "retry") { again(win || run.endless ? 0 : run.stage, win || run.endless || run.sea); return; } const nx = win && r === "next" ? after(nodeOf("g" + c.id)) : null, lw = lastWin; await toHangar();
  if (win && c && lw && lw.deep) await show.unlock({ name: `${tr("深渊")}　${WORLDS[c.w - 1].name}`, desc: "敌人更硬更狠，每天换两条词缀，掉落更好", how: "在简报页选难度" }); if (win && c && c.final && lw && lw.fresh) hud.toast(tale.ends.includes("c") ? "潮心里的回声档案已经打开，在星图上" : "还有一条路，藏在澄海和寒渊的选择里", 5.5); if (nx && mode === "hangar") sortie(nx);
}
let resT = 0;
/** 回机库：战场的最后一帧化进机库，不经过黑 */
function toHangar() { P.keep(0.55); show.clearTalk(); run = {}; clearTimeout(outT); skipOut = null; endCam = false; enterHangar(); return Promise.resolve(); }
function again(stage = 0, fresh = false) { const o = fresh ? { ch: run.ch, sea: run.sea, endless: run.endless, tries: 1, stage: 0, ev: undefined } : { ch: run.ch, sea: run.sea, endless: run.endless, stage, snap: run.snap, tries: (run.tries || 0) + 1, ev: run.ev }; drop(o); if (fresh) run.tries = 0; }
function pause(b) { if (b === paused || (b && mode !== "play")) return; paused = b; $("#pause").classList.toggle("on", b); audio.pause(b); input.release(); input.enabled = !b; if (b && document.pointerLockElement) document.exitPointerLock(); }
addEventListener("keydown", (e) => { if (e.code === "Escape" || e.code === "KeyP") pause(!paused); });
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (mode === "play") pause(true); else audio.pause(true); } else if (!paused) audio.pause(false); });

function setCockpit(b) { document.body.classList.toggle("cockpit", b); if (cockpit) P.overlay = b ? cockpit : null; if (rig) { cockOn = b; } } let cockOn = false;

// ———————————————— 每帧 ————————————————
const CLOUD = { sea: 1, dunes: 0.45, lava: 0.9, ice: 0.8, rift: 0.35 };
function render(dt) {
  W.uCam.value.copy(camera.position); W.uTime.value = time; camera.updateMatrixWorld(); fx.uMe.value.set(G.pl.p.x, G.pl.p.y + 9, G.pl.p.z, mode === "play" && !cockOn ? 1 : 0); const tps = mode === "play" && !cockOn && !(G.cam.fp_ > 0.02) && !G.J.on, nr = tps ? clamp((G.cam.d2 || 26) - 8, 0.5, 6) : 0.5; W.uMe.value.copy(fx.uMe.value); W.uMe.value.w = tps ? ((G.cam.d2 || 26) < 20 ? 17 : 10) : 0; if (Math.abs(camera.near - nr) > 0.05) { camera.near = nr; camera.updateProjectionMatrix(); } /* 第三人称：镜头跟前几米内的石头不画，退进石头里也看得见机体 */
  const p = G.pl.p; if (sceneName === "city") { const q = wx.g; rig.shared.uRimCol.value.setRGB(0.15 + q.sc[0] * 0.19, 0.12 + q.sc[1] * 0.21, 0.1 + q.sc[2] * 0.3); sun.target.position.set(p.x, p.y + 9, p.z); sun.position.copy(sun.target.position).addScaledVector(L.SUN, 110); rimL.target.position.copy(sun.target.position); rimL.position.set(p.x - 30, p.y + 40, p.z - 50); rig.shared.uSunVis.value = G.sunVis; ripples.update(dt, p.x, p.z); wx.update(dt, camera, G.sunVis); const y = Math.max(0, camera.position.y - 14); W.uFog.value.x /= 1 + y / 95; water.position.x = Math.round(camera.position.x / 60) * 60; water.position.z = Math.round(camera.position.z / 60) * 60; if (far) { far.group.visible = true; const S = planets.live.S; far.body.visible = far.glow.visible = planets.live.id === "sea"; far.clouds.visible = !!CLOUD[planets.live.id]; far.clouds.material.uniforms.uK.value = CLOUD[planets.live.id] || 0; } }
  rig.shared.uRimDir.value.copy(sceneName === "city" ? L.SUN : c3v.set(-0.6, 0.5, -0.6).normalize()).transformDirection(camera.matrixWorldInverse); if (G) for (const f of G.foes) if (f.on && f.rig.shared.uRimDir) { f.rig.shared.uRimDir.value.copy(rig.shared.uRimDir.value); f.rig.shared.uRimCol.value.copy(rig.shared.uRimCol.value); const b = f.q && f.q.b && f.q.b.rig; if (b) { b.shared.uRimDir.value.copy(rig.shared.uRimDir.value); b.shared.uRimCol.value.copy(rig.shared.uRimCol.value); } } const jb = G && G.J.body && G.J.body.rig; if (jb) { jb.shared.uRimDir.value.copy(rig.shared.uRimDir.value); jb.shared.uRimCol.value.copy(rig.shared.uRimCol.value); jb.shared.uSunVis.value = rig.shared.uSunVis.value; }
  renderer.shadowMap.needsUpdate = true; if (sceneName !== "city" || water.visible) mirror.render(scene, camera, sceneName === "city" ? L.WATER_Y : 0.0, [water, floorGloss, ...(far ? [far.clouds] : []), ...(tier.name === "low" ? fx.hide : [])]); renderer.shadowMap.needsUpdate = false;
  P.raysK = sceneName === "city" ? 0.42 : 0.35 * H.uDoor.value; P.render(scene, camera, sceneName === "city" ? sp.copy(L.SUN).multiplyScalar(1500).add(camera.position) : sp.set(0, 14, 200));
}
const sp = new V(), c3v = new V();
function step(raw) {
  time += raw; input.poll(raw); if (show.busy) padNav(); if (!paused) {
    if (cine) cine.tick(raw * (G.ts < 1 && mode === "cine" ? Math.max(0.45, G.ts) : 1));
    G.update(raw); coach.tick(raw); if (aceIn) aceTick(raw); staleTick(raw); if (mode === "cine" && plumeK > 0) G.plumes(raw, plumeK, plumeK);
    if (handy && (orbit.idle > 5 || mode !== "hangar")) { handy = false; if (mode === "hangar") setView("all"); } cover.tick(mode === "hangar" && cover.has(U.id) && paint.id === paintsOf(U)[0].id && paintK >= 1.6 && viewK === "all" && !handy && !document.body.classList.contains("ov") && !document.body.classList.contains("bayd"), raw);
    G.S.show = mode === "hangar" && !(demo.on && demo.k > 0) ? 1 : 0; G.S.stance = mode === "hangar" && demo.on && demo.k > 0 ? 1 : 0; /* 试射时沉腰架枪，打完收枪回到站姿 */
    if (mode === "hangar") { demoTick(raw); hangarCam(raw); if (scanK < 1) { scanK += raw * 1.25; rig.shared.uScan.value = scanK >= 1 ? 999 : lerp(-0.5, 20, sm(scanK)); } if (paintK < 1.6) { paintK += raw * 1.1; const y = paintK < 0.8 ? lerp(19, -0.5, sm(paintK / 0.8)) : lerp(-0.5, 20, sm((paintK - 0.8) / 0.8)); if (paintK >= 0.8 && paintNext) { applyPaint(paintNext); paintNext = null; } rig.shared.uScan.value = paintK >= 1.6 ? 999 : y; } }
    else if (mode === "play") { camera.clearViewOffset(); G.camera(raw * Math.max(0.35, G.ts), camera); const fpv = G.cam.fp_ > 0.6; if (fpv !== cockOn) { setCockpit(fpv); cockK = 1; } }
    else if (mode === "result" && endCam) { resT += raw; const a = -0.5 + resT * 0.018, p = G.pl.p, x = POI.lamp[0] - p.x, z = POI.lamp[2] - p.z, l = Math.hypot(x, z), r = 30 + resT * 0.12, c = Math.cos(a), s = Math.sin(a), ux = (x * c - z * s) / l, uz = (x * s + z * c) / l; cam([p.x - ux * r, 6 + resT * 0.06, p.z - uz * r], [p.x + (x / l) * 40, 15, p.z + (z / l) * 40], 50); }
    else if (mode === "result") { resT += raw; const a = G.pl.body + 0.7 + resT * 0.12, r = 27; cam([G.pl.p.x + Math.sin(a) * r, 6 + G.pl.p.y, G.pl.p.z + Math.cos(a) * r], [G.pl.p.x, 10 + G.pl.p.y, G.pl.p.z], 46); }
    if (cockpit && cockOn) cockpit.update(raw, G, cockK, camera);
    hud.update(raw, G, camera); if (mode === "play") teaching(raw);
  }
  bars.v += (bars.g - bars.v) * ex(raw, 6); fin.uBars.value = bars.v < 0.01 ? 0 : bars.v; const fu = fin.uFade; const fd = Math.max(raw, rdt) * fadeS; fu.value += clamp(fadeG - fu.value, -fd, fd); if (wo > 0) fin.uFlash.value.w = Math.max(0, fin.uFlash.value.w - raw * wo); fin.uTime.value = time; input.endFrame();
}
let padO = 0; function padNav() { const g = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean); if (!g) return; const b = (i) => g.buttons[i] && g.buttons[i].pressed, L = [["left", b(14) || g.axes[0] < -0.6], ["right", b(15) || g.axes[0] > 0.6], ["up", b(12) || g.axes[1] < -0.6], ["down", b(13) || g.axes[1] > 0.6], ["ok", b(0)], ["back", b(1)]]; let m = 0; L.forEach(([n, v], i) => { if (v) { m |= 1 << i; if (!(padO & (1 << i))) show.nav(n); } }); padO = m; }
let lastT = 0, rdt = 0; /* 淡入淡出按真实时间走：机器慢的时候黑场不会被拖长 */ function loop(t) { requestAnimationFrame(loop); if ((TEST && window.__hold) || noPic || (gated && ++gated > 6)) { lastT = t; return; } if (hush && hush === run) { lastT = t; if (show.busy) padNav(); if (dirty) { dirty = false; P.hold(); } return; } const raw = Math.min(0.1, (t - lastT) / 1000 || 0.016); const real = (t - lastT) / 1000; lastT = t; rdt = Math.min(0.3, real || 0); step(Math.min(raw, 0.05)); rdt = 0; const flat = mode === "hangar" && cover.solid(); /* 封面盖着：底下不画 */ quality && !flat && mode !== "load" && !(G && G.pl.ult > 0) && quality.tick(real); /* 大招那三秒不换清晰度 */ if (!flat && (!paused || dirty)) render(paused ? 0.001 : raw); dirty = false; } /* 先换清晰度再画：换的时候画布会被清空，反过来就会黑一帧；暂停中也要补画 */
boot().catch((e) => { console.error(e); $("#ldT").textContent = tr("载入失败，请检查网络后刷新"); });
if (TEST) window.__m = { orbit, EVENTS, get G() { return G; }, setDiff(d) { diff = d; }, fxLn: () => fx.ln(), get mode() { return mode; }, get city() { return cityReady; }, get planets() { return planets; }, usePlanet, PLANETS, launch, drop, begin, toHangar, enterHangar, setView, P, input, hud, camera, rig: () => rig, anim: () => anim, applyPaint, PAINTS, result, finisher: () => finisher(G.boss), bossIntro, sortie, setUnit, show, wx: () => wx, CH: LEVELS, setTier(d) { diff = d; }, runs: () => run, K: () => K, models, gear, shop: () => shop, far: () => far, openShop, gearUp, onPhase, outro, finale, store, pickUnit, pickChapter, run(n, dt = 1 / 30, r = true) { for (let i = 0; i < n; i++) step(dt); if (r) render(dt); }, get cine() { return cine; }, tier: P.tierName, setCockpit, needCity, W, fin };
