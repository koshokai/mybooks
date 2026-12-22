/* 机甲机库 · 主流程：载入 → 机库 → 登机 → 弹射 → 战斗 → 结算 */
import * as THREE from "three";
import { createPipeline, MOBILE } from "./render.js";
import * as L from "./level.js";
import { loadModel, createRig, PAINTS } from "./lan.js";
import { createAnimator } from "./anim.js";
import { createFX } from "./fx.js";
import { createGame, createWorld } from "./game.js";
import { createHud } from "./hud.js";
import { createInput } from "./input.js";
import { createCockpit } from "./cockpit.js";
import { createAudio } from "./audio.js";
import { autoQuality } from "../../../shared/perf.js";

const $ = (s) => document.querySelector(s), V = THREE.Vector3, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, out = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3), ex = (dt, k) => 1 - Math.exp(-dt * k);
if (MOBILE) document.body.classList.add("touch");
const canvas = $("#c"), qs = new URLSearchParams(location.search), TEST = qs.has("test");
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("wx.mech." + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("wx.mech." + k, JSON.stringify(v)); } catch {} } };
const AR = window.WXArcade || { getStardust: () => 0, addStardust: () => 0, spendStardust: () => false, getBest: () => null, recordBest: () => false, unlock: () => false };

const P = createPipeline(canvas), { renderer, tier, fin } = P, W = L.createWorldUniforms();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.5, 2600), audio = createAudio(), hud = createHud(), input = createInput($("#ui"), canvas);
const sun = new THREE.DirectionalLight(0xffa866, 4.5), rimL = new THREE.DirectionalLight(0x7fb0ff, 1.2), flash = new THREE.PointLight(0xffffff, 0, 90, 1.6); sun.castShadow = true; sun.shadow.mapSize.set(tier.shadow, tier.shadow); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 220 }); scene.add(sun, sun.target, rimL, rimL.target, flash);
const mirror = L.createMirror(renderer, tier.mirror), hangarG = new THREE.Group(), cityG = new THREE.Group(); scene.add(hangarG, cityG); cityG.visible = false;
let H, city, water, floorGloss, ripples, rig, anim, fx, G, sky, envs = {}, beacon, mode = "load", time = 0, cine = null, sceneName = "hangar", paint = PAINTS[0], quality, prScale = 1, paused = false;

// ———————————————— 载入 ————————————————
const steps = 13; let done = 0; const tick = () => { done++; if (!$("#ldBar")) return; const k = Math.min(1, done / steps); $("#ldBar").style.transform = `scaleX(${k})`; $("#ldN").textContent = Math.round(k * 100) + "%"; };
async function boot() {
  audio.preload(); const pm = (n) => loadModel(n, "assets/lan/", tick);
  const [skyT, wave, h, lan] = await Promise.all([L.tex(`assets/level/sky${tier.name === "low" ? "_s" : ""}.webp`, { aniso: 1 }, tick), L.tex("assets/level/wave.webp", { repeat: true, aniso: tier.aniso }, tick), L.loadHangar(W, tier, tick), pm("lan")]);
  skyT.wrapS = THREE.RepeatWrapping; W.tSky.value = skyT; sky = L.createSky(W); scene.add(sky); H = h; hangarG.add(H.group); floorGloss = L.createFloorGloss(W, mirror, H.mats.FLOOR.uniforms.tMap.value); hangarG.add(floorGloss);
  rig = createRig(lan, { physical: tier.physical, glow: 3.4 }); scene.add(rig.group); anim = createAnimator(rig); ripples = L.createRipples(renderer);
  fx = createFX(scene, W, tier.particles); fx.light = flash; fx.ripples = ripples; water = L.createWater(W, mirror, wave, ripples); cityG.add(water);
  const pid = store.get("paint", "yuebai"); applyPaint(PAINTS.find((p) => p.id === pid && owned(p)) || PAINTS[0]);
  makeEnv(); cockpit = createCockpit(envs.city); resize(); quality = autoQuality({ id: "mech", maxPR: Math.min(devicePixelRatio || 1, tier.pr), setPR: (p) => { prScale = p; resize(); }, setBloom: (b) => { P.bloomOn = b; fin.uBloom.value = b ? 0.5 : 0; } });
  const models = { }; G = createGame({ scene, camera, fx, rig, anim, hud, audio, input, ripples, models, fin, sun, W, haptic: MOBILE, bossIntro, finisher, onFail });
  G.I = input; enterHangar(true); buildHangarUI(); $("#load").classList.add("off"); setTimeout(() => $("#load").remove(), 900); requestAnimationFrame(loop);
  cityP = (async () => { const [c, j, cr, b] = await Promise.all([L.loadCity(W, tier, tick), pm("jelly"), pm("crab"), pm("boss")]); Object.assign(models, { jelly: j, crab: cr, boss: b }); city = c; cityG.add(city); beacon = makeBeacon(); cityG.add(beacon); cityWorld = createWorld(city.userData.cols); if (sceneName === "city") G.world = cityWorld; cityReady = true; audio.preloadBattle(); })(); cityP.catch((e) => { console.error(e); cityErr = true; });
}
const hallWorld = createWorld([]); hallWorld.floor = () => 0.18; let cityWorld = null, cityP, cityReady = false, cityErr = false, warmed = false;
function makeBeacon() { // 灯塔光束
  const g = new THREE.Group(); g.position.set(70, 56, 300); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: "varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }", fragmentShader: "varying float vY; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(normalize(vN), vV)), 2.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * f * pow(vY, 2.2) * 0.5, 1.0); }" });
  for (const s of [1, -1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 22, 420, 20, 1, true).translate(0, -210, 0).rotateZ(Math.PI / 2 * s), m); g.add(c); } const b = new THREE.Mesh(new THREE.SphereGeometry(2, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7, 4.4) })); g.add(b); return g;
}
function makeEnv() { // 环境反射：直接拍一张机库 / 天空
  const pg = new THREE.PMREMGenerator(renderer); const s = new THREE.Scene(); renderer.autoClear = true; s.add(H.group); H.group.position.y = -9; W.uCam.value.set(0, 0, 0); W.uFog.value.z = 0; H.uDoor.value = 0; envs.hangar = pg.fromScene(s, 0, 0.1, 200).texture; H.uDoor.value = 1; H.parts.doorL.visible = H.parts.doorR.visible = false; s.add(sky); envs.door = pg.fromScene(s, 0, 0.1, 200).texture; H.parts.doorL.visible = H.parts.doorR.visible = true; H.uDoor.value = 0; H.group.position.y = 0; hangarG.add(H.group);
  const s2 = new THREE.Scene(); s2.add(sky); sky.material.uniforms.uDisc.value = 0.25; envs.city = pg.fromScene(s2, 0, 0.1, 200).texture; sky.material.uniforms.uDisc.value = 1; scene.add(sky); renderer.autoClear = false; pg.dispose();
}
function resize() { const w = innerWidth, h = innerHeight; P.setSize(w, h, prScale); mirror.setSize(P.w, P.h); camera.aspect = w / h; camera.updateProjectionMatrix(); document.body.classList.toggle("port", w < h); if (cockpit) { cockpit.camera.aspect = w / h; cockpit.camera.fov = w < h ? 82 : 62; cockpit.camera.updateProjectionMatrix(); } }
addEventListener("resize", () => { if (rig) resize(); });

// ———————————————— 场景切换 ————————————————
function lights(name, k = 0) {
  if (name === "hangar") { sun.position.set(9, 34, 26); sun.target.position.set(0, 7, 0); sun.color.setRGB(0.92, 0.97, 1.0); sun.intensity = 2.6; rimL.position.set(-22, 16, -18); rimL.target.position.set(0, 9, 0); rimL.color.setRGB(1.0, 0.52, 0.22); rimL.intensity = 3.4; rig.shared.uRimCol.value.setRGB(0.55, 0.85, 1.3); fin.uExp.value = 0.92; fin.uCool.value = 0.8; }
  else { sun.color.setRGB(1.0, 0.60, 0.33); rimL.position.set(-0.5, 0.6, -0.8).multiplyScalar(60); rimL.color.setRGB(0.42, 0.60, 1.0); rimL.intensity = 1.3; rig.shared.uRimCol.value.setRGB(1.5, 0.82, 0.48); fin.uExp.value = 0.92; fin.uCool.value = 1; }
}
function useScene(n) { sceneName = n; hangarG.visible = n === "hangar"; cityG.visible = n === "city"; sky.visible = n === "city"; W.uSun.value.copy(L.SUN); W.uFog.value.z = n === "city" ? 1 : 0; scene.environment = envs[n]; G.world = n === "city" ? cityWorld : hallWorld; fx.onWater = n === "city"; fx.water = n === "city" ? L.WATER_Y : 0.05; lights(n); renderer.shadowMap.needsUpdate = true; W.uSunCol.value.setRGB(7.2, 3.35, 1.25); }

// ———————————————— 机库 ————————————————
const orbit = { yaw: 0.52, pitch: 0.06, dist: 34, tx: 0, ty: 9.6, tz: 0, ox: 0, gy: 0.52, gp: 0.06, gd: 34, g: [0, 9.6, 0], drag: null, spin: 0, ang: 0 };
const VIEWS = { all: [0.52, 0.06, 34, [0, 9.4, 0]], head: [0.42, -0.04, 11, [0, 15.6, 0]], arm: [-0.95, 0.02, 15, [-2.2, 10.6, 2]], wing: [2.55, 0.16, 26, [0, 11.5, 0]], leg: [0.75, -0.02, 17, [0, 4.6, 0]] };
function setView(k) { const v = VIEWS[k]; orbit.gy = v[0]; orbit.gp = v[1]; orbit.gd = v[2]; orbit.g = v[3]; orbit.spin = 0; document.querySelectorAll("#views button").forEach((b) => b.classList.toggle("on", b.dataset.v === k)); }
function enterHangar(first) {
  mode = "hangar"; G.mode = "hangar"; G.clear(); useScene("hangar"); cine = null; setCockpit(false); document.body.classList.remove("fp"); G.cam.fp = false; hud.view(false); hud.show(false); hud.sayClear(); bars(0); document.body.dataset.mode = "hangar"; input.enabled = false; input.release(); if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
  Object.assign(G.pl, { body: 0, dead: 0, hp: 1000, grounded: true, aimT: 0, hurtT: 0, boost: false, dash: 0 }); G.pl.p.set(0, 0.18, 0); G.pl.v.set(0, 0, 0); anim.reset(); anim.st.power = 0.6; anim.stop(); H.uDoor.value = 0; H.uLamp.value = 1; doorK = armK = 0; parts(); fx.bladeOn = false; fx.bladeClear(); rig.setGlow(0.75); rig.shared.uScan.value = 999; Object.assign(fin.uSpeed, { value: 0 }); fin.uHurt.value = 0; fin.uMono.value = 0; G.cineSpeed = 0; G.S.power = 0; if (!first) { orbit.yaw = 1.4; orbit.dist = 46; } setView("all"); audio.music("hangar"); refreshUI(); fade(1, first ? 1.2 : 0.7);
}
let doorK = 0, armK = 0; function parts() { const d = sm(doorK) * 15.4, a = sm(armK) * 9; H.parts.doorL.position.x = d; H.parts.doorR.position.x = -d; H.parts.armL.position.x = a; H.parts.armR.position.x = -a; H.uDoor.value = sm(doorK * 1.2); if (sceneName === "hangar") sky.visible = doorK > 0; }
function hangarCam(dt) {
  if (!orbit.drag) { orbit.idle = (orbit.idle || 0) + dt; } if (orbit.idle > 6 && orbit.gd > 25) orbit.gy += dt * 0.045; const k = ex(dt, 3.6); orbit.yaw += (orbit.gy - orbit.yaw) * k; orbit.pitch += (orbit.gp - orbit.pitch) * k; orbit.dist += (orbit.gd - orbit.dist) * k; orbit.tx += (orbit.g[0] - orbit.tx) * k; orbit.ty += (orbit.g[1] - orbit.ty) * k; orbit.tz += (orbit.g[2] - orbit.tz) * k;
  const port = camera.aspect < 1; let d = orbit.dist * (port ? 1.25 : 1), cp = Math.cos(orbit.pitch); camera.fov = port ? 52 : 40; const x = Math.sin(orbit.yaw) * cp * d, z = Math.cos(orbit.yaw) * cp * d; const s = Math.min(1, 23 / Math.max(1, Math.abs(x)), (z > 0 ? 44 : 30) / Math.max(1, Math.abs(z))); camera.position.set(orbit.tx + x * s, clamp(orbit.ty + Math.sin(orbit.pitch) * d + 1, 1.2, 29), orbit.tz + z * s); camera.up.set(0, 1, 0); camera.lookAt(orbit.tx, orbit.ty, orbit.tz);
  if (port) camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.10, innerWidth, innerHeight); else camera.setViewOffset(innerWidth, innerHeight, innerWidth * 0.12, 0, innerWidth, innerHeight); camera.updateProjectionMatrix();
}
addEventListener("pointerdown", (e) => { audio.unlock(); if (mode === "hangar" && e.target === canvas) { orbit.drag = [e.clientX, e.clientY]; orbit.idle = 0; } });
addEventListener("pointermove", (e) => { if (!orbit.drag) return; const dx = e.clientX - orbit.drag[0], dy = e.clientY - orbit.drag[1]; orbit.drag = [e.clientX, e.clientY]; orbit.gy -= dx * 0.006; orbit.gp = clamp(orbit.gp + dy * 0.004, -0.22, 0.62); });
addEventListener("pointerup", () => (orbit.drag = null)); addEventListener("pointercancel", () => (orbit.drag = null));
canvas.addEventListener("wheel", (e) => { if (mode === "hangar") { orbit.gd = clamp(orbit.gd * (1 + e.deltaY * 0.0009), 9, 44); orbit.idle = 0; } }, { passive: true });
const owned = (p) => !p.cost || store.get("own", []).includes(p.id);
function applyPaint(p) { paint = p; rig.setPaint(p); fx && (fx.bladeCol.value.copy(rig.glowColor), fx.plumeCol.value.copy(rig.glowColor)); store.set("paint", p.id); }
let paintK = 9, paintNext = null;
function buildHangarUI() {
  const box = $("#paints"); box.innerHTML = PAINTS.map((p) => `<button data-p="${p.id}" aria-label="涂装：${p.name}"><i style="--a:#${p.A.toString(16).padStart(6, "0")};--b:#${p.A2.toString(16).padStart(6, "0")};--c:#${p.C.toString(16).padStart(6, "0")};--g:#${p.G.toString(16).padStart(6, "0")}"></i><b>${p.name}</b><em></em></button>`).join("");
  box.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const p = PAINTS.find((x) => x.id === b.dataset.p); if (!owned(p)) { if (AR.getStardust() < p.cost) { hud.toast(`星尘不够：「${p.name}」需要 ${p.cost}，出击可以赚星尘`); audio.play("empty", 0.6); return; } AR.spendStardust(p.cost); store.set("own", [...store.get("own", []), p.id]); audio.play("heal", 0.8); hud.toast(`已解锁涂装「${p.name}」`); } if (p !== paint && paintK > 1) { paintNext = p; paintK = 0; audio.play("servo", 0.5); } refreshUI(p); };
  $("#views").onclick = (e) => { const b = e.target.closest("button"); if (b) { setView(b.dataset.v); audio.play("ui", 0.6); } };
  $("#bGo").onclick = () => launch(false); $("#bFree").onclick = () => launch(true); $("#bSkip").onclick = () => cine && cine.skip && cine.skip();
  $("#bMute").onclick = () => { audio.unlock(); audio.setMuted(!audio.muted); refreshUI(); }; $("#bPause").onclick = () => pause(true); $("#pGo").onclick = () => pause(false); $("#pQuit").onclick = () => { pause(false); toHangar(); }; $("#rAgain").onclick = () => again(); $("#rHome").onclick = () => toHangar(); refreshUI();
}
function refreshUI(sel = paint) { $("#dustN").textContent = AR.getStardust(); document.querySelectorAll("#paints button").forEach((b) => { const p = PAINTS.find((x) => x.id === b.dataset.p); b.classList.toggle("on", p === sel); b.classList.toggle("lk", !owned(p)); b.querySelector("em").textContent = owned(p) ? p.sub : `✦ ${p.cost}`; }); $("#bMute").classList.toggle("off", audio.muted); const b = AR.getBest("mech"); $("#best").textContent = b ? `最高战绩 ${b}` : "尚无战绩"; }

// ———————————————— 镜头脚本 ————————————————
const bars = (k) => { bars.g = k; }; bars.v = 0; bars.g = 0; let fadeG = 1, fadeS = 1; const fade = (to, d = 0.5, from) => { if (from !== undefined) fin.uFade.value = from; fadeG = to; fadeS = 1 / Math.max(0.01, d); };
const whiteout = (a, d) => { fin.uFlash.value.set(1, 0.97, 0.92, a); wo = d; }; let wo = 1;
/** shots: [{d, at(t01,t,dt), in()}] */
function play(shots, onEnd, skip) { let i = 0, t = 0; const c = { next() { i++; t = 0; if (i >= shots.length) { if (cine === c) cine = null; onEnd && onEnd(); } else shots[i].in && shots[i].in(); }, tick(dt) { const s = shots[i]; t += dt; s.at && s.at(Math.min(1, t / s.d), t, dt); if (t >= s.d) c.next(); }, skip: skip ? () => { cine = null; skip(); } : null }; cine = c; camera.clearViewOffset(); $("#bSkip").classList.toggle("on", !!skip); shots[0].in && shots[0].in(); return c; }
const cam = (p, l, fov, roll = 0) => { camera.up.set(0, 1, 0); camera.position.set(...p); camera.lookAt(...l); if (roll) camera.rotateZ(roll); camera.fov = camera.aspect < 1 ? Math.min(95, fov * 1.5) : fov; G.applyShake(0.016, camera); camera.updateProjectionMatrix(); };
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const line = (id, s) => { const e = $("#boot"); if (s === null) { e.classList.remove("on"); e.innerHTML = ""; return; } e.classList.add("on"); const d = document.createElement("div"); d.innerHTML = s; e.append(d); while (e.children.length > 7) e.firstChild.remove(); };

async function launch(free) {
  if (mode !== "hangar") return; audio.unlock(); mode = "cine"; document.body.dataset.mode = "cine"; if (paintNext) { applyPaint(paintNext); paintNext = null; } bars(1); audio.play("ui", 0.8); input.enabled = false; const go = () => { line(0, null); drop(free); };
  const S = G.S; let q = 0; const once = (n, f) => { if (q < n) { q = n; f(); } };
  play([
    { d: 2.3, in: () => { audio.duck(0.45); anim.st.power = 0; rig.setGlow(0); H.uLamp.value = 1; audio.play("alarm", 0.4); }, at: (k, t) => { H.uLamp.value = lerp(1, 0.28, sm(t / 0.5)); const e = sm((t - 0.9) / 0.5); rig.setGlow(e * (0.8 + 0.5 * (Math.sin(t * 60) > 0 && t < 1.5 ? 0.6 : 0))); if (t > 0.9) once(1, () => { audio.play("boot", 0.9); line(0, "LAN-01「澜」<b>主反应炉 点火</b>"); }); if (t > 1.5) once(2, () => { line(0, "神经链接 <b>98.7%</b>"); G.shake(0.25); }); anim.st.power = sm((t - 1.0) / 1.0); cam(mix3([2.6, 15.0, 8.2], [1.2, 16.0, 6.0], sm(k)), [0, 16.0, 0.6], 30, -0.05); } },
    { d: 3.0, in: () => { setCockpit(true); cockK = 0; audio.play("clamp", 0.7); G.shake(0.3); }, at: (k, t) => { cockK = sm(t / 1.6); if (t > 0.5) once(3, () => line(0, "姿态平衡 <b>正常</b>　推进剂 <b>100%</b>")); if (t > 1.1) once(4, () => { line(0, "机库闸门 <b>开启</b>"); audio.play("door", 0.9); }); doorK = Math.max(doorK, clamp((t - 1.2) / 3.6, 0, 1)); parts(); if (t > 1.6) scene.environment = envs.door; cam([0, 13.4, 3.2], [0.0, 13.0 + Math.sin(t) * 0.1, 40], 62); } },
    { d: 2.6, in: () => { setCockpit(false); audio.play("clamp", 1); G.shake(0.6); fx.dust(new V(8, 1, -5), 1); fx.dust(new V(-8, 1, -5), 1); }, at: (k, t, dt) => { armK = clamp(t / 1.2, 0, 1); doorK = Math.min(1, doorK + dt / 3.0); parts(); anim.st.power = 1; if (t > 0.7) once(5, () => line(0, "固定臂 <b>已解除</b>　轨道 <b>畅通</b>")); S.spread = undefined; sun.position.lerp(new V(5, 13, 34), ex(dt, 1.4)); sun.color.lerp(new THREE.Color(1, 0.62, 0.34), ex(dt, 1.4)); sun.intensity = lerp(2.6, 6.5, sm(doorK)); H.uLamp.value = lerp(0.28, 0.5, k); cam(mix3([-14, 2.0, 20], [-9, 1.7, 25], sm(k)), [0, lerp(9.2, 10.4, k), 0], 50, 0.05); } },
    { d: 2.4, in: () => { audio.play("tide", 0.8); line(0, "弹射倒计时 <b>3 — 2 — 1</b>"); S.spreadO = 0.95; }, at: (k, t) => { S.crouch = sm(t / 1.2); plumeK = sm((t - 0.6) / 1.4) * 1.1; G.shake(0.12 + k * 0.25); if (t > 1.2 && Math.random() < 0.5) fx.dust(new V((Math.random() - 0.5) * 8, 0.5, -6 - Math.random() * 6), 0.8); cam(mix3([-3.4, 2.4, -20], [1.4, 3.2, -23], sm(k)), [0, 10.6, 14], 54, 0.03); } },
    { d: 1.25, in: () => { audio.play("launch", 1); line(0, "<b>「澜」，出击！</b>"); S.boostO = 1; whiteout(0.35, 3); G.cineSpeed = 0.8; P0 = 0; fin.uRadial.value = 1; G.shake(1); }, at: (k, t, dt) => { P0 += dt * (20 + t * 150); G.pl.p.z = P0; plumeK = 1.35; cam([lerp(-4.5, -3.0, k), lerp(3.4, 6, k), G.pl.p.z - lerp(17, 22, k)], [0, 10.5, G.pl.p.z + 12], lerp(56, 88, k * k), -0.08 * k); if (t > 0.75) fin.uFlash.value.set(1, 0.95, 0.86, sm((t - 0.75) / 0.45)); } },
  ], go, go);
}
let P0 = 0, plumeK = 0, cockpit = null, cockK = 1;
async function needCity() { if (cityReady) return true; $("#wait").classList.add("on"); try { await cityP; } catch { hud.toast("网络不太顺，城市没有载入成功，请重试"); $("#wait").classList.remove("on"); return false; } $("#wait").classList.remove("on"); return cityReady; }
const START = [0, -62];
async function drop(free) {
  mode = "wait"; fin.uFlash.value.set(1, 0.95, 0.86, 1); wo = 0; const ok = await needCity(); if (!ok) { toHangar(); return; } wo = 2.2; $("#bSkip").classList.remove("on"); line(0, null);
  setCockpit(false); G.clear(); useScene("city"); anim.reset(); anim.st.power = 1; G.S.power = 1; G.S.boostO = G.S.spreadO = 0; G.S.crouch = 0; plumeK = 0; rig.setGlow(1); H.uLamp.value = 1; armK = doorK = 0; parts(); audio.duck(1); audio.music("battle"); const p = G.pl; Object.assign(p, { grounded: false, body: 0, dead: 0, hp: 1000, aimT: 0 }); p.p.set(START[0], 150, START[1] - 60); p.v.set(0, -20, 26); G.cam.yaw = 0; G.cam.pitch = -0.05; G.cam.tp = null; G.cam.d2 = undefined; G.sunVis = 1; if (!warmed) { warmed = true; G.warm(); render(0.016); G.clear(); }
  mode = "cine"; document.body.dataset.mode = "cine"; hud.tutReset(); let landed = false; bars(1);
  play([
    { d: 1.9, in: () => { G.cineSpeed = 0.5; G.sfx("launch", null, 0.5); }, at: (k, t, dt) => { p.v.y = -46; p.v.z = 26; plumeK = 0.55; const q = p.p; cam([q.x + lerp(-16, -11, k), q.y + lerp(18, 7, k), q.z - lerp(24, 19, k)], [q.x + 3, q.y - lerp(18, 0, k) + 6, q.z + 34], lerp(66, 58, k), 0.10 - k * 0.06); } },
    { d: 1.55, in: () => { p.p.set(START[0], 46, START[1] - 12); p.v.set(0, -62, 14); G.cineSpeed = 0; }, at: (k, t) => { plumeK = t < 0.62 ? 1.2 : 0; if (!landed) { if (p.grounded) { landed = true; G.slow(0.3, 0.4); fx.splash(p.p, 3.4); G.shake(1.3); fin.uImpact.value = 1; p.v.set(0, 0, 0); } } cam([START[0] + 13, 2.6 + k * 1.2, START[1] + 23], [p.p.x, lerp(p.p.y + 9, 9, landed ? 1 : 0.35), p.p.z], 52, 0.06); } },
    { d: 1.9, in: () => { hud.big("澜 · LAN-01", free ? "自由驾驶" : "任务：守住灯塔街"); }, at: (k) => { const a = lerp(0.95, 0.12, sm(k)), r = lerp(27, 30, sm(k)); cam([p.p.x + Math.sin(Math.PI - a * 2.2) * r + 0, lerp(5.5, 14.5, sm(k)), p.p.z + Math.cos(Math.PI - a * 2.2) * r], [p.p.x - 3.4 * sm(k), lerp(12, 12.6, k), p.p.z + 4], lerp(44, 54, k)); } },
  ], () => begin(free), () => { p.p.set(START[0], 0, START[1]); p.v.set(0, 0, 0); p.grounded = true; begin(free); });
}
function begin(free) { bars(0); $("#bSkip").classList.remove("on"); G.cineSpeed = 0; plumeK = 0; mode = "play"; document.body.dataset.mode = "play"; hud.show(true); hud.lock(G.lockOn); input.enabled = true; input.release(); G.cam.dist = 30; G.start(free); lastFree = free; }
let lastFree = false;
function bossIntro() {
  const b = G.spawnBoss(); mode = "cine"; document.body.dataset.mode = "cine"; G.mode = "cine"; hud.show(false); hud.sayClear(); bars(1); input.release(); input.enabled = false; const y0 = -30; b.p.y = y0; const f = b.yaw, ff = new V(Math.sin(f), 0, Math.cos(f)), sd = new V(Math.cos(f), 0, -Math.sin(f)); let q = 0; const once = (n, fn) => { if (q < n) { q = n; fn(); } }; G.pl.body = f + Math.PI; const pt = (a, s, y) => [b.p.x + ff.x * a + sd.x * s, y, b.p.z + ff.z * a + sd.z * s]; const back = () => { b.p.y = 0; bars(0); $("#bSkip").classList.remove("on"); G.cam.yaw = Math.atan2(b.p.x - G.pl.p.x, b.p.z - G.pl.p.z); G.cam.pitch = 0.05; mode = "play"; document.body.dataset.mode = "play"; G.mode = "play"; hud.show(true); hud.boss(b); input.enabled = true; b.set("stalk"); b.cd = 1.8; hud.goal("首领 · 掘海者", "它散热时两侧炉子会亮，打那里"); G.say("阿汐", "旧时代的填海工程机，编号都锈没了……它只记得一件事：挖。拦住它！"); };
  play([
    { d: 2.6, in: () => { G.sfx("bigstep", null, 1); audio.duck(0.6); }, at: (k, t) => { b.p.y = lerp(y0, -9, sm(k)); G.shake(0.25); if (Math.random() < 0.7) { const a = Math.random() * 6.28, r = 6 + Math.random() * 9; fx.splash(new V(b.p.x + Math.cos(a) * r, 0, b.p.z + Math.sin(a) * r), 1 + Math.random()); } if (t > 1.2) once(1, () => G.sfx("bigstep", null, 1)); cam(pt(30, 13, 3.2), [b.p.x, lerp(4, 12, k), b.p.z], 50, 0.05); } },
    { d: 2.6, in: () => { G.sfx("spin", null, 1); }, at: (k, t) => { b.p.y = lerp(-9, 0, out(k * 1.6)); G.shake(0.2); if (Math.random() < 0.4) { const a = Math.random() * 6.28; fx.splash(new V(b.p.x + Math.cos(a) * 12, 0, b.p.z + Math.sin(a) * 12), 1.4); } if (t > 0.9) once(2, () => { b.set("roar"); }); cam(pt(lerp(24, 30, k), lerp(-17, -12, k), 5), [b.p.x, 17, b.p.z], lerp(58, 52, k), -0.08); } },
    { d: 2.0, in: () => { hud.big("掘海者", "DREDGER · 旧时代填海工程机"); audio.duck(1); }, at: (k) => { G.shake(0.12); cam(pt(lerp(52, 47, k), 5, 11), [b.p.x, 15, b.p.z], 44); } },
  ], back, back);
}
function finisher(b) {
  mode = "cine"; document.body.dataset.mode = "cine"; G.mode = "cine"; hud.show(false); hud.boss(null); hud.sayClear(); bars(1); input.release(); input.enabled = false; G.cam.fp = false; setCockpit(false); for (const f of G.alive()) if (f !== b) f.damage(9999, f.w[0]); const p = G.pl, f = Math.atan2(b.p.x - p.p.x, b.p.z - p.p.z), fv = new V(Math.sin(f), 0, Math.cos(f)), sd = new V(Math.cos(f), 0, -Math.sin(f)), B0 = b.p.clone(); let q = 0; const once = (n, fn) => { if (q < n) { q = n; fn(); } }; const at = (a, s, y) => [B0.x + fv.x * a + sd.x * s, y, B0.z + fv.z * a + sd.z * s];
  p.inv = 99; G.slow(0.25, 0.5); fin.uImpact.value = 1; G.sfx("break", null, 1); const end = () => { bars(0); $("#bSkip").classList.remove("on"); if (b.on) b.gone(); b.gone_ = true; G.cineSpeed = 0; plumeK = 0; anim.stop(); p.v.set(0, 0, 0); result(true); };
  play([
    { d: 1.7, at: (k, t) => { p.v.set(0, 0, 0); p.body = f; cam(at(18, 24, 6), [b.p.x, 14, b.p.z], 56, 0.05); if (Math.random() < 0.10) { const c = b.w[0].clone().add(new V((Math.random() - 0.5) * 9, (Math.random() - 0.3) * 9, (Math.random() - 0.5) * 9)); fx.boom(c, 0.9); G.sfx("boom", c, 0.8); } } },
    { d: 1.0, in: () => { const s = at(-46, 0, 0); p.p.set(s[0], 0, s[2]); p.grounded = true; p.body = f; anim.reset(); G.S.spreadO = 1.1; anim.play("tide"); G.sfx("tide", null, 1); }, at: (k, t) => { plumeK = sm(k) * 1.2; p.v.set(0, 0, 0); G.shake(0.2); cam([p.p.x + fv.x * lerp(11, 9, k) + sd.x * 5, lerp(4, 6, k), p.p.z + fv.z * lerp(11, 9, k) + sd.z * 5], [p.p.x, 12.5, p.p.z], 50, -0.10); } },
    { d: 0.62, in: () => { anim.play("slash1"); G.sfx("launch", null, 0.9); G.cineSpeed = 1; G.S.spreadO = 0.8; }, at: (k, t) => { plumeK = 1.35; const a = lerp(-46, 34, k * k * (3 - 2 * k)); const s = at(a, 0, 0); p.p.set(s[0], lerp(1, 9, Math.sin(k * 3.14)), s[2]); p.v.set(fv.x * 10, 0, fv.z * 10); p.body = f; fx.bladeOn = true; const bl = rig.bones.blade; if (k > 0.3) { fin.uRadial.value = 1.2; } if (k > 0.5) once(1, () => { fin.uImpact.value = 1; whiteout(0.9, 5); G.sfx("cleave2", null, 1.2); G.shake(1.4); fx.ball(b.w[0], 3, 40, 0.5, G.pc(1.2), 1.0, 0.08); fx.emit(b.w[0].x, b.w[0].y, b.w[0].z, 0, 0, 0, 0.6, 50, 70, 6, ...G.pc(4)); }); const c = at(lerp(-30, 6, k), 26, 6); cam(c, [lerp(p.p.x, b.p.x, 0.3), 11, lerp(p.p.z, b.p.z, 0.3)], 62, 0.12); } },
    { d: 3.3, in: () => { G.cineSpeed = 0; const s = at(34, 0, 0); p.p.set(s[0], 0, s[2]); p.v.set(0, 0, 0); p.grounded = true; G.S.spreadO = 0.7; G.slow(0.32, 1.1); fx.splash(p.p, 1.8); }, at: (k, t) => { plumeK = 0; p.v.set(0, 0, 0); G.S.crouch = t < 0.7 ? 0.8 : 0; if (t > 0.55 && Math.random() < 0.18) { const c = b.w[0].clone().add(new V((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14)); fx.boom(c, 1.3); G.sfx("boom", c, 0.9); } if (t > 1.5) once(2, () => { G.slow(0.2, 0.7); fin.uImpact.value = 1; const c = b.w[0].clone(); for (let i = 0; i < 5; i++) fx.boom(c.clone().add(new V((i - 2) * 4, Math.sin(i * 2) * 5, Math.cos(i * 3) * 4)), 3.0, [1.5, 0.42, 0.1]); fx.ball(c, 6, 70, 0.8, [1.8, 1.0, 0.5], 0.9, 0.05); fx.debris(c, 60, 52); G.sfx("boom2", null, 1.3); G.sfx("burst", null, 1); whiteout(0.5, 2.4); G.shake(1.6); b.g.visible = false; G.wave(B0, 120, 46, 0); }); cam([p.p.x + fv.x * lerp(17, 19, k) + sd.x * lerp(5, 7, k), lerp(3.0, 4.2, k), p.p.z + fv.z * lerp(17, 19, k) + sd.z * lerp(5, 7, k)], [p.p.x - fv.x * 6, lerp(10, 12, k), p.p.z - fv.z * 6], 50, 0.03); } },
  ], end, end);
}
function onFail() { setTimeout(() => { if (mode === "play") result(false); }, 1900); }
function result(win) {
  mode = "result"; document.body.dataset.mode = "result"; G.mode = "result"; G.cam.fp = false; G.cam.fp_ = 0; hud.view(false); setCockpit(false); hud.show(false); hud.sayClear(); input.enabled = false; input.release(); if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock(); audio.duck(0.5);
  const t = G.playT, tb = Math.max(0, 420 - t) * 6, db = Math.max(0, 1500 - G.dmgTaken) * 1.2, sc = win ? Math.round(G.score + 3000 + tb + db + Math.min(100, G.maxCombo) * 8) : Math.round(G.score); const rk = !win ? "—" : sc > 7900 ? "S" : sc > 6700 ? "A" : sc > 5400 ? "B" : "C"; const dust = win ? { S: 80, A: 60, B: 45, C: 30 }[rk] : Math.min(20, 4 + G.kills * 2); const best = win && AR.recordBest("mech", sc, "high"); AR.addStardust(dust, "mech"); if (win) { AR.unlock("mech:first-win", "潮汐守护者"); if (rk === "S") AR.unlock("mech:rank-s", "王牌驾驶员"); }
  const e = $("#res"); $("#rT").textContent = win ? "任务完成" : "机体大破"; $("#rS").textContent = win ? "灯塔街守住了。阿汐说，今晚的灯会为你多亮一圈。" : "回收艇已经接到你了。改一改打法，再来一次。"; $("#rk").textContent = rk; $("#rk").dataset.r = rk; $("#rl").innerHTML = [["用时", `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`], ["击破", G.kills + (win ? 1 : 0)], ["最高连击", G.maxCombo], ["承受伤害", Math.round(G.dmgTaken)], ["得分", sc + (best ? "　新纪录" : "")], ["星尘", "✦ +" + dust]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join(""); e.classList.add("on"); resT = 0;
}
let resT = 0;
const closeRes = () => $("#res").classList.remove("on");
function toHangar() { fade(0, 0.35); closeRes(); mode = "wait"; setTimeout(() => { enterHangar(); }, 420); }
function again() { closeRes(); fade(0, 0.3); mode = "wait"; setTimeout(() => { fade(1, 0.4); fin.uFlash.value.set(1, 0.95, 0.86, 1); drop(lastFree); }, 340); }
function pause(b) { if (b === paused || (b && mode !== "play")) return; paused = b; $("#pause").classList.toggle("on", b); audio.pause(b); input.release(); input.enabled = !b; if (b && document.pointerLockElement) document.exitPointerLock(); }
addEventListener("keydown", (e) => { if (e.code === "Escape" || e.code === "KeyP") pause(!paused); });
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (mode === "play") pause(true); else audio.pause(true); } else if (!paused) audio.pause(false); });

function setCockpit(b) { document.body.classList.toggle("cockpit", b); if (cockpit) P.overlay = b ? cockpit : null; if (rig) { cockOn = b; } } let cockOn = false;

// ———————————————— 每帧 ————————————————
const c3 = new THREE.Color();
function render(dt) {
  W.uCam.value.copy(camera.position); W.uTime.value = time; camera.updateMatrixWorld();
  const p = G.pl.p; if (sceneName === "city") { sun.target.position.set(p.x, p.y + 9, p.z); sun.position.copy(sun.target.position).addScaledVector(L.SUN, 110); sun.intensity = 6.2 * (0.14 + 0.86 * G.sunVis); rimL.target.position.copy(sun.target.position); rimL.position.set(p.x - 30, p.y + 40, p.z - 50); rig.shared.uSunVis.value = G.sunVis; ripples.update(dt, p.x, p.z); if (beacon) beacon.rotation.y = time * 0.5; }
  rig.shared.uRimDir.value.copy(sceneName === "city" ? L.SUN : c3v.set(-0.6, 0.5, -0.6).normalize()).transformDirection(camera.matrixWorldInverse); if (G) for (const f of G.foes) if (f.on) { f.rig.shared.uRimDir.value.copy(rig.shared.uRimDir.value); f.rig.shared.uRimCol.value.setRGB(1.6, 0.8, 0.42); }
  renderer.shadowMap.needsUpdate = true; mirror.render(scene, camera, sceneName === "city" ? L.WATER_Y : 0.0, [water, floorGloss, ...(tier.name === "low" ? fx.hide : [])]); renderer.shadowMap.needsUpdate = false;
  P.raysK = sceneName === "city" ? 0.42 : 0.35 * H.uDoor.value; P.render(scene, camera, sceneName === "city" ? sp.copy(L.SUN).multiplyScalar(1500).add(camera.position) : sp.set(0, 14, 200));
}
const sp = new V(), c3v = new V();
function step(raw) {
  time += raw; input.poll(raw); if (!paused) {
    if (cine) cine.tick(raw * (G.ts < 1 && mode === "cine" ? Math.max(0.45, G.ts) : 1));
    G.update(raw); if (mode === "cine" && plumeK > 0) G.plumes(raw, plumeK, plumeK);
    if (mode === "hangar") { hangarCam(raw); if (paintK < 1.6) { paintK += raw * 1.1; const y = paintK < 0.8 ? lerp(19, -0.5, sm(paintK / 0.8)) : lerp(-0.5, 20, sm((paintK - 0.8) / 0.8)); if (paintK >= 0.8 && paintNext) { applyPaint(paintNext); paintNext = null; } rig.shared.uScan.value = paintK >= 1.6 ? 999 : y; } }
    else if (mode === "play") { camera.clearViewOffset(); G.camera(raw * Math.max(0.35, G.ts), camera); const fpv = G.cam.fp_ > 0.6; if (fpv !== cockOn) { setCockpit(fpv); cockK = 1; } }
    else if (mode === "result") { resT += raw; const a = G.pl.body + 0.7 + resT * 0.12, r = 27; cam([G.pl.p.x + Math.sin(a) * r, 6 + G.pl.p.y, G.pl.p.z + Math.cos(a) * r], [G.pl.p.x, 10 + G.pl.p.y, G.pl.p.z], 46); }
    if (cockpit && cockOn) cockpit.update(raw, G, cockK, camera);
    hud.update(raw, G, camera);
  }
  bars.v += (bars.g - bars.v) * ex(raw, 6); fin.uBars.value = bars.v < 0.01 ? 0 : bars.v; const fu = fin.uFade; fu.value += clamp(fadeG - fu.value, -raw * fadeS, raw * fadeS); if (wo > 0) fin.uFlash.value.w = Math.max(0, fin.uFlash.value.w - raw * wo); fin.uTime.value = time; input.endFrame();
}
let lastT = 0; function loop(t) { requestAnimationFrame(loop); if (TEST && window.__hold) return; const raw = Math.min(0.1, (t - lastT) / 1000 || 0.016); const real = (t - lastT) / 1000; lastT = t; step(Math.min(raw, 0.05)); if (!paused) render(raw); quality && mode !== "load" && quality.tick(real); }
boot().catch((e) => { console.error(e); $("#ldT").textContent = "载入失败，请检查网络后刷新"; });
if (TEST) window.__m = { get G() { return G; }, get mode() { return mode; }, get city() { return cityReady; }, launch, drop, begin, toHangar, enterHangar, setView, P, input, hud, camera, rig: () => rig, applyPaint, PAINTS, result, finisher: () => finisher(G.boss), bossIntro, run(n, dt = 1 / 30, r = true) { for (let i = 0; i < n; i++) step(dt); if (r) render(dt); }, get cine() { return cine; }, tier: P.tierName, setCockpit, needCity, W, fin };
