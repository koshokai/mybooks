/* 潮心防线 · 主流程：载入 → 机库（选机体 / 章节）→ 简报 → 登机弹射 → 空降 → 战斗（检查点）→ 结算 → 下一章 → 结局 */
import * as THREE from "three";
import { createPipeline, MOBILE } from "./render.js";
import * as L from "./level.js";
import { foldWings } from "../space/js/wings.js";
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
import { ENDING, POI, endless, openSea, makeKit } from "./missions.js";
import { LEVELS, WORLDS, HUBSAY } from "./levels.js";
import { MODS, modsOf } from "./stages.js";
import { createProps, createHazard, HAZ } from "./props.js";
import { createStarmap, mapOf, readCamp } from "./starmap.js";
import { pickEvent, runEvent, EVENTS } from "./events.js";
import { SHADE } from "./rival.js";
import { t as tr, html, deep, page, JA, setLang } from "./i18n.js";
import * as gear from "./gear.js";
import { outfit } from "./firepower.js";
import { warmThumbs, sample as armSample } from "./arms.js";
import { createShop } from "./shop.js";
import { createFar, FAR_COLS } from "./far.js";
import { createPlanets, createSky, PLANETS } from "./planet.js";
import { autoQuality } from "../../../shared/perf.js";

const $ = (s) => document.querySelector(s), V = THREE.Vector3, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, out = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3), ex = (dt, k) => 1 - Math.exp(-dt * k);
preloadCast(); page(); for (const o of [UNITS, UNLOCKS, LEVELS, WORLDS, HUBSAY, MODS, HAZ, ENDING, PAINTS]) deep(o); for (const k in SPECS) { SPECS[k].name = tr(SPECS[k].name); SPECS[k].tip = tr(SPECS[k].tip); }
if (MOBILE) document.body.classList.add("touch");
const canvas = $("#c"), qs = new URLSearchParams(location.search), TEST = qs.has("test");
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("wx.mech." + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("wx.mech." + k, JSON.stringify(v)); } catch {} } };
const AR = window.WXArcade || { getStardust: () => 0, addStardust: () => 0, spendStardust: () => false, getBest: () => null, recordBest: () => false, unlock: () => false };

const P = createPipeline(canvas), { renderer, tier, fin } = P, W = L.createWorldUniforms();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.5, 4200), audio = createAudio(), hud = createHud(), input = createInput($("#ui"), canvas);
const sun = new THREE.DirectionalLight(0xffa866, 4.5), rimL = new THREE.DirectionalLight(0x7fb0ff, 1.2), flash = new THREE.PointLight(0xffffff, 0, 90, 1.6); sun.castShadow = true; sun.shadow.mapSize.set(tier.shadow, tier.shadow); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 220 }); scene.add(sun, sun.target, rimL, rimL.target, flash);
const mirror = L.createMirror(renderer, tier.mirror), hangarG = new THREE.Group(), cityG = new THREE.Group(); scene.add(hangarG, cityG); cityG.visible = false;
const show = createShow({ sfx: (n) => audio.play({ card: "card", type: "type", ui: "ui", unlock: "unlock", mission: "mission" }[n] || n, n === "type" ? 0.35 : 0.8, 0, 1) }); hud.talk = (w, t, d) => show.talk(w, t, { dur: d }); hud.talkClear = () => show.clearTalk();
let H, planets, water, floorGloss, ripples, rig, anim, fx, G, sky, envs = {}, wx, U = UNITS[0], K, far = null, shop, run = { ch: null, sea: false, stage: 0, tries: 0 }, mode = "load", time = 0, cine = null, sceneName = "hangar", paint = PAINTS[0], quality, prScale = 1, paused = false;

// ———————————————— 载入 ————————————————
const BOOT = 8, gate = window.__gate, shell = (() => { try { return parent !== window && parent.__mechShell; } catch { return null; } })(); let done = 0, gated = 0; const tick = () => { done++; gate.p(Math.min(0.99, done / BOOT)); };
/** 载入完：门后先画几帧把着色器编好，然后停下等玩家点启动；点火、开门，镜头从远处推进机库 */
async function openGate() {
  if (TEST && !/[?&]gate/.test(location.search)) return gate.skip(); gated = 1; document.body.classList.add("gated");
  await gate.ready(); audio.unlock(); shell && shell.full(); audio.play("chargeup", 0.8); audio.play("alarm", 0.25);
  await gate.open((n) => { if (n === 1) return audio.play("boot", 0.9); gated = 0; orbit.yaw = 1.15; orbit.dist = 58; audio.play("door", 1); audio.play("steam", 0.8); audio.play("tide", 0.5); }); document.body.classList.remove("gated");
}
async function boot() {
  audio.preload(); const pm = (n) => loadModel(n, "assets/lan/", tick);
  const [wave, h, lan] = await Promise.all([L.tex("assets/level/wave.webp", { repeat: true, aniso: tier.aniso }, tick), L.loadHangar(W, tier, tick), pm(U.model)]);
  sky = createSky(W); scene.add(sky); H = h; hangarG.add(H.group); floorGloss = L.createFloorGloss(W, mirror, H.mats.FLOOR.uniforms.tMap.value); hangarG.add(floorGloss);
  models[U.model] = lan; rigs.lan = mkRig(lan); ({ rig, anim } = rigs.lan); rig.group.visible = true; ripples = L.createRipples(renderer);
  fx = createFX(scene, W, tier.particles); fx.light = flash; fx.ripples = ripples; water = L.createWater(W, mirror, wave, ripples); cityG.add(water); planets = createPlanets({ renderer, W, sky, water, tier, POI, low: tier.name === "low" || MOBILE }); cityG.add(planets.group); planets.space();
  applyPaint(savedPaint(U)); makeEnv(); wx = createWeather({ scene, W, fin, sky, sunL: sun, rimL, audio, tier, envs }); cockpit = createCockpit(envs.city); resize(); quality = autoQuality({ id: "mech", maxPR: Math.min(devicePixelRatio || 1, tier.pr), setPR: (p) => { prScale = p; resize(); }, setBloom: (b) => { P.bloomOn = b; fin.uBloom.value = b ? 0.5 : 0; } });
  G = createGame({ scene, camera, fx, rig, anim, unit: U, hud, audio, input, ripples, models, fin, sun, W, haptic: MOBILE, low: tier.name === "low" || MOBILE, finisher, onFail, onPhase });
  Object.assign(G, { I: input, bossIntro, music: (n) => audio.music(n), big: (a, b, s) => hud.big(a, b, s) }); G.props = createProps(W, G); G.hint = (t) => hud.hint(t); G.haz = createHazard(G, G.props); G.onClear = () => { G.props.clear(); G.haz.off(); hud.hint(null); }; G.ticks.push((dt) => G.haz.update(dt), (dt) => G.props.update(dt)); G.lamp = (m) => wx.lamp(m); G.kingIntro = kingIntro; K = makeKit(G, hud); G.prizeBy(K); G.onGear = gearUp; G.rivalIntro = rivalIntro; hud.thumb = (it) => shop.thumb(it); shop = createShop({ renderer, sfx: (n) => audio.play(n, 0.7), onChange: () => { G.regear(); refreshUI(); }, toast: (s) => hud.toast(s) }); G.regear(); useJet(); enterHangar(true); buildHangarUI(); openGate(); requestAnimationFrame(loop);
  far = createFar(W, tier.name === "low" || MOBILE, planets.rockM); far.group.visible = false; cityG.add(far.group);
  cityP = (async () => { const n = nextCh(); await usePlanet(n.planet, n.seed); cityReady = true; await needModels(n.foes); audio.preloadBattle(); })(); cityP.catch((e) => { console.error(e); });
  const want = store.get("unit", "lan"); if (want !== "lan" && UNITS.some((u) => u.id === want)) setUnit(want).catch(() => {});
}
const models = {}, rigs = {};
const mkRig = (m) => { const r = createRig(m, { physical: tier.physical, glow: 3.4 }); r.group.visible = false; scene.add(r.group); const a = createAnimator(r); if (m.name === "xluan2") { let wf = 1; const up = a.update; a.update = (dt, S) => { up(dt, S); wf += ((a.st.spread > 0.95 ? 0 : 1) - wf) * (1 - Math.exp(-dt * 5.5)); foldWings(r, wf); }; } return { rig: r, anim: a }; };
/** 换星球：生成地形和碰撞；同一时间只留一颗。seed 换了，石头的摆法就换 */
let planetJob = Promise.resolve(); const usePlanet = (id, seed = 0) => (planetJob = planetJob.catch(() => {}).then(() => swapPlanet(id, seed)));
async function swapPlanet(id, seed) { const q = await planets.load(id, seed); if (q !== planetNow) { planetNow = q; cityWorld = createWorld(id === "sea" ? [...q.cols, ...FAR_COLS] : q.cols); planetEnv(); } if (sceneName === "city") { G.world = cityWorld; planets.enter(); } return q; } let planetNow = null;
/** 飞行形态的模型：后台下载，没到之前先用简模顶着 */
const jetJob = {}; const needJet = (n) => models[n] || (jetJob[n] ||= loadModel(n, "assets/lan/").then((m) => (models[n] = m)).catch((e) => { delete jetJob[n]; console.warn(n, e); return null; }));
function useJet() { const id = U.id, n = U.jet, k = U.jetK; G.J.use(id, models[n] || null, savedPaint(U), tier.physical, k); if (!models[n]) needJet(n).then((m) => m && U.id === id && !G.J.on && G.J.use(id, m, savedPaint(U), tier.physical, k)); }
/** 手上的光剑和枪换成身上装备的样子 */
function gearUp() { const g = G.U.arms; if (!g || !rig) return; const a = outfit(rig, { blade: g.blade, gun: g.gun }); if (a.blade) fx.bladeCol.value.setRGB(...a.blade.col); else fx.bladeCol.value.copy(rig.glowColor); }
const RIV = { rival: ["xace", "xjet"], "rival.sui": ["xbi2", "xjet"], "rival.ting": ["xyuan", "xjet"] };
async function needModels(types = []) { const names = [...new Set(types.flatMap((t) => RIV[t] || (SPECS[t] ? [SPECS[t].model || t] : [])))].filter((n) => !models[n]); await Promise.all(names.map(async (n) => { models[n] = await loadModel(n, "assets/lan/"); })); }
/** 换机体：模型第一次用到时才下载 */
let unitJob = 0; async function setUnit(id) { const u = unit(id), job = ++unitJob; if (!rigs[id]) { const m = (models[u.model] ||= await loadModel(u.model, "assets/lan/")); rigs[id] ||= mkRig(m); } if (job !== unitJob) return; if (rig) rig.group.visible = false; U = u; ({ rig, anim } = rigs[id]); rig.group.visible = true; paintNext = null; paintK = 9; anim.reset(); G.setUnit(u, rig, anim); useJet(); applyPaint(savedPaint(u)); gearUp(); lights(sceneName); if (mode === "hangar") { G.pl.p.set(0, 0.18, 0); anim.st.power = 0.6; rig.setGlow(0.75); flare(); } refreshUI(); }
/** 机库亮相：翅膀展开，停一拍，收拢 */
let flT = 0; function flare() { clearTimeout(flT); G.S.spreadO = 1.1; flT = setTimeout(() => { if (mode === "hangar") G.S.spreadO = 0.5; }, 2200); }
const hallWorld = createWorld([]); hallWorld.floor = () => 0.18; let cityWorld = null, cityP, cityReady = false; const warmed = new Set();
function makeEnv() { // 环境反射：直接拍一张机库 / 天空
  const pg = new THREE.PMREMGenerator(renderer); const s = new THREE.Scene(); renderer.autoClear = true; s.add(H.group); H.group.position.y = -9; W.uCam.value.set(0, 0, 0); W.uFog.value.z = 0; H.uDoor.value = 0; envs.hangar = pg.fromScene(s, 0, 0.1, 200).texture; H.uDoor.value = 1; H.parts.doorL.visible = H.parts.doorR.visible = false; s.add(sky); envs.door = pg.fromScene(s, 0, 0.1, 200).texture; H.parts.doorL.visible = H.parts.doorR.visible = true; H.uDoor.value = 0; H.group.position.y = 0; hangarG.add(H.group);
  envs.city = envs.hangar; scene.add(sky); renderer.autoClear = false; pg.dispose();
}
/** 机体上的反光：换星球时重新拍一张那里的天空 */
let envRT = null; function planetEnv() { const pg = new THREE.PMREMGenerator(renderer), s2 = new THREE.Scene(), vis = sky.visible, c = sky.material.uniforms, d0 = c.uDisc.value, z0 = W.uSkyV.value.z; planets.enter(); renderer.autoClear = true; sky.visible = true; s2.add(sky); c.uDisc.value = 0.25; W.uSkyV.value.z = 1; const rt = pg.fromScene(s2, 0, 0.1, 200); envs.city = rt.texture; if (envRT) envRT.dispose(); envRT = rt; c.uDisc.value = d0; W.uSkyV.value.z = z0; sky.visible = vis; scene.add(sky); renderer.autoClear = false; pg.dispose(); if (sceneName !== "city") planets.space(); }
function resize() { const w = innerWidth, h = innerHeight; P.setSize(w, h, prScale); mirror.setSize(P.w, P.h); camera.aspect = w / h; camera.updateProjectionMatrix(); document.body.classList.toggle("port", w < h); if (cockpit) { cockpit.camera.aspect = w / h; cockpit.camera.fov = w < h ? 82 : 62; cockpit.camera.updateProjectionMatrix(); } }
addEventListener("resize", () => { if (rig) resize(); });

// ———————————————— 场景切换 ————————————————
function lights(name, k = 0) {
  if (name === "hangar") { sun.position.set(9, 34, 26); sun.target.position.set(0, 7, 0); sun.color.setRGB(0.92, 0.97, 1.0); sun.intensity = 2.6; rimL.position.set(-22, 16, -18); rimL.target.position.set(0, 9, 0); rimL.color.setRGB(0.50, 0.74, 1.0); rimL.intensity = 3.0; rig.shared.uRimCol.value.setRGB(0.55, 0.85, 1.3); fin.uExp.value = 0.92; fin.uCool.value = 0.8; }
  else { sun.color.setRGB(1.0, 0.60, 0.33); rimL.position.set(-0.5, 0.6, -0.8).multiplyScalar(60); rimL.color.setRGB(0.42, 0.60, 1.0); rimL.intensity = 1.3; rig.shared.uRimCol.value.setRGB(1.5, 0.82, 0.48); }
}
function useScene(n) { sceneName = n; if (n === "city") L.SUN.copy(planets.live.sunDir); hangarG.visible = n === "hangar"; cityG.visible = n === "city"; sky.visible = n === "city"; W.uSun.value.copy(L.SUN); W.uFog.value.z = n === "city" ? 1 : 0; scene.environment = envs[n]; G.world = n === "city" ? cityWorld : hallWorld; if (n === "city") planets.enter(); else planets.space(); fx.land = n === "city" ? planets.land : null; fx.onWater = n === "city"; fx.water = n === "city" && !fx.land ? L.WATER_Y : 0.05; lights(n); renderer.shadowMap.needsUpdate = true; W.uSunCol.value.setRGB(7.2, 3.35, 1.25); if (wx) { wx.on(n === "city"); if (n !== "city") { wx.off(); wx.lamp("off"); } } }

// ———————————————— 机库 ————————————————
const orbit = { yaw: 0.52, pitch: 0.06, dist: 34, tx: 0, ty: 9.6, tz: 0, ox: 0, gy: 0.52, gp: 0.06, gd: 34, g: [0, 9.6, 0], drag: null, spin: 0, ang: 0, off: -0.13 };
const VIEWS = { all: [0.46, -0.11, 43.8, [0, 9.2, 0]], head: [0.40, -0.10, 12.7, [0, 16.0, 0]], arm: [-0.95, 0.02, 19.1, [-2.2, 10.6, 2]], wing: [2.55, 0.16, 33.0, [0, 11.5, 0]], leg: [0.75, -0.02, 21.6, [0, 4.6, 0]] };
function setView(k) { const v = VIEWS[k]; orbit.gy = v[0]; orbit.gp = v[1]; orbit.gd = v[2]; orbit.g = v[3]; orbit.spin = 0; document.querySelectorAll("#views button").forEach((b) => b.classList.toggle("on", b.dataset.v === k)); }
function enterHangar(first) {
  mode = "hangar"; G.mode = "hangar"; G.clear(); G.R = 470; G.regear(); useScene("hangar"); cine = null; setCockpit(false); document.body.classList.remove("fp"); G.cam.fp = false; hud.view(false); hud.show(false); hud.sayClear(); bars(0); document.body.dataset.mode = "hangar"; input.enabled = false; input.release(); if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
  Object.assign(G.pl, { body: 0, dead: 0, hp: G.U.hp, grounded: true, aimT: 0, hurtT: 0, boost: false, dash: 0 }); G.pl.p.set(0, 0.18, 0); G.pl.v.set(0, 0, 0); anim.reset(); anim.st.power = 0.6; anim.stop(); H.uDoor.value = 0; H.uLamp.value = 1; doorK = armK = 0; parts(); fx.bladeOn = false; fx.bladeClear(); rig.setGlow(0.75); rig.shared.uScan.value = 999; Object.assign(fin.uSpeed, { value: 0 }); fin.uHurt.value = 0; fin.uMono.value = 0; G.cineSpeed = 0; G.S.power = 0; if (!first) { orbit.yaw = 1.4; orbit.dist = 46; } setView("all"); $("#more").hidden = true; $("#bMore").classList.remove("on"); document.body.classList.remove("moon"); hSel = 0; if (first && qs.get("lv")) { /* 从星际篇的星图过来：直接停在那一关 */ const c = LEVELS.find((q) => q.code === qs.get("lv")); if (c && chOpen(c.id)) hSel = c.id; const u = new URLSearchParams(location.search); u.delete("lv"); try { history.replaceState(history.state, "", location.pathname + (u.size ? "?" + u : "")); } catch {} } audio.music("hangar"); refreshUI(); comm(first ? 0 : 1); fade(1, first ? 1.2 : 0.7);
}
let doorK = 0, armK = 0; function parts() { const d = sm(doorK) * 15.4, a = sm(armK) * 9; H.parts.doorL.position.x = d; H.parts.doorR.position.x = -d; H.parts.armL.position.x = a; H.parts.armR.position.x = -a; H.uDoor.value = sm(doorK * 1.2); if (sceneName === "hangar") sky.visible = doorK > 0; }
const offG = () => { const c = document.body.classList; return c.contains("moon") ? 0.12 : c.contains("ov") ? 0.02 : -0.13; }; // 机体在画面里的左右位置：主页靠右，给左下的标题让地方
function hangarCam(dt) {
  if (!orbit.drag) { orbit.idle = (orbit.idle || 0) + dt; } if (orbit.idle > 6 && orbit.gd > 32) orbit.gy += dt * 0.045; const k = ex(dt, 3.6); orbit.yaw += (orbit.gy - orbit.yaw) * k; orbit.pitch += (orbit.gp - orbit.pitch) * k; orbit.dist += (orbit.gd - orbit.dist) * k; orbit.tx += (orbit.g[0] - orbit.tx) * k; orbit.ty += (orbit.g[1] - orbit.ty) * k; orbit.tz += (orbit.g[2] - orbit.tz) * k;
  const port = camera.aspect < 1; let d = orbit.dist * (port ? 1.25 : 1), cp = Math.cos(orbit.pitch); camera.fov = port ? 42 : 32; const x = Math.sin(orbit.yaw) * cp * d, z = Math.cos(orbit.yaw) * cp * d; const s = Math.min(1, 23 / Math.max(1, Math.abs(x)), (z > 0 ? 44 : 30) / Math.max(1, Math.abs(z))); camera.position.set(orbit.tx + x * s, clamp(orbit.ty + Math.sin(orbit.pitch) * d + 1, 1.2, 29), orbit.tz + z * s); camera.up.set(0, 1, 0); camera.lookAt(orbit.tx, orbit.ty, orbit.tz);
  if (port) camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.10, innerWidth, innerHeight); else camera.setViewOffset(innerWidth, innerHeight, innerWidth * (orbit.off += (offG() - orbit.off) * k), 0, innerWidth, innerHeight); camera.updateProjectionMatrix();
}
addEventListener("pointerdown", (e) => { audio.unlock(); if (mode === "hangar" && e.target === canvas) { orbit.drag = [e.clientX, e.clientY]; orbit.idle = 0; } });
addEventListener("pointermove", (e) => { if (!orbit.drag) return; const dx = e.clientX - orbit.drag[0], dy = e.clientY - orbit.drag[1]; orbit.drag = [e.clientX, e.clientY]; orbit.gy -= dx * 0.006; orbit.gp = clamp(orbit.gp + dy * 0.004, -0.22, 0.62); });
addEventListener("pointerup", () => (orbit.drag = null)); addEventListener("pointercancel", () => (orbit.drag = null));
canvas.addEventListener("wheel", (e) => { if (mode === "hangar") { orbit.gd = clamp(orbit.gd * (1 + e.deltaY * 0.0009), 11, 50); orbit.idle = 0; } }, { passive: true });
// ———— 存档 ————
const DIFF = deep([["巡航", 0.62, 1, 1.15, 0.7], ["标准", 1, 1.3, 1.5, 1], ["深渊", 1.35, 1.55, 1.85, 1.35]]); // 名称、受伤、敌人数量、出手频率、炮火
/** 三档难度；深渊档另加两条每日词缀 */
let stale = 0, staleN = 0; const staleTick = (dt) => { /* 一段任务拖太久：蚀越聚越多，下手越来越重（巡航没有；首领战不算） */ if (mode !== "play" || !run.ch || !diff || G.boss || G.rival) return; if (staleN !== run.stage + 1) { staleN = run.stage + 1; if (stale > 240) applyEasy(); stale = 0; } const o = stale; stale += dt; if (o < 240 && stale >= 240) { G.say("xi", "拖得太久了，附近的蚀都在往你那边聚。……快把目标办完！"); G.warn("蚀正在集结"); easy0 = G.easy; } if (stale > 240) G.easy = easy0 * Math.min(2.4, 1 + (stale - 240) / 60); }; let easy0 = 1; const applyEasy = () => { G.easy = easy0; };
const applyDiff = () => { const d = DIFF[diff], c = run.ch, M = G.mods; M.clear(); if (diff === 2 && c) for (const m of modsOf(c.id)) M.add(m.id); G.easy = d[1] * (M.has("glass") ? 1.35 : 1); G.mass = d[2] * (M.has("horde") ? 1.25 : 1); G.aggr = d[3]; G.gunK = d[4]; G.healK = [1, 0.4, 0.35][diff]; G.heavyK = c && diff ? [1.15, 1.3, 1.45, 1.65, 1.8, 1.85, 1.9][c.w - 1] : 1; stale = 0; staleN = 0; G.dealK = M.has("glass") ? 1.45 : 1; G.pace = (0.5 + 0.5 * U.speed) * [0.92, 1, 1.08][diff]; if (c) G.easy *= 1 + (c.w - 1) * 0.06; if (c) G.hard = (1.12 + (c.id - 1) * 0.03) * (diff === 2 ? 1.25 : 1) * (M.has("iron") ? 1.35 : 1); }; let diff = store.get("diff", 1); if (!DIFF[diff]) diff = 1;
/** 存档：camp2 = { open: 已开放到第几关, done: { 关卡号: { 难度: { rank, score } } } }。老存档（七章版）打到哪颗星球就开放到哪颗，从头玩新故事 */
const camp = readCamp;
const chRec = (id, t) => { const r = camp().done[id]; return r ? (t === undefined ? r[2] || r[1] || r[0] : r[t]) || null : null; }, chDone = (id) => !!camp().done[id], progress = () => { const S = camp(); return Math.min(35, Math.max(S.open || 1, ...Object.keys(S.done).map((k) => +k + 1), 1)); }, chOpen = (id) => id <= progress(), nextCh = () => LEVELS.find((c) => !chDone(c.id) && chOpen(c.id)) || LEVELS.find((c) => !chRec(c.id, 2) && deepOpen(c.w)) || LEVELS[34], allDone = () => chDone(35), deepOpen = (w) => { const r = camp().done[w * 5]; return !!(r && (r[1] || r[2])); }, anyDeep = () => WORLDS.some((w) => deepOpen(w.w)), lit = (w) => chDone(w * 5);
const paintsOf = (u) => (u.paint ? [{ ...u.paint, sub: tr("原厂涂装"), cost: 0 }, ...PAINTS.slice(1)] : PAINTS), savedPaint = (u) => { const L = paintsOf(u), id = store.get(u.id === "lan" ? "paint" : "paint." + u.id, L[0].id); return L.find((p) => p.id === id && owned(p)) || L[0]; };
const owned = (p) => !p.cost || store.get("own", []).includes(p.id);
function applyPaint(p) { paint = p; rig.setPaint(p); fx && (fx.bladeCol.value.copy(rig.glowColor), fx.plumeCol.value.copy(rig.glowColor)); if (G && G.J) { G.J.body && G.J.body.setPaint(p); gearUp(); } G && G.S && store.set(U.id === "lan" ? "paint" : "paint." + U.id, p.id); }
let paintK = 9, paintNext = null;
function buildHangarUI() {
  const box = $("#paints");
  box.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const p = paintsOf(U).find((x) => x.id === b.dataset.p); if (!owned(p)) { if (AR.getStardust() < p.cost) { hud.toast(`星尘不够：「${p.name}」需要 ${p.cost}，出击可以赚星尘`); audio.play("empty", 0.6); return; } AR.spendStardust(p.cost); store.set("own", [...store.get("own", []), p.id]); audio.play("heal", 0.8); hud.toast(`已解锁涂装「${p.name}」`); } if (p !== paint && paintK > 1) { paintNext = p; paintK = 0; audio.play("servo", 0.5); } refreshUI(p); };
  $("#views").onclick = (e) => { const b = e.target.closest("button"); if (b) { setView(b.dataset.v); audio.play("ui", 0.6); } };
  $("#bGo").onclick = () => sortie(LEVELS[hubSel() - 1]); $("#wPrev").onclick = () => hubGo(-1); $("#wNext").onclick = () => hubGo(1); $("#comm").onclick = () => { audio.play("type", 0.4); comm(1); }; $("#track").onclick = (e) => { const b = e.target.closest("button"); if (!b || b.disabled) return; const id = +b.dataset.k; audio.play("ui", 0.6); if (id === hubSel()) return sortie(LEVELS[id - 1]); hubSet(id); }; $("#bMore").onclick = () => more($("#more").hidden); $("#moX").onclick = () => more(false); $("#bFree").onclick = () => launch({ sea: true }); $("#bShop").onclick = openShop; $("#bEnd").onclick = () => { if (!lit(1)) return hud.toast("点亮一号灯之后开放巡灯"); launch({ endless: true }); }; $("#bChap").onclick = () => pickChapter(); $("#bUnit").onclick = pickUnit; $("#bDiff").onclick = () => { diff = (diff + 1) % 3; if (diff === 2 && !anyDeep()) { diff = 0; hud.toast("用标准难度点亮一盏灯，就能开放深渊"); } store.set("diff", diff); audio.play("ui", 0.7); refreshUI(); }; $("#bSkip").onclick = () => (skipOut ? skipOut() : cine && cine.skip && cine.skip());
  $("#bLang").textContent = JA ? "中文" : "日本語"; $("#bLang").lang = JA ? "zh" : "ja"; if (shell) try { parent.document.title = document.title; } catch {} if (shell) document.querySelectorAll("a.back:not(#aSpace)").forEach((a) => (a.onclick = (e) => { e.preventDefault(); shell.home(); })); $("#bLang").onclick = () => setLang(JA ? "zh" : "ja"); $("#bMute").onclick = () => { audio.unlock(); audio.setMuted(!audio.muted); refreshUI(); }; $("#bPause").onclick = () => pause(true); $("#pGo").onclick = () => pause(false); $("#pQuit").onclick = () => { pause(false); if (run.sea && mode === "play") return result(true); G.loot.flush(); toHangar(); }; $("#pRe").onclick = () => { pause(false); again(run.stage); }; refreshUI();
}
let uiUnit = null; const hex = (n) => "#" + n.toString(16).padStart(6, "0");
function refreshUI(sel = paint) {
  $("#dustN").textContent = AR.getStardust(); $("#shP").textContent = gear.totalPower(); $("#bShop").classList.toggle("nw", gear._state().found > store.get("bagSeen", 0)); const PL = paintsOf(U);
  if (uiUnit !== U.id) { uiUnit = U.id; $("#paints").innerHTML = PL.map((p) => `<button data-p="${p.id}" aria-label="${tr("涂装")}：${p.name}"><i style="--a:${hex(p.A)};--b:${hex(p.A2)};--c:${hex(p.C)};--g:${hex(p.G)}"></i><b>${p.name}</b><em></em></button>`).join(""); $("#uPilot").textContent = `${U.pilot.name} · ${U.name}`; $("#crewF").replaceChildren(makePortrait(U.pilot.id, { size: "100%", crop: "face" })); }
  document.querySelectorAll("#paints button").forEach((b) => { const p = PL.find((x) => x.id === b.dataset.p); b.classList.toggle("on", p.id === sel.id); b.classList.toggle("lk", !owned(p)); b.querySelector("em").textContent = owned(p) ? p.sub : `✦ ${p.cost}`; });
  $("#bMute").classList.toggle("off", audio.muted); hubTitle(); $("#chSub").textContent = tr(`点亮 ${WORLDS.filter((w) => lit(w.w)).length} / 7`); $("#best").textContent = tr(lit(1) ? (store.get("night", 0) ? `最高 ${store.get("night", 0)} 波` : "无尽模式") : "点亮一号灯后开放"); $("#bEnd").classList.toggle("off", !lit(1)); $("#diff").textContent = DIFF[diff][0];
}
/** 主页左下：当前星球的五关。默认停在下一关，玩家可以点别的 */
let hSel = 0, cI = 0; const hubSel = () => (hSel && chOpen(hSel) ? hSel : nextCh().id);
function hubSet(id) { hSel = id; if (WORLDS[LEVELS[id - 1].w - 1].id !== hubSet.w) cI = 0; hubTitle(); comm(0); }
function hubGo(d) { const w = LEVELS[hubSel() - 1].w + d; if (w < 1 || w > 7 || !chOpen((w - 1) * 5 + 1)) return; audio.play("ui", 0.6); const L = LEVELS.filter((c) => c.w === w); hubSet((L.find((c) => !chDone(c.id) && chOpen(c.id)) || L[0]).id); }
function hubTitle() {
  const c = LEVELS[hubSel() - 1], W = WORLDS[c.w - 1]; $("#wN").textContent = `${W.name} · ${W.lamp}`; $("#wPrev").disabled = c.w < 2; $("#wNext").disabled = c.w > 6 || !chOpen(c.w * 5 + 1); $("#lvT").textContent = c.title; $("#lvP").textContent = [c.type, c.place].join("　"); $("#goSub").textContent = `${c.code}　${c.title}`;
  $("#track").innerHTML = html(LEVELS.filter((x) => x.w === c.w).map((x) => { const o = chOpen(x.id), k = chRec(x.id); return `<li><button data-k="${x.id}" class="${k ? "ok" : ""}${x.boss ? " bs" : ""}${x.id === c.id ? " on" : ""}"${o ? "" : " disabled"}><i>${(k && k.rank) || x.k}</i><span>${o ? x.title : "未开放"}</span></button></li>`; }).join(""));
}
function comm(d = 0) { const L = HUBSAY[allDone() ? 7 : LEVELS[hubSel() - 1].w - 1].filter((x) => x[0] !== U.pilot.id); cI = (cI + d) % L.length; const [w, t] = L[cI], el = $("#comm"), C = CAST[w]; el.querySelector("i").replaceChildren(makePortrait(w, { size: "100%", crop: "face" })); el.querySelector("b").textContent = C.name; el.style.setProperty("--w", C.ac); el.querySelector("em").textContent = t; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); }
function more(on) { $("#more").hidden = !on; $("#bMore").classList.toggle("on", on); document.body.classList.toggle("moon", on); audio.play("ui", 0.6); if (!on) setView("all"); }
async function openShop() { if (mode !== "hangar" || show.busy || shop.busy) return; audio.unlock(); overlay(true); if (paintNext) { applyPaint(paintNext); paintNext = null; paintK = 9; rig.shared.uScan.value = 999; } setView("all"); await shop.open({}); store.set("bagSeen", gear._state().found); overlay(false); refreshUI(); }
// ———— 选机体 / 选章节 / 简报 ————
const unitCard = (u) => ({ ...u, en: u.latin, locked: false, lockHint: "" });
const overlay = (b) => { document.body.classList.toggle("ov", b); orbit.idle = 0; };
async function pickUnit() {
  if (mode !== "hangar" || show.busy) return false; audio.unlock(); overlay(true); setView("all"); const was = U.id; const r = await show.select({ units: UNITS.map(unitCard), current: U.id, onPreview: (id) => { audio.play("servo", 0.6); setUnit(id).then(() => { rig.shared.uScan.value = -0.5; scanK = 0; }).catch(() => hud.toast("网络不太顺，机体没有载入成功")); } }); overlay(false);
  if (r) { await setUnit(r.id); store.set("unit", r.id); return true; } if (U.id !== was) await setUnit(was); return false;
}
let scanK = 9;
/** 星图：选星球 → 选关卡 → 简报 */
let smap = null; const mapData = () => mapOf(LEVELS, WORLDS);
async function pickChapter(id) { if (mode !== "hangar" || show.busy) return; audio.unlock(); overlay(true); smap ||= createStarmap({ sfx: (n) => audio.play(n, 0.6), t: tr }); const r = await smap.open({ ...mapData(), focus: id }); overlay(false); if (r && r.level) sortie(LEVELS[r.level - 1]); else if (r && r.act) location.href = `space/?act=${r.act}&at=${r.go}`; }
async function sortie(c) {
  if (mode !== "hangar" || show.busy) return; audio.unlock(); needModels(c.foes).catch(() => {}); overlay(true);
  if (!store.get("met", 0)) { store.set("met", 1); await show.logo({ dur: 3.2 }); }
  const ul = UNLOCKS.find((u) => u.k === c.unlock), W = WORLDS[c.w - 1], deepOK = deepOpen(c.w); if (diff === 2 && !deepOK) diff = 1;
  const r = await show.brief({ no: `${W.name}　${c.code}`, title: c.title, en: c.en, place: c.place, time: c.time, text: c.text, goals: c.goals, threat: c.threat, unit: U, pilot: U.pilot, unlock: ul && c.id >= progress() ? ul : null, best: chRec(c.id), type: c.type, haz: W.haz, tip: (Object.values(HAZ).find((h) => h[0] === W.haz) || [])[1], planet: c.planet, tiers: DIFF.map((d, i) => ({ name: d[0], rank: (chRec(c.id, i) || {}).rank || "", locked: i === 2 && !deepOK })), tier: diff, onTier: (i) => { diff = i; store.set("diff", diff); audio.play("ui", 0.7); refreshUI(); }, mods: modsOf(c.id) });
  overlay(false); if (r === "go") launch({ ch: c }); else if (r === "map") pickChapter(c.id);
}

// ———————————————— 镜头脚本 ————————————————
const bars = (k) => { bars.g = k; }; bars.v = 0; bars.g = 0; let fadeG = 1, fadeS = 1; const fade = (to, d = 0.5, from) => { if (from !== undefined) fin.uFade.value = from; fadeG = to; fadeS = 1 / Math.max(0.01, d); };
const whiteout = (a, d) => { fin.uFlash.value.set(1, 0.97, 0.92, a); wo = d; }; let wo = 1;
/** shots: [{d, at(t01,t,dt), in()}] */
function play(shots, onEnd, skip) { let i = 0, t = 0; const c = { next() { i++; t = 0; if (i >= shots.length) { if (cine === c) cine = null; onEnd && onEnd(); } else shots[i].in && shots[i].in(); }, tick(dt) { const s = shots[i]; t += dt; s.at && s.at(Math.min(1, t / s.d), t, dt); if (s.end ? s.end() || t > s.d * 3 : t >= s.d) c.next(); }, skip: skip ? () => { cine = null; skip(); } : null }; cine = c; NEAR.value = 0; camera.clearViewOffset(); $("#bSkip").classList.toggle("on", !!skip); shots[0].in && shots[0].in(); return c; }
const cam = (p, l, fov, roll = 0) => { camera.up.set(0, 1, 0); camera.position.set(...p); camera.lookAt(...l); if (roll) camera.rotateZ(roll); camera.fov = camera.aspect < 1 ? Math.min(95, fov * 1.5) : fov; G.applyShake(0.016, camera); camera.updateProjectionMatrix(); };
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const line = (id, s) => { const e = $("#boot"); if (s === null) { e.classList.remove("on"); e.innerHTML = ""; return; } e.classList.add("on"); const d = document.createElement("div"); d.innerHTML = html(">" + s + "<").slice(1, -1); e.append(d); while (e.children.length > 7) e.firstChild.remove(); };

async function launch(o) {
  const go0 = () => drop(o);
  if (mode !== "hangar") return; audio.unlock(); mode = "cine"; document.body.dataset.mode = "cine"; if (paintNext) { applyPaint(paintNext); paintNext = null; } bars(1); audio.play("ui", 0.8); input.enabled = false; const go = () => { line(0, null); go0(); };
  const S = G.S; let q = 0; const once = (n, f) => { if (q < n) { q = n; f(); } };
  play([
    { d: 2.3, in: () => { audio.duck(0.45); anim.st.power = 0; rig.setGlow(0); H.uLamp.value = 1; audio.play("alarm", 0.4); }, at: (k, t) => { H.uLamp.value = lerp(1, 0.28, sm(t / 0.5)); const e = sm((t - 0.9) / 0.5); rig.setGlow(e * (0.8 + 0.5 * (Math.sin(t * 60) > 0 && t < 1.5 ? 0.6 : 0))); if (t > 0.9) once(1, () => { audio.play("boot", 0.9); line(0, `${U.code}「${U.name}」<b>主反应炉 点火</b>`); }); if (t > 1.5) once(2, () => { line(0, "神经链接 <b>98.7%</b>"); G.shake(0.25); }); anim.st.power = sm((t - 1.0) / 1.0); cam(mix3([2.6, 15.0, 8.2], [1.2, 16.0, 6.0], sm(k)), [0, 16.0, 0.6], 30, -0.05); } },
    { d: 3.0, in: () => { setCockpit(true); cockK = 0; audio.play("clamp", 0.7); G.shake(0.3); }, at: (k, t) => { cockK = sm(t / 1.6); if (t > 0.5) once(3, () => line(0, "姿态平衡 <b>正常</b>　变形机构 <b>就绪</b>")); if (t > 1.1) once(4, () => { line(0, "机库闸门 <b>开启</b>"); audio.play("door", 0.9); }); doorK = Math.max(doorK, clamp((t - 1.2) / 3.6, 0, 1)); parts(); if (t > 1.6) scene.environment = envs.door; cam([0, 13.4, 3.2], [0.0, 13.0 + Math.sin(t) * 0.1, 40], 62); } },
    { d: 2.6, in: () => { setCockpit(false); audio.play("clamp", 1); G.shake(0.6); fx.dust(new V(8, 1, -5), 1); fx.dust(new V(-8, 1, -5), 1); }, at: (k, t, dt) => { armK = clamp(t / 1.2, 0, 1); doorK = Math.min(1, doorK + dt / 3.0); parts(); anim.st.power = 1; if (t > 0.7) once(5, () => line(0, "固定臂 <b>已解除</b>　轨道 <b>畅通</b>")); S.spread = undefined; sun.position.lerp(new V(5, 13, 34), ex(dt, 1.4)); sun.color.lerp(new THREE.Color(0.80, 0.92, 1), ex(dt, 1.4)); sun.intensity = lerp(2.6, 6.5, sm(doorK)); H.uLamp.value = lerp(0.28, 0.5, k); cam(mix3([-14, 2.0, 20], [-9, 1.7, 25], sm(k)), [0, lerp(9.2, 10.4, k), 0], 50, 0.05); } },
    { d: 2.4, in: () => { audio.play("tide", 0.8); line(0, "弹射倒计时 <b>3 — 2 — 1</b>"); S.spreadO = 0.95; }, at: (k, t) => { S.crouch = sm(t / 1.2); plumeK = sm((t - 0.6) / 1.4) * 1.1; G.shake(0.12 + k * 0.25); if (t > 1.2 && Math.random() < 0.5) fx.dust(new V((Math.random() - 0.5) * 8, 0.5, -6 - Math.random() * 6), 0.8); cam(mix3([-3.4, 2.4, -20], [1.4, 3.2, -23], sm(k)), [0, 10.6, 14], 54, 0.03); } },
    { d: 1.25, in: () => { audio.play("launch", 1); line(0, `<b>「${U.name}」，出击！</b>`); S.boostO = 1; whiteout(0.35, 3); G.cineSpeed = 0.8; P0 = 0; fin.uRadial.value = 1; G.shake(1); }, at: (k, t, dt) => { P0 += dt * (20 + t * 150); G.pl.p.z = P0; plumeK = 1.35; cam([lerp(-4.5, -3.0, k), lerp(3.4, 6, k), G.pl.p.z - lerp(17, 22, k)], [0, 10.5, G.pl.p.z + 12], lerp(56, 88, k * k), -0.08 * k); if (t > 0.75) fin.uFlash.value.set(1, 0.95, 0.86, sm((t - 0.75) / 0.45)); } },
  ], go, go);
}
let P0 = 0, plumeK = 0, cockpit = null, cockK = 1;
const wait = (b, pid) => { const e = $("#wait"); if (b && pid) e.style.backgroundImage = `linear-gradient(rgba(3, 7, 12, .72), rgba(3, 7, 12, .84)), url("assets/planet/${pid}.webp")`; e.classList.toggle("on", !!b); }, ENDLESS = ["jelly", "crab", "urchin", "ray", "limu", "boss", "wing", "rival"], SEA = ["jelly", "crab", "urchin", "ray", "limu", "pylon", "wing", "rival", "rival.sui", "rival.ting"];
async function needCity(types = [], planet = "sea", seed = 0) { try { wait(true, planet); if (!cityReady) await cityP.catch(() => {}); await usePlanet(planet, seed); cityReady = true; await needModels(types); wait(false); return true; } catch (e) { console.error(e); wait(false); hud.toast("网络不太顺，战区没有载入成功，请重试"); return false; } }
const cineIn = () => { G.J.off(); hud.clear(); mode = "cine"; document.body.dataset.mode = "cine"; G.mode = "cine"; hud.show(false); bars(1); input.release(); input.enabled = false; G.cam.fp = false; hud.view(false); setCockpit(false); G.pl.boost = false; };
const cineOut = () => { bars(0); $("#bSkip").classList.remove("on"); G.cineSpeed = 0; plumeK = 0; G.S.dive = 0; mode = "play"; document.body.dataset.mode = "play"; G.mode = "play"; hud.show(true); input.enabled = true; input.release(); };
const near = (T, d) => { const p = G.pl.p, l = Math.hypot(T.x - p.x, T.z - p.z) || 1; return [(T.x - p.x) / l, (T.z - p.z) / l, l, d]; };

/** 水冠：一圈向外张开的水墙，慢动作里悬在半空，然后落成雨 */
function crown(p, r, k, open) { const n = Math.round(130 * tier.particles); for (let i = 0; i < n; i++) { const a = open + 0.85 + Math.random() * (6.283 - 1.7), u = Math.random(), s = 0.75 + Math.random() * 0.5, h = (16 + u * 34) * k, o = (9 + (1 - u) * 15) * k * s; fx.emit(p.x + Math.cos(a) * r * s, 1 + u * 2, p.z + Math.sin(a) * r * s, Math.cos(a) * o, h * s, Math.sin(a) * o, 1.5 + u * 0.9, 0.9 + (1 - u) * 1.2, 1.8 + (1 - u) * 2.8, 3, 1, 1, 1, { grav: 34, drag: 0.35 }); } }
/** 巡灯：每次换一颗去过的星球 */
function pickPlanet() { const L = WORLDS.filter((w) => lit(w.w)).map((w) => w.id), q = L.filter((p) => p !== lastPlanet); return (lastPlanet = (q.length ? q : L.length ? L : ["sea"])[Math.floor(Math.random() * (q.length || L.length || 1))]); } let lastPlanet = "";
/** 空降：头朝下俯冲 → 翻身收势 → 双脚踩水滑行 → 起身举枪。o = {ch, stage} | {sea} | {endless} */
async function drop(o) {
  mode = "wait"; const me = (run = { stage: 0, tries: 0, ...o }), c = me.ch, first = !!c && !me.stage; line(0, null); $("#bSkip").classList.remove("on"); fin.uFlash.value.set(1, 0.95, 0.86, 1); wo = 0; hud.sayClear();
  if (me.ev === undefined) me.ev = c ? pickEvent(c, me.want) : null; const types = c ? [...c.foes, ...(me.ev ? me.ev.need : [])] : me.endless ? ENDLESS : SEA, card = first && !me.tries ? show.card({ no: `${WORLDS[c.w - 1].name}　${c.code}`, title: c.title, en: c.en, sub: `${c.type} · ${c.place} · ${c.time}`, img: c.planet, dur: 3.0 }) : null;
  const pid = (me.planet ||= c ? c.planet : me.sea ? "sea" : pickPlanet()), ok = await needCity(types, pid, (me.seed ??= me.endless ? 1 + Math.floor(Math.random() * 60) : c ? c.seed : 0)); if (run !== me) return; if (!ok) { toHangar(); return; }
  setCockpit(false); G.clear(); useScene("city"); wx.set(pid); wx.lamp((c ? lit(c.w) && !c.boss : me.sea ? lit(1) : true) ? "spin" : "off"); anim.reset(); anim.st.power = 1; Object.assign(G.S, { power: 1, boostO: 0, spreadO: 0, crouch: 0, dive: 1 }); plumeK = 0; rig.setGlow(1); H.uLamp.value = 1; armK = doorK = 0; parts(); audio.duck(1); audio.music(c ? c.music : "battle");
  const [sx, sz, yaw] = c ? c.start : [0, -62, 0], O = new V(sx, 0, sz); G.world.push(O, 7, 2); const fw = new V(Math.sin(yaw), 0, Math.cos(yaw)), sd = new V(Math.cos(yaw), 0, -Math.sin(yaw)), at = (a, s, y) => [O.x + fw.x * a + sd.x * s, y, O.z + fw.z * a + sd.z * s], p = G.pl;
  Object.assign(p, { grounded: false, body: yaw, dead: 0, hp: G.U.hp, aimT: 0 }); const put = (a, y, vf, vy) => { p.p.set(...at(a, 0, y)); p.v.set(fw.x * vf, vy, fw.z * vf); p.grounded = false; }; put(-50, 175, 22, -60); G.cam.yaw = yaw; G.cam.pitch = -0.05; G.cam.tp = null; G.cam.d2 = undefined; G.sunVis = 1;
  const cold = types.filter((t) => !warmed.has(t)); if (cold.length) { cold.forEach((t) => warmed.add(t)); G.warm(types); render(0.016); G.clear(); }
  if (!warmed.has("gl")) { warmed.add("gl"); const w = armSample(); scene.add(w); warmThumbs(renderer, gear.SLOTS.map((q) => q.id)); try { await Promise.race([renderer.compileAsync(scene, camera), new Promise((ok) => setTimeout(ok, 6000))]); } catch (e) { console.warn(e); } scene.remove(w); w.traverse((q) => q.geometry && q.geometry.dispose()); if (run !== me) return; fin.uFlash.value.set(1, 0.95, 0.86, 1); }
  if (card) await card; if (run !== me) return; wo = 2.2; mode = "cine"; document.body.dataset.mode = "cine"; if (!me.tries) hud.tutReset(); bars(1); let landed = false, q = 0; const once = (n, f) => { if (q < n) { q = n; f(); } }, st = anim.st, done = () => { G.S.dive = 0; G.S.boostO = 0; begin(me); };
  const hit = () => { landed = true; G.S.dive = 0; p.v.set(0, 0, 0); G.S.boostO = 1; anim.play("touch"); Object.assign(st, { lnd: 0, vdy: 0, dy: -1.6, air: 0.2 }); st.mt = 0.02; st.mw = 1; G.shake(1.6); G.sfx("slam", null, 1); G.sfx("boom2", null, 0.7); fx.splash(new V(p.p.x - fw.x * 7, 0, p.p.z - fw.z * 7), 1.9); G.wave(p.p, 80, 70, 0); fx.ball(new V(p.p.x, 1.5, p.p.z), 4, 40, 0.5, G.pc(0.8), 0.8, 0.05); fx.ripples.drop(p.p.x, p.p.z, 7, -1.1); G.S.spreadO = 1.25; crown(p.p, 10, 1.1, Math.atan2(fw.z * 19 + sd.z * 8, fw.x * 19 + sd.x * 8)); };
  const slide = () => { const v = 26 * Math.max(0, 1 - st.mt / 0.75); p.v.set(fw.x * v, 0, fw.z * v); plumeK = v > 2 ? 0.7 : 0; G.S.boostO = v > 1 ? 1 : 0; if (v > 6) for (const s of ["L", "R"]) { rig.bones["foot." + s].getWorldPosition(sp); fx.spray(sp, -fw.x * v * 1.4, -fw.z * v * 1.4, v / 18); } };
  const A = { d: 1.75, in: () => { G.S.dive = 1; Object.assign(st, { dv: 1, air: 1, pitch: 1.05, vpitch: 0 }); G.cineSpeed = 0.7; G.sfx("launch", null, 0.5); }, at: (k) => { p.v.set(fw.x * 22, -60, fw.z * 22); p.body = yaw; plumeK = 0.3; const y = p.p.y, b = [p.p.x, y + 8, p.p.z], u = lerp(27, 21, k), v = lerp(8, -18, k); cam([b[0] + fw.x * u + sd.x * v, y + lerp(-8, 9, sm(k)), b[2] + fw.z * u + sd.z * v], [b[0] + fw.x * 3, b[1] + 1, b[2] + fw.z * 3], lerp(64, 56, k), lerp(0.24, -0.10, k)); } };
  play([
    ...(me.stage || me.tries ? [] : [A]),
    { d: 0.9, in: () => { put(-27, 66, 21, -80); G.S.dive = 2; G.cineSpeed = 0; G.sfx("whoosh", null, 1); }, end: () => landed, at: () => { plumeK = p.p.y < 34 && !p.grounded ? 1.3 : 0.2; if (!p.grounded) p.v.set(fw.x * 21, -80, fw.z * 21); if (p.grounded && !landed) hit(); cam(at(17, 8, 2.3), [p.p.x, Math.max(5, p.p.y * 0.8 + 3), p.p.z], 60, 0.09); } },
    { d: 1.6, end: () => st.mt > 0.70, at: (k, t) => { slide(); if (st.mt > 0.10) once(0.5, () => { G.slow(0.16, 0.5); fin.uImpact.value = 1; }); const e = out(t / 1.4); cam([p.p.x + fw.x * lerp(20, 15, e) + sd.x * lerp(9, 6.5, e), lerp(2.2, 3.0, e), p.p.z + fw.z * lerp(20, 15, e) + sd.z * lerp(9, 6.5, e)], [p.p.x + sd.x * 0.8, 7.2, p.p.z + sd.z * 0.8], lerp(60, 52, e), 0.09 - e * 0.05); } },
    { d: 0.75, end: () => st.mt > 1.30, at: (k, t) => { slide(); once(1, () => { G.sfx("boot", null, 0.7); G.shake(0.25); fin.uCA.value = 1; }); rig.setGlow(1 + 2.4 * Math.exp(-t * 5)); rig.bones.head.getWorldPosition(sp); cam([sp.x + fw.x * lerp(10, 8.6, k) + sd.x * lerp(4.2, 3.0, k), sp.y - 1.6, sp.z + fw.z * lerp(10, 8.6, k) + sd.z * lerp(4.2, 3.0, k)], [sp.x, sp.y + 0.1, sp.z], 44, -0.05); } },
    { d: 1.7, in: () => { rig.setGlow(1); hud.big(`${U.name} · ${U.code}`, me.sea ? "自由漫游" : me.endless ? "巡灯" : c.goals[Math.min(me.stage, c.goals.length - 1)]); G.sfx("servo", null, 0.7); G.S.spreadO = 1; }, at: (k, t) => { slide(); const u = sm(k), a = lerp(0.55, 3.0, u), r = lerp(20, 29, u); cam([p.p.x + (fw.x * Math.cos(a) + sd.x * Math.sin(a)) * r, lerp(4.5, 14.5, u), p.p.z + (fw.z * Math.cos(a) + sd.z * Math.sin(a)) * r], [p.p.x + fw.x * 6 * u, lerp(9, 13, u), p.p.z + fw.z * 6 * u], lerp(48, 54, u)); } },
  ], done, () => { p.p.copy(O); p.v.set(0, 0, 0); p.grounded = true; anim.stop(); anim.reset(); G.S.boostO = 0; rig.setGlow(1); done(); });
}
function begin(o) {
  bars(0); $("#bSkip").classList.remove("on"); G.cineSpeed = 0; plumeK = 0; mode = "play"; document.body.dataset.mode = "play"; hud.show(true); hud.lock(G.lockOn); input.enabled = true; input.release(); G.cam.dist = 30; G.S.spreadO = 0; const c = o.ch;
  G.chap = c ? c.id : 36; G.hard = 1; G.needAssets = 0; applyDiff(); G.unlock = new Set(c ? UNLOCKS.filter((u) => u.ch <= Math.max(c.id, progress())).map((u) => u.k) : UNLOCKS.map((u) => u.k));
  G.R = o.sea ? 2150 : 470; const lv = (G.loot.lv = c ? c.w + (c.k > 3 ? 1 : 0) + diff * 2 : o.sea ? 2 + WORLDS.filter((w) => lit(w.w)).length + diff * 2 : 3 + diff * 2); G.loot.luck = [1, 1.2, 1.5][diff]; gear.seen(lv);
  G.start(false, c ? () => story(c, o.stage) : o.sea ? () => openSea(K) : () => endless(K)); if (o.snap) Object.assign(G, o.snap); if (c && c.maw) mawOn(); if (c && c.id === 1 && !o.stage) K.tut("move"); if (G.mods.size) hud.toast([...G.mods].map((m) => MODS.find((q) => q.id === m).name).join(" · "), 3);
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
  const y0 = -30; b.p.y = y0; const end = back(() => { b.p.y = 0; b.set("stalk"); b.cd = 1.8; if (!opt.name) G.say("xi", "开矿用的工程机，比长明号还老。……它在朝灯走！"); });
  play([
    { d: 2.6, in: () => { G.sfx("bigstep", null, 1); audio.duck(0.6); }, at: (k, t) => { b.p.y = lerp(y0, -9, sm(k)); G.shake(0.25); if (Math.random() < 0.7) { const a = Math.random() * 6.28, r = 6 + Math.random() * 9; fx.splash(new V(b.p.x + Math.cos(a) * r, 0, b.p.z + Math.sin(a) * r), 1 + Math.random()); } if (t > 1.2) once(1, () => G.sfx("bigstep", null, 1)); cam(pt(30, 13, 3.2), [b.p.x, lerp(4, 12, k), b.p.z], 50, 0.05); } },
    { d: 2.6, in: () => { G.sfx("spin", null, 1); }, at: (k, t) => { b.p.y = lerp(-9, 0, out(k * 1.6)); G.shake(0.2); if (Math.random() < 0.4) { const a = Math.random() * 6.28; fx.splash(new V(b.p.x + Math.cos(a) * 12, 0, b.p.z + Math.sin(a) * 12), 1.4); } if (t > 0.9) once(2, () => { b.set("roar"); }); cam(pt(lerp(24, 30, k), lerp(-17, -12, k), 5), [b.p.x, 17, b.p.z], lerp(58, 52, k), -0.08); } },
    { d: 2.0, in: () => { hud.big(nm, "EXCAVATOR · 段铁山的老大"); audio.duck(1); }, at: (k) => { G.shake(0.12); cam(pt(lerp(52, 47, k), 5, 11), [b.p.x, 15, b.p.z], 44); } },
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
  const lit = () => { wx.lamp("pin"); b.pin && b.pin(true); }, end = () => { lit(); cineOut(); audio.duck(1); pl.hp = pl.max; pl.tide = 100; pl.awake = 30; G.cam.yaw = Math.atan2(b.p.x - pl.p.x, b.p.z - pl.p.z); G.cam.pitch = 0.08; hud.boss(b); hud.goal("灯亮了", "它动不了了。最后一击，交给你"); hud.toast("潮心共鸣：装甲修复 · 潮涌全满", 3); G.say(U.pilot.id, U.pilot.id === "zhi" ? "灯会亮的。我说的。" : U.pilot.id === "ran" ? "全船的人都摸黑看着呢，砸下去！" : "……好亮。那就，快一点结束吧。"); };
  play([
    { d: 3.6, in: () => G.say("shi", "……还差……一颗……给我……", 2.2), at: (k, t) => { G.shake(0.2); if (t > 2.0) once(1, () => G.say("deng", "长明号，全舰断电。甲板灯也关。……关灯。", 3.2)); cam([M[0] + lerp(-120, -96, k), 14, M[1] + 150], [b.p.x, 46, b.p.z], 56, 0.05); } },
    { d: 3.4, at: (k, t) => { cam([Lp[0] + lerp(46, 38, k), 9, Lp[2] - lerp(78, 62, k)], [Lp[0], lerp(34, 50, sm(k)), Lp[2]], 48); if (t > 1.5) once(2, () => { G.sfx("lamp", null, 1.2); G.say("deng", "四十年没灭过。……借给它亮一回。", 2.6); }); if (t > 2.5) once(3, () => { wx.lamp("pin"); whiteout(0.85, 1.6); G.shake(0.5); }); } },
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
  p.inv = 99; G.slow(0.25, 0.5); fin.uImpact.value = 1; G.sfx("break", null, 1); const end = () => { bars(0); $("#bSkip").classList.remove("on"); if (b.on) b.gone(); b.gone_ = true; G.cineSpeed = 0; plumeK = 0; anim.stop(); p.v.set(0, 0, 0); p.inv = 1.5; cineOut(); hud.boss(null); };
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
const endPlay = (m) => { G.loot.flush(); G.J.off(); mode = m; document.body.dataset.mode = m; G.mode = m; G.cam.fp = false; G.cam.fp_ = 0; hud.view(false); setCockpit(false); hud.show(false); input.enabled = false; input.release(); if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock(); resT = 0; };
/** 本章收尾：绕着机体转一圈，把话说完，再结算 */
function outro() {
  const c = run.ch, L = c.after || []; if (c.final) { finale(); return; } endPlay("result"); bars(1); hud.sayClear(); G.sfx("clear", null, 0.9); audio.music("calm"); if (!L.length) { bars(0); result(true); return; } let t = 1.2; const me = run; L.forEach(([w, s], i) => { setTimeout(() => run === me && G.say(w, s, 1.6 + s.length * 0.1), t * 1000); t += 1.9 + s.length * 0.1; }); outT = setTimeout(() => { if (run === me) { bars(0); result(true); } }, t * 1000 + 300); $("#bSkip").classList.add("on"); skipOut = () => { clearTimeout(outT); skipOut = null; bars(0); hud.sayClear(); result(true); };
}
let outT = 0, skipOut = null;
async function finale() { endPlay("result"); G.clear(); bars(1); hud.sayClear(); const me = run; endCam = true; wx.set("dawn", 9); wx.lamp("spin"); audio.music("dawn", 3); saveWin(true); await show.ending({ lines: ENDING.lines, credits: ENDING.credits, final: ENDING.final }); endCam = false; bars(0); if (run === me) result(true); }
let endCam = false, lastWin = null;
function score(win) { const t = G.playT, c = run.ch, par = c ? c.par : 300, sc = Math.max(0, Math.round(G.score + (win ? 3000 + Math.max(0, par * 1.6 - t) * 8 + Math.max(0, 3000 - G.dmgTaken) * 0.6 + Math.min(100, G.maxCombo) * 8 - run.tries * 500 : 0))); const q = 40 * Math.min(1, par / t) + 40 * Math.max(0, 1 - G.dmgTaken / (G.U.hp * 4)) + Math.min(20, (G.maxStreak || 0) / 2) - run.tries * 10 + (diff - 1) * 6; return { t, sc, rk: !win ? "—" : q >= 80 ? "S" : q >= 62 ? "A" : q >= 44 ? "B" : "C" }; }
const RK = { S: 4, A: 3, B: 2, C: 1 };
function saveWin() { const c = run.ch, S = camp(), R = (S.done[c.id] ||= {}), o = R[diff], { sc, rk } = score(true); lastWin = { first: !o, fresh: Object.keys(R).length === 0, deep: c.boss && diff >= 1 && !deepOpen(c.w) }; R[diff] = { rank: o && RK[o.rank] >= RK[rk] ? o.rank : rk, score: Math.max(sc, o ? o.score : 0) }; store.set("camp2", S); }
async function result(win) {
  endPlay("result"); hud.sayClear(); $("#bSkip").classList.remove("on"); audio.duck(0.6); const c = run.ch, me = run, { t, sc, rk } = score(win), time = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`; let dust, rows = [["用时", time], ["击破", G.kills], ["最高连破", G.maxStreak || 0], ["承受伤害", Math.round(G.dmgTaken)]], best = false, o; const L = G.loot;
  if (run.sea) { dust = Math.min(60, 6 + (G.cleared || 0) * 12 + Math.floor(G.kills / 6)); G.sfx("clear", null, 0.7); rows.unshift(["清掉据点", G.cleared || 0]); if (G.aces) rows.push(["击落王牌", G.aces]); o = { win: true, no: "澄海", title: "漫游归来", rank: G.cleared >= 6 ? "S" : G.cleared >= 3 ? "A" : G.cleared ? "B" : "C", next: false }; }
  else if (run.endless) { const w = Math.max(0, G.waveN - 1), r = store.get("night", 0); best = w > r; if (best) store.set("night", w); dust = Math.min(80, w * 6); G.sfx("clear", null, 0.7); rows.unshift(["撑过", tr(`${w} 波${best ? "　新纪录" : ""}`)]); o = { win: w >= 5, no: "巡灯", title: `第 ${G.waveN} 波`, rank: w >= 15 ? "S" : w >= 10 ? "A" : w >= 5 ? "B" : "C", next: false }; }
  else if (win) { if (!c.final) saveWin(); const first = lastWin && lastWin.first; L.coin(Math.round((180 + c.id * 22 + (c.boss ? 220 : 0) + (first ? 260 : 0) + { S: 220, A: 140, B: 60, C: 0 }[rk]) * [0.85, 1, 1.7][diff])); if (first || rk === "S") { const it = gear.roll(L.lv, 1.6, first && (c.boss || diff === 2) ? 1 : 0); L.items.push(it); gear.take(it); G.regear(); } dust = { S: 40, A: 30, B: 22, C: 15 }[rk] + (first ? (c.boss ? 60 : 20) : 0); best = AR.recordBest("mech", sc, "high"); AR.unlock("mech:first-win", tr("守灯人")); if (rk === "S") AR.unlock("mech:rank-s", tr("王牌驾驶员")); if (c.final) AR.unlock("mech:ending", tr("点灯人")); o = { win: true, no: c.no, title: c.title, rank: rk, next: c.id < 35, lamp: c.boss ? c.w : 0, tier: DIFF[diff][0] }; }
  else { dust = Math.min(20, 4 + G.kills); G.sfx("fail", null, 0.8); o = { win: false, no: c ? c.no : "", title: c ? c.title : "", rank: "—", next: false }; }
  AR.addStardust(dust, "mech"); if (L.gold) rows.push(["金币", "+" + L.gold]); if (rows.length > 6) rows.splice(rows.findIndex((q) => q[0] === "承受伤害"), 1); L.items.sort((a, b) => b.r - a.r); const r = await show.result({ ...o, score: sc, best: best && !run.endless && !run.sea, rows, reward: "✦ +" + dust, loot: L.items.slice(0, 14).map((it) => ({ r: it.r, img: shop.thumb(it), name: gear.itemName(it) })), more: Math.max(0, L.items.length - 14) }); if (run !== me) return;
  if (r === "retry") { again(win || run.endless ? 0 : run.stage, win || run.endless || run.sea); return; } const nx = win && r === "next" ? LEVELS[c.id] : null, lw = lastWin; await toHangar();
  if (win && c && lw && lw.deep) await show.unlock({ name: `${tr("深渊")}　${WORLDS[c.w - 1].name}`, desc: "敌人更硬更狠，每天换两条词缀，掉落更好", how: "在简报页选难度" }); if (win && c && c.final && lw.fresh) hud.toast("七盏灯会一直亮着。星图上，归灯号的信号已经出现", 4.5); if (nx && mode === "hangar") sortie(nx);
}
let resT = 0;
function toHangar() { fade(0, 0.35); show.clearTalk(); mode = "wait"; run = {}; clearTimeout(outT); skipOut = null; endCam = false; return new Promise((ok) => setTimeout(() => { enterHangar(); ok(); }, 420)); }
function again(stage = 0, fresh = false) { fade(0, 0.3); const o = fresh ? { ch: run.ch, sea: run.sea, endless: run.endless, tries: 1, stage: 0, ev: undefined } : { ch: run.ch, sea: run.sea, endless: run.endless, stage, snap: run.snap, tries: (run.tries || 0) + 1, ev: run.ev }; mode = "wait"; run = o; setTimeout(() => { if (run !== o) return; fade(1, 0.4); drop(o); if (fresh) run.tries = 0; }, 340); }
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
    G.update(raw); if (aceIn) aceTick(raw); staleTick(raw); if (mode === "cine" && plumeK > 0) G.plumes(raw, plumeK, plumeK);
    if (mode === "hangar") { hangarCam(raw); if (scanK < 1) { scanK += raw * 1.25; rig.shared.uScan.value = scanK >= 1 ? 999 : lerp(-0.5, 20, sm(scanK)); } if (paintK < 1.6) { paintK += raw * 1.1; const y = paintK < 0.8 ? lerp(19, -0.5, sm(paintK / 0.8)) : lerp(-0.5, 20, sm((paintK - 0.8) / 0.8)); if (paintK >= 0.8 && paintNext) { applyPaint(paintNext); paintNext = null; } rig.shared.uScan.value = paintK >= 1.6 ? 999 : y; } }
    else if (mode === "play") { camera.clearViewOffset(); G.camera(raw * Math.max(0.35, G.ts), camera); const fpv = G.cam.fp_ > 0.6; if (fpv !== cockOn) { setCockpit(fpv); cockK = 1; } }
    else if (mode === "result" && endCam) { resT += raw; const a = -0.5 + resT * 0.018, p = G.pl.p, x = POI.lamp[0] - p.x, z = POI.lamp[2] - p.z, l = Math.hypot(x, z), r = 30 + resT * 0.12, c = Math.cos(a), s = Math.sin(a), ux = (x * c - z * s) / l, uz = (x * s + z * c) / l; cam([p.x - ux * r, 6 + resT * 0.06, p.z - uz * r], [p.x + (x / l) * 40, 15, p.z + (z / l) * 40], 50); }
    else if (mode === "result") { resT += raw; const a = G.pl.body + 0.7 + resT * 0.12, r = 27; cam([G.pl.p.x + Math.sin(a) * r, 6 + G.pl.p.y, G.pl.p.z + Math.cos(a) * r], [G.pl.p.x, 10 + G.pl.p.y, G.pl.p.z], 46); }
    if (cockpit && cockOn) cockpit.update(raw, G, cockK, camera);
    hud.update(raw, G, camera);
  }
  bars.v += (bars.g - bars.v) * ex(raw, 6); fin.uBars.value = bars.v < 0.01 ? 0 : bars.v; const fu = fin.uFade; const fd = Math.max(raw, rdt) * fadeS; fu.value += clamp(fadeG - fu.value, -fd, fd); if (wo > 0) fin.uFlash.value.w = Math.max(0, fin.uFlash.value.w - raw * wo); fin.uTime.value = time; input.endFrame();
}
let padO = 0; function padNav() { const g = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean); if (!g) return; const b = (i) => g.buttons[i] && g.buttons[i].pressed, L = [["left", b(14) || g.axes[0] < -0.6], ["right", b(15) || g.axes[0] > 0.6], ["up", b(12) || g.axes[1] < -0.6], ["down", b(13) || g.axes[1] > 0.6], ["ok", b(0)], ["back", b(1)]]; let m = 0; L.forEach(([n, v], i) => { if (v) { m |= 1 << i; if (!(padO & (1 << i))) show.nav(n); } }); padO = m; }
let lastT = 0, rdt = 0; /* 淡入淡出按真实时间走：机器慢的时候黑场不会被拖长 */ function loop(t) { requestAnimationFrame(loop); if ((TEST && window.__hold) || (gated && ++gated > 6)) { lastT = t; return; } const raw = Math.min(0.1, (t - lastT) / 1000 || 0.016); const real = (t - lastT) / 1000; lastT = t; rdt = Math.min(0.3, real || 0); step(Math.min(raw, 0.05)); rdt = 0; if (!paused) render(raw); quality && mode !== "load" && quality.tick(real); }
boot().catch((e) => { console.error(e); $("#ldT").textContent = tr("载入失败，请检查网络后刷新"); });
if (TEST) window.__m = { orbit, EVENTS, get G() { return G; }, setDiff(d) { diff = d; }, fxLn: () => fx.ln(), get mode() { return mode; }, get city() { return cityReady; }, get planets() { return planets; }, usePlanet, PLANETS, launch, drop, begin, toHangar, enterHangar, setView, P, input, hud, camera, rig: () => rig, anim: () => anim, applyPaint, PAINTS, result, finisher: () => finisher(G.boss), bossIntro, sortie, setUnit, show, wx: () => wx, CH: LEVELS, setTier(d) { diff = d; }, runs: () => run, K: () => K, models, gear, shop: () => shop, far: () => far, openShop, gearUp, onPhase, outro, finale, store, pickUnit, pickChapter, run(n, dt = 1 / 30, r = true) { for (let i = 0; i < n; i++) step(dt); if (r) render(dt); }, get cine() { return cine; }, tier: P.tierName, setCockpit, needCity, W, fin };
