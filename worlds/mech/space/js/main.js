/* 星际样板关 · 主程序：载入、整备、剧情演出、主循环 */
import * as THREE from "three";
import { createPipeline, MOBILE } from "../../js/render.js";
import { NEAR, loadModel } from "../../js/lan.js";
import { createAudio } from "../../js/audio.js";
import { autoQuality } from "../../../../shared/perf.js";
import { createSim, GUNS, PODS, MODS, DEX, DIFF } from "./sim.js";
import { createMission, STAGES, OPENING } from "./mission.js";
import { createSky, createRocks, createDock, createDust, createPort, loadTextures, makeEnv, SUN, PLANET } from "./scene.js";
import { CARRIER, PORT, GATE } from "./world.js";
import { loadCarrier } from "./carrier.js";
import { createView } from "./view.js";
import { createHud } from "./hud.js";
import { createInput } from "./input.js";

const $ = (s) => document.querySelector(s), V = THREE.Vector3, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, ex = (dt, k) => 1 - Math.exp(-dt * k), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const qs = new URLSearchParams(location.search), TEST = qs.has("test");
const FOE_MODELS = ["ebi", "eyuan", "eace", "emote", "ewing", "shuang", "suih", "tingx", "jshuang"]; // 蚀的新外形；哪个没载到就用旧模型顶上
const SAVE = "wx.mech.space", save = Object.assign({ dex: {}, unl: {}, diff: "normal", auto: 2, gun: "pulse", pod: "swarm", mod: "mirror", sens: 1, reach: 0, best: null, parts: 0, bay: 0, bayGun: 0 }, (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } })());
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch {} };
const LOCK = { rail: ["yuan", "gun"], pierce: ["bi", "pod"], emp: ["jing", "pod"], vector: ["ace", "mod"] }, open = (id) => !LOCK[id] || !!save.unl[id];
const shell = (() => { try { return parent !== window && parent.__mechShell; } catch { return null; } })();

const canvas = $("#c"), PL = createPipeline(canvas), { renderer, tier, fin } = PL, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.6, 9000), audio = createAudio(), input = createInput($("#ui"), canvas); input.sens = save.sens;
const sun = new THREE.DirectionalLight(0xfff1de, 4.6), rim = new THREE.DirectionalLight(0x7fb4d8, 0.85); sun.castShadow = true; sun.shadow.mapSize.setScalar(Math.min(tier.shadow, 1536)); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.07; Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 190 }); rim.position.copy(PLANET).multiplyScalar(100); scene.add(sun, sun.target, rim, rim.target); NEAR.value = 7;
let port = null, ship = null, S, M, view, hud, sky, rocks, dock, dust, mode = "load", time = 0, last = 0, prS = 1, paused = false, slowT = 0, cine = null, fade = 1, fadeTo = 1, hurts = [], quality, frame = 0, hintQ = [], hintT = 0, seen = {}, nextName = "", ans = 0, lookRing = 0, orbit = 0.5;

// ———————————————— 载入 ————————————————
let done = 0; const TOTAL = 20, tick = () => { done++; $("#ldBar i").style.transform = `scaleX(${Math.min(1, done / TOTAL)})`; };
async function boot() {
  audio.preload(); const [T, ...ms] = await Promise.all([loadTextures(tier, tick), ...["lan", "sui", "ting", "jshi", "jlan", "luan"].map((n) => loadModel(n, "assets/lan/", tick))]), models = Object.fromEntries(["lan", "sui", "ting", "jshi", "jlan", "luan"].map((n, i) => [n, ms[i]])); for (const [n, m] of await Promise.all(FOE_MODELS.map((n) => loadModel(n, "assets/lan/", () => {}).then((m) => [n, m], () => [n, null])))) if (m) models[n] = m;
  sky = createSky(T, tier); scene.environment = makeEnv(renderer, sky); scene.environmentIntensity = 1; scene.add(sky.group); sky.group.traverse((o) => { const m = o.material; if (m && m.transparent) { m.transparent = false; if (m.blending === THREE.NormalBlending) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; } } }); dust = createDust(tier); scene.add(dust.mesh);
  newSim(); rocks = createRocks(S.W, T, T.buf, tier); dock = createDock(S.W, T); scene.add(rocks.group, dock.group); port = createPort(T, PORT, GATE); scene.add(port.group); try { ship = await loadCarrier({ base: "assets/space/", tier, onProgress: tick }); ship.group.position.copy(CARRIER.p); scene.add(ship.group); } catch (e) { console.warn(e); ship = null; }
  view = createView({ scene, camera, tier, models, sun, fin }); view.sunDir.copy(SUN); view.bind(S); try { view.warm && view.warm(renderer); } catch (e) { console.warn(e); } hud = createHud(S, camera);
  quality = autoQuality({ id: "mechspace2", maxPR: Math.min(devicePixelRatio || 1, MOBILE ? (tier.name === "low" ? 1.25 : 1.75) : tier.pr), setPR: (p) => { prS = p; resize(); }, setBloom: (b) => { PL.bloomOn = b; fin.uBloom.value = b ? 0.5 : 0; } }); gfx(); addEventListener("resize", resize);
  // 先把所有机体和特效的着色器编好，免得第一次出场时卡一下
  for (const k of ["bi", "yuan", "jing", "ace", "wing", "mote"]) S.spawn(k, new V(0, 0, 60 + S.foes.length * 20)); S.place(0); S.ev.length = 0; view.update(0.016, 0.016, 0.1); sky.update(camera, 0, prS); rocks.update(camera, 0, true); await (renderer.compileAsync ? renderer.compileAsync(scene, camera).catch(() => {}) : 0); PL.render(scene, camera, null); S.foes.length = 0; view.reset();
  hub(); fade = 0; fadeTo = 1; $("#load").classList.add("off"); setTimeout(() => $("#load").remove(), 900); requestAnimationFrame(loop); if (TEST && qs.has("stage")) launch(+qs.get("stage"), true);
}
function newSim() { S = createSim({ seed: 7, diff: save.diff, auto: save.auto, gun: open(save.gun) ? save.gun : "pulse", pod: open(save.pod) ? save.pod : "swarm", mod: open(save.mod) ? save.mod : "mirror", scanned: { ...save.dex }, bay: save.bay, bayGun: save.bayGun }); M = createMission(S); if (view) view.bind(S); if (view) hud = createHud(S, camera), hud.resize(); }
const GFX = { auto: { name: "自动", desc: "卡的时候自动降清晰度，保流畅" }, sharp: { name: "清晰", desc: "锁定高清晰度，不自动降；发热和耗电会多一些" } };
function gfx() { if (save.gfx === "sharp") { prS = Math.min(devicePixelRatio || 1, 2); PL.bloomOn = true; fin.uBloom.value = 0.5; } else if (quality) prS = quality.pr; resize(); }
function resize() { const w = innerWidth, h = innerHeight; PL.setSize(w, h, prS); camera.aspect = w / h; camera.updateProjectionMatrix(); hud && hud.resize(); if (rocks) rocks.uH.value = (h * prS) / (2 * Math.tan(0.5)); }

// ———————————————— 整备界面 ————————————————
const pick = (id, L, cur, on) => { const box = $(id); box.innerHTML = ""; for (const k in L) { const o = L[k], ok = open(k), b = document.createElement("button"); b.className = (k === cur ? "on" : "") + (ok ? "" : " lk"); b.innerHTML = `<b>${o.name}</b><span>${ok ? o.desc : "扫描或拆解「" + DEX[LOCK[k][0]].name + "」后可用"}</span>`; b.setAttribute("aria-pressed", k === cur); b.disabled = !ok; b.onclick = () => { audio.play("ui", 0.8); on(k); keep(); hubUI(); }; box.append(b); } };
const AUTO = { 2: { name: "自动", desc: "枪口和镜头自动跟目标，你只管走位和判断" }, 1: { name: "辅助", desc: "大致对准就能命中，镜头跟得很轻" }, 0: { name: "手动", desc: "全靠自己瞄提前量" } };
const DD = { easy: { name: "学员", desc: "敌人慢半拍，一次只有一台进攻" }, normal: { name: "标准", desc: "两台会配合着进攻" }, hard: { name: "王牌", desc: "三台同时进攻，反应更快，伤害更高" } };
function shipHome() { if (ship) { ship.group.position.copy(CARRIER.p); ship.group.rotation.set(0, 0, 0); } }
function hubUI() {
  pick("#sGun", GUNS, save.gun, (k) => (save.gun = k)); pick("#sPod", PODS, save.pod, (k) => (save.pod = k)); pick("#sMod", MODS, save.mod, (k) => (save.mod = k)); pick("#sDiff", DD, save.diff, (k) => (save.diff = k)); pick("#sAuto", AUTO, String(save.auto), (k) => (save.auto = +k));
  { const el = $("#sBay"); el.innerHTML = ""; $("#partN").textContent = `零件 ${save.parts}`; for (const [k, name, desc] of [["bay", "重型弹舱", "飞机形态的重型弹多带一发"], ["bayGun", "机炮供弹", "飞机形态的机炮伤害 +15%"]]) { const lv = save[k], cost = 2 + lv, b = document.createElement("button"); b.className = lv >= 3 ? "on" : ""; b.innerHTML = `<b>${name} · ${lv}/3</b><span>${desc}${lv >= 3 ? "（已满）" : ` · 需要 ${cost} 个零件`}</span>`; b.disabled = lv >= 3 || save.parts < cost; b.onclick = () => { save.parts -= cost; save[k]++; keep(); audio.play("card", 0.8); hubUI(); }; el.append(b); } }
  const dx = $("#dex"); dx.innerHTML = ""; for (const k in DEX) { const d = DEX[k], on = save.dex[k], q = document.createElement("div"); q.className = on ? "" : "un"; q.innerHTML = on ? `<b>${d.name}</b><i>${d.role}</i><p>${d.tip}</p>` : `<b>？？？</b><i>未扫描</i><p>战斗中按住扫描，读出它的弱点。</p>`; dx.append(q); }
  const r = $("#bCont"); r.hidden = !(save.reach > 0); if (save.reach > 0) r.querySelector("span").textContent = STAGES[save.reach].title;
}
function hub() { mode = "hub"; document.body.dataset.mode = "hub"; input.on = false; input.release(); document.exitPointerLock && document.exitPointerLock(); hubUI(); newSim(); S.place(0); if (ship) { M.deck(); shipHome(); } view.reset(); view.me.anim.reset(); fadeTo = 1; fin.uBars.value = 0; ans = 0; sky.uAns.value = 0; cine = null; say(null); hint(null); if (audio) audio.music("s_deck"); }
document.querySelectorAll("#tabs button").forEach((b) => (b.onclick = () => { audio.play("ui", 0.7); document.querySelectorAll("#tabs button").forEach((q) => q.classList.toggle("on", q === b)); document.querySelectorAll("#hub .tab").forEach((q) => (q.hidden = q.id !== b.dataset.t)); }));
$("#bGo").onclick = () => start(0); $("#bCont").onclick = () => start(save.reach);
async function start(i) { if (mode !== "hub") return; mode = "story"; audio.unlock(); shell && shell.full(); audio.play("launch", 0.8); fadeTo = 0; document.body.dataset.mode = "story"; if (i === 0) await story(OPENING); launch(i); }
/** 开场白：一句一句出，点一下跳到下一句 */
function story(L) { return new Promise((ok) => { const el = $("#story"); el.hidden = false; let i = -1, tm; const next = () => { clearTimeout(tm); i++; if (i >= L.length) { el.hidden = true; el.onclick = null; removeEventListener("keydown", key); ok(); return; } const p = el.querySelector("p"); p.classList.remove("on"); setTimeout(() => { p.textContent = L[i]; void p.offsetWidth; p.classList.add("on"); }, 260); tm = setTimeout(next, 1700 + L[i].length * 125); }, key = (e) => { if (e.key === "Enter" || e.key === " ") next(); }; el.onclick = next; addEventListener("keydown", key); next(); }); }
function launch(i, quick) { newSim(); view.reset(); hurts = []; seen = {}; hintQ = []; hint(null); hud.clearNums(); M.start(i); mode = "play"; document.body.dataset.mode = "play"; input.on = true; input.release(); if (!input.touch) input.lockPtr(); fade = 0; fadeTo = 1; slowT = 0; ans = 0; sky.uAns.value = 0; lookRing = 0; if (!quick) audio.unlock(); }

// ———————————————— 文字 ————————————————
const SM = { hangar: "s_deck", calm: "s_cruise", battle: "s_battle", boss: "s_ace", final: "s_final", dawn: "s_dawn" };
const WHO = { ran: ["岳燃", "#ffb070"], ji: ["白霁", "#9fd8ff"], yan: ["雨燕编队", "#9be8c8"], cap: ["长明号", "#f2e6c0"], zhi: ["沈知潮", "#8fe6ff"], xi: ["阿汐", "#ffd08a"], deng: ["老灯", "#d8dfe4"], shi: ["蚀", "#ff6a52"], wan: ["沈晚舟 · 录音", "#c9f0d8"] }; let sayT = 0;
function say(who, text, d) { const el = $("#say"); if (!who) { el.classList.remove("on"); sayT = 0; return; } const [n, c] = WHO[who]; el.querySelector("b").textContent = n; el.style.setProperty("--w", c); el.querySelector("span").textContent = text; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); sayT = Math.max(d, 1.2 + text.length * 0.13); audio.play("type", 0.4); }
const dev = () => (input.touch ? 0 : input.pad ? 2 : 1), KN = { vent: ["散热", "R", "B"], scan: ["扫描", "V", "Y"], melee: ["近战", "F", "X"], form: ["变形", "G", "Back"], mis: ["导弹", "E", "RB"], guard: ["护盾", "Q", "LB"], boost: ["推进", "Shift", "A"], fire: ["射击", "左键", "RT"] };
/** short = 只要键名；否则带「按住」 */
const kn = (k, short) => (short ? (dev() ? "按 " : "点") + KN[k][dev()] : (dev() ? "按住 " : "按住「") + KN[k][dev()] + (dev() ? " " : "」"));
const key = (k) => (dev() ? `<kbd>${KN[k][dev()]}</kbd>` : `「${KN[k][0]}」`);
const HINT = {
  fire: () => `大致朝向它们，按住${key("fire")}。枪口会自动跟上`, mis: () => `一大群？按住${key("mis")}，圈里的目标会一个个锁上，放开就全打出去`, dash: () => `点一下${key("boost")}是闪避，闪的一瞬间打不中你；按住是加速`,
  guard: () => `${key("guard")}举盾。快被打中的那一刻才按，会把子弹弹回去`, flank: () => `它转身很慢。按住${key("boost")}绕到背后，打亮着的喷口`, cover: () => (dev() ? "红线停住就要开火：躲到石头后面，或横着闪一下" : "红线停住就要开火：躲石头后面，或横着闪一下"),
  team: () => "「壁」面朝岳燃的时候，背对着你。这时候打它的喷口",
  jet: () => `那台「信使」要去报信，人形追不上。按${key("form")}变成飞机去追`,
  jet2: () => `飞机形态：${key("boost")}滚转能甩掉导弹；按住${key("mis")}看落点，放开投重型弹；${key("melee")}变回人形顺势一刀`,
  salvage: () => `靠近残骸按住${key("scan")}，拆零件修装甲`, scan: () => `按住${key("scan")}`, jam: () => "它周围锁不上，也不会自动跟枪。把准星压在天线环上自己打，或者先贴近", ace: () => `它突进、刀光一闪时按${key("guard")}，弹开它就会露出破绽`,
  vent: () => `准星右边烧进黄色热区了：按${key("vent")}，立刻冷却，还会短时间增伤`, part: () => (dev() === 1 ? "滚轮切换要打的部位：喷口、武器、核心" : dev() ? "十字键左右切换要打的部位" : "点「部位」切换要打的地方：喷口、武器、核心"), exec: () => `它撑不住了。靠近按${key("melee")}处决`, next: () => (dev() === 1 ? "<kbd>Tab</kbd> 换目标" : dev() ? "按下右摇杆换目标" : "双击右半边屏幕换目标") };
function hint(k) { const el = $("#tut"); if (!k) { el.classList.remove("on"); hintT = 0; return; } if (seen[k]) return; seen[k] = 1; hintQ.push(k); }
const big = (a, b, c = "") => { const el = $("#big"); el.className = c; el.innerHTML = `<b>${a}</b><span>${b || ""}</span>`; void el.offsetWidth; el.classList.add("on"); }, toast = (s, c = "") => { const q = document.createElement("div"); q.className = c; q.innerHTML = s; $("#toast").append(q); setTimeout(() => q.remove(), 3400); while ($("#toast").children.length > 3) $("#toast").firstChild.remove(); };
function learn(kind) { if (!save.dex[kind]) { save.dex[kind] = 1; toast(`图鉴 · ${DEX[kind].name}　${DEX[kind].tip}`, "dx"); } S.scanned[kind] = 1; const g = DEX[kind].gives; if (g && !save.unl[g[1]]) { save.unl[g[1]] = 1; const L = { gun: GUNS, pod: PODS, mod: MODS }[g[0]]; toast(`研究完成 · <b>${L[g[1]].name}</b>　下次出击可以装上`, "un"); audio.play("unlock", 0.8); } keep(); }

// ———————————————— 内核事件 → 声音、界面、演出 ————————————————
const c1 = new V(), c2 = new V(); const at3 = (p, g = 1) => { c1.copy(p).sub(camera.position); const d = c1.length(); return [g * clamp(1.15 - d / 700, 0.12, 1), clamp(c1.normalize().dot(c2.setFromMatrixColumn(camera.matrixWorld, 0)), -0.8, 0.8)]; }, sfx = (n, g = 1, p, r) => { if (p) { const [q, pan] = at3(p, g); audio.play(n, q, pan, r); } else audio.play(n, g, 0, r); };
function onEv(e) {
  view.on(e);
  switch (e.t) {
    case "shot": sfx({ pulse: "shot", rail: "rail", scatter: "cannon", jet: "smg" }[e.gun], e.gun === "pulse" ? 0.42 : 0.85); break; case "charge": sfx("chargeup", 0.5); break; case "eshot": sfx("eshot", 0.45, e.p); break;
    case "dmg": hud.num(e); if (e.kind === "ally") break; if (e.kind === "gun") sfx(e.weak ? "tick" : "mhit", e.crit ? 0.6 : 0.3); if (e.shield) sfx("block", 0.25, e.p); break; case "deflect": sfx("block", 0.8, e.p, 1.3); break;
    case "over": sfx("steam", 1); sfx("alarm", 0.35); toast("过热 · 三秒内不能开火和推进", "bad"); break; case "cooled": sfx("reload", 0.6); break; case "vent": sfx("steam", e.good ? 0.9 : 0.5); if (e.good) { sfx("awaken", 0.45); toast("完美散热", "ok"); } break; case "save": sfx("awaken", 0.5); toast("抢救成功", "ok"); break; case "ventBad": sfx("empty", 1); break;
    case "hurt": sfx("hurt", clamp(0.4 + e.d / 200, 0, 1)); hurts.push({ p: e.from, t: 1.1 }); if (hurts.length > 4) hurts.shift(); hud.flashWarn("dir", 1.1); if (MOBILE && navigator.vibrate) navigator.vibrate(clamp(e.d * 0.4, 12, 90)); break;
    case "parry": sfx("parry", 1); toast("弹反", "ok"); break; case "block": sfx("guard", 0.6); break; case "guard": sfx("servo", 0.3); break; case "dodge": sfx("dodge", 0.35); break; case "dash": sfx("dash", 0.8); break; case "fdash": sfx("whoosh", 0.7, e.f.p); break; case "clash": sfx("parry", 0.8, e.p, 0.7); toast("被挡回来了 · 别砍正面", "bad"); break;
    case "slash": sfx(e.n === 2 ? "slash2" : "slash", 0.8); break; case "cut": sfx(e.n === 2 ? "cleave2" : "cleave", 0.9); break; case "mark": sfx("lock", 0.5, null, 0.9 + e.n * 0.05); break; case "missiles": sfx("missiles", 0.9); break; case "noMark": sfx("empty", 0.7); toast(e.jam ? "被干扰，锁不上" : "没有锁到目标：按久一点，让目标留在圈里", "bad"); break; case "pop": sfx("boom", 0.4, e.p); break; case "emis": sfx("missile", 0.8, e.f.p); toast("导弹来袭 · 绕到石头后面", "bad"); break; case "flare": sfx("burst", 0.3, e.p); toast("它放了诱饵", ""); break;
    case "break": sfx("break", 1, e.p); toast(`${DEX[e.f.kind].name} · ${e.q.name}已打坏`, "ok"); break; case "stagger": sfx("slam", 0.6, e.f.p); break; case "foeOver": sfx("steam", 0.8, e.f.p); if (e.f.T.parts) toast(`${DEX[e.f.kind].name}过热了 · 趁现在`, "ok"); break; case "crash": sfx("slam", 0.9, e.p); toast("它撞上了石头", "ok"); break;
    case "kill": sfx(e.f.T.small ? "boom" : "boom2", e.f.T.small ? 0.7 : 1, e.f.p); if (e.f.flee && e.how !== "fled") { save.parts += 2; keep(); toast("截住信使 · 零件 +2", "ok"); } if (!e.f.T.small) toast(`击破 · ${DEX[e.f.kind].name}`, "ok"); break; case "exec": sfx("iai", 1); cinematic(1.25); break; case "execHit": sfx("cleave2", 1); break;
    case "tele": sfx({ rush: "horn", snipe: "chargeup", pulse: "relay", deflect: "slash", lunge: "blink", mis: "lock" }[e.kind] || "beep", e.kind === "rush" ? 0.4 : 0.8, e.f.p, e.kind === "rush" ? 1.7 : undefined); break; case "aimLock": sfx("beep", 0.9); break; case "snipe": sfx("beam", 1, e.b); break; case "rush": case "lunge": sfx("whoosh", 1, e.f.p); break; case "pulse": sfx("tide", 0.8, e.p); break;
    case "aslash": sfx("slash", 0.5, e.p); break; case "ashot": if (e.big) sfx("cannon", 0.5, e.p); else if (Math.random() < 0.3) sfx("smg", 0.5, e.p); break; case "flak": sfx("boom", 0.35, e.p); break; case "link": info.link = e.on; if (!e.on) { sfx("alarm", 0.5); toast("链路中断 · 自动跟枪失效", "bad"); } break; case "carrier": if (ship) { ship.group.position.copy(e.p); ship.group.lookAt(S.site.p.x, e.p.y, S.site.p.z); } sfx("horn", 0.9); big("长明号", "全舰火力支援"); break;
    case "ally": if (e.k === "in" && e.a.kind === "sui") toast("援军 · 岳燃的「燧」", "ok"); if (e.k === "in" && e.a.kind === "ting") toast("援军 · 白霁的「霆」", "ok"); if (e.k === "down") sfx("alarm", 0.4); break;
    case "form": sfx("servo", 0.9); sfx(e.jet ? "launch" : "land", 0.5); if (e.jet && !seen.jet2) { seen.jet2 = 1; hintQ.push("jet2"); } break; case "roll": sfx("dash", 0.8); if (e.n) toast(`甩掉 ${e.n} 枚导弹`, "ok"); break; case "bomb": sfx("cannon", 0.9); break; case "blast": sfx("boom2", 1, e.p); view.addShake(0.5); break; case "noBomb": sfx("tick", 0.7); toast("重型弹用完了 · 正在装填"); break; case "bombUp": sfx("tick", 0.5); break;
    case "cat": sfx("launch", 1); view.addShake(0.5); break; case "catOff": sfx("dash", 1); big("夜航一号", "弹射升空"); break;
    case "courier": big("信使", "变形追击", "red"); break;
    case "fled": toast("信使逃走了 · 敌方增援", "bad"); sfx("alarm", 0.5); break;
    case "bump": sfx("land", 0.5 * e.k); break; case "scan": sfx("servo", 0.6); break; case "scanned": sfx("card", 0.8); learn(e.kind); break; case "salvage": sfx("heal", 0.8); save.parts++; keep(); toast("拆到零件 · 装甲 +220", "ok"); learn(e.T.kind); break; case "poi": sfx("card", 1); break; case "target": sfx("tick", 0.6); break; case "part": sfx("tick", 0.5); break;
    case "phase2": sfx("roar", 0.8, null, 1.3); cinematic(2.2, foeShot(e.f, 40, 1)); big("第二形态", "它不再等你先动手", "red"); break;
    case "say": say(e.who, e.text, e.d); break; case "goal": $("#goal").innerHTML = `<b>${e.h}</b><span>${e.s || ""}</span>`; $("#goal").classList.remove("on"); void $("#goal").offsetWidth; $("#goal").classList.add("on"); break; case "tut": hint(e.k); break; case "pinned": toast("停着不动 · 被集火锁定", "bad"); sfx("alarm", 0.35); break; case "music": audio.music(e.n && (SM[e.n] || e.n)); break;
    case "stage": big(e.title, e.sub); sfx("mission", 0.6); save.reach = Math.max(save.reach, e.i); keep(); shipHome(); nextName = ""; view.reset(); break; case "intro": big(DEX[e.f.kind].name, DEX[e.f.kind].role, "red"); break; case "travel": nextName = e.next.title; sfx("clear", 0.5); break;
    case "aceIn": cinematic(5, foeShot(e.f, 34, 0)); break; case "log": sfx("relay", 0.8); break; case "answer": lookRing = 1; cinematic(9); sfx("relay", 0.6); break; case "end": end(); break; case "dead": dead(); break;
  }
}
/** 演出：隐藏操作界面，加上下黑边；fn(camera, k) 可以接管镜头 */
function cinematic(d, fn) { cine = { t: 0, d, fn }; }
const foeShot = (f, D, w) => (cam, k, raw) => { const F = f.F, a = w ? lerp(0.5, -0.3, k) : lerp(-0.7, 0.35, sm(k)), d = w ? lerp(46, 30, sm(k)) : lerp(80, D, sm(k * 1.1)); c1.copy(F).multiplyScalar(Math.cos(a) * d).addScaledVector(f.X, Math.sin(a) * d).addScaledVector(f.U, lerp(-6, 4, k)).add(f.p); S.W.push(c1, 5); cam.position.copy(c1); c2.copy(f.p).addScaledVector(f.U, 3); cam.up.set(0, 1, 0); cam.lookAt(c2); };

function dead() { audio.play("fail", 0.9); audio.music(null); input.on = false; setTimeout(() => { if (mode !== "play") return; mode = "dead"; document.body.dataset.mode = "dead"; document.exitPointerLock && document.exitPointerLock(); $("#dTip").textContent = TIPS[Math.floor(Math.random() * TIPS.length)]; $("#dAid").textContent = M.fails ? `连败支援：下一次受到的伤害再少一成二（现在 −${Math.round((1 - (S.aid || 1)) * 100)}%）` : "再来一次，会有一点支援"; $("#bRetry").focus({ preventScroll: true }); }, 1500); }
const TIPS = ["正面打不动，就换个方向。", "热量烧进黄色区再散热，比一直忍着划算。", "红线停住的那一刻才需要闪。早闪了，它会重新瞄。", "蜂群很吵，但真正要命的是精英机。先看清谁在准备进攻。", "举盾太早只能挡，快被打中才举，能弹回去。", "它们也会过热。逼它一直动。", "残骸能修装甲，别急着赶路。"];
$("#bRetry").onclick = () => { audio.play("ui"); view.reset(); hud.clearNums(); M.retry(); mode = "play"; document.body.dataset.mode = "play"; input.on = true; input.release(); if (!input.touch) input.lockPtr(); fade = 0; };
function end() { input.on = false; fadeTo = 0; setTimeout(() => { mode = "end"; document.body.dataset.mode = "end"; document.exitPointerLock && document.exitPointerLock(); const s = S.stat, acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 0, m = Math.floor(s.time / 60), sec = Math.round(s.time % 60); save.reach = 0; const b = save.best; if (!b || s.time < b.time) save.best = { time: s.time, diff: save.diff }; keep(); $("#rows").innerHTML = [["用时", `${m} 分 ${sec} 秒`], ["命中率", acc + "%"], ["打坏部位", s.parts], ["完美散热", s.vent], ["弹反", s.parry], ["处决", s.exec], ["过热", s.over + " 次"], ["受到伤害", Math.round(s.dmg)]].map(([a, c]) => `<div><dt>${a}</dt><dd>${c}</dd></div>`).join(""); $("#bAgain").focus({ preventScroll: true }); }, 2200); }
$("#bAgain").onclick = () => { audio.play("ui"); hub(); }; document.querySelectorAll(".toHub").forEach((b) => (b.onclick = () => { audio.play("ui"); pause(false); hub(); }));
function pause(p) { if (p === paused || (p && mode !== "play")) return; paused = p; document.body.classList.toggle("paused", p); audio.pause(p); input.release(); if (p) { document.exitPointerLock && document.exitPointerLock(); setUI(); } else if (mode === "play" && !input.touch) input.lockPtr(); }
$("#bPause").onclick = () => pause(true); $("#bPart").onclick = () => { const q = S.P.tgt; if (q && q.parts.length) S.partNext = 1; }; $("#pGo").onclick = () => pause(false); $("#pRe").onclick = () => { pause(false); view.reset(); hud.clearNums(); M.start(M.i); fade = 0; }; addEventListener("keydown", (e) => { if (paused && (e.code === "Escape" || e.code === "KeyP")) { e.preventDefault(); pause(false); } }); document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); }); document.addEventListener("pointerlockchange", () => { if (!document.pointerLockElement && mode === "play" && !paused && !input.touch && !input.pad && !cine && !S.P.dead && !TEST) pause(true); });
function setUI() { pick("#pGfx", GFX, save.gfx || "auto", (k) => { save.gfx = k; gfx(); setUI(); }); pick("#pAuto", AUTO, String(S.o.auto), (k) => { save.auto = S.o.auto = +k; setUI(); }); $("#pSens").value = save.sens; $("#pMute").textContent = audio.muted ? "声音：关" : "声音：开"; } $("#pSens").oninput = (e) => { save.sens = input.sens = +e.target.value; keep(); }; $("#pMute").onclick = () => { audio.setMuted(!audio.muted); setUI(); }; $("#bMute").onclick = () => { audio.setMuted(!audio.muted); $("#bMute").classList.toggle("off", audio.muted); }; $("#bMute").classList.toggle("off", audio.muted);

// ———————————————— 主循环 ————————————————
let accH = 0; const info = { k: kn, hurts: [], hide: false, next: "", link: true };
function loop(now) { requestAnimationFrame(loop); const raw = Math.min(0.1, Math.max(0.001, (now - last) / 1000 || 0.016)); last = now; if (paused || document.hidden) return; tickFrame(raw); if (save.gfx !== "sharp") quality.tick(raw); }
function tickFrame(raw) {
  time += raw; frame++; const P = S.P; let dt = raw;
  if (mode === "play" || mode === "dead" || mode === "end") {
    if (S.slow > slowT) slowT = S.slow; S.slow = 0; slowT = Math.max(0, slowT - raw); const ts = slowT > 0 ? 0.16 : P.exec ? 0.85 : 1; dt = raw * ts; const n = Math.max(1, Math.ceil(dt / 0.0175)), h = dt / n; let I = input.read(raw); if (I.pause) pause(true); if (input.take("pause")) { pause(true); return; }
    if (cine) { cine.t += raw; if (cine.t >= cine.d) cine = null; I = { mx: 0, my: 0, mz: 0, yaw: 0, pitch: 0 }; if (lookRing) { const k = ex(raw, 1.6); P.yaw = wrap(P.yaw + wrap(Math.atan2(PLANET.x, PLANET.z) + 0.18 - P.yaw) * k); P.pitch += (0.06 - P.pitch) * k; ans = Math.min(1, ans + raw * 0.17); sky.uAns.value = ans; } }
    if (S.partNext) { I.part = 1; S.partNext = 0; } if (window.__bot) I = window.__bot(dt) || I;
    for (let i = 0; i < n; i++) { S.step(h, I); if (i === 0) I = { ...I, yaw: 0, pitch: 0, dash: false, guardP: false, melee: false, vent: false, next: false, part: 0 }; const L = S.ev; S.ev = []; for (const e of L) onEv(e); }
    if (P.heat >= S.HOT[0] && !seen.vent) hint("vent"); if (P.tgt && P.tgt.parts.length && P.lock >= 1 && S.stage >= 1 && S.t > 0 && !seen.part && !hintQ.length && hintT <= 0) hint("part"); if (S.canExec(P.tgt)) hint("exec");
  } else S.t += raw;
  // 提示逐条出，互不打断
  if (hintT > 0) { hintT -= raw; if (hintT <= 0) $("#tut").classList.remove("on"); } else if (hintQ.length && mode === "play" && !cine) { const k = hintQ.shift(); $("#tut").innerHTML = HINT[k](); $("#tut").classList.add("on"); hintT = 6.5; } if (sayT > 0) { sayT -= raw; if (sayT <= 0) $("#say").classList.remove("on"); }
  // 画面
  let extra = null; if (mode === "hub" || mode === "story" || mode === "load") { orbit += raw * 0.05; extra = (cam) => { const a = Math.sin(orbit) * 0.35 + 2.62, wide = cam.aspect > 1.2; if (ship) c1.set(Math.sin(a * 0.5 + 1.2) * 16 + 4, 26, 74).add(P.p); else c1.set(Math.sin(a) * 33, 5, Math.cos(a) * 33).add(P.p); cam.position.copy(c1); c2.copy(P.p); c2.y += 0.5; cam.lookAt(c2); if (wide) cam.rotateY(-0.30); }; view.me.anim.st; }
  if (cine && cine.fn) extra = (cam) => cine && cine.fn(cam, cine.t / cine.d, raw);
  fade += clamp(fadeTo - fade, -raw * 1.3, raw * 1.3); fin.uFade.value = fade; fin.uBars.value += ((cine ? 1 : 0) - fin.uBars.value) * ex(raw, 7); document.body.classList.toggle("cine", !!cine);
  view.update(dt, raw, time, extra); sky.update(camera, time, prS); rocks.update(camera, time, false); dock.update(time); port.update(time, prS); ship && ship.update(time, camera, 0.6); dust.update(camera, P.v); fin.uTime.value = time; if (frame % (tier.name === "low" ? 2 : 1) === 0) renderer.shadowMap.needsUpdate = true;
  const sp = P.exec ? 0 : P.dashT > 0 ? 0.55 : P.boost ? 0.32 : 0; fin.uSpeed.value += (sp - fin.uSpeed.value) * ex(raw, 8); for (const [k, r] of [["uRadial", 5], ["uImpact", 11], ["uCA", 5], ["uHurt", 3]]) fin[k].value *= Math.exp(-raw * r); if (P.buff > 0) fin.uCA.value = Math.max(fin.uCA.value, 0.08); fin.uSat.value = P.hp < P.max * 0.25 && mode === "play" ? 0.7 : 1.06;
  PL.render(scene, camera, c1.copy(camera.position).addScaledVector(SUN, 4000));
  if (mode === "play") { info.hide = !!cine; info.next = nextName; info.hurts = hurts = hurts.filter((q) => q.t > 0); hud.draw(raw, time, M, info); uiTick(); }
}
let uT = 0; const EL = { part: $("#bPart b"), mis: $("#bMis"), vent: $("#bVent"), melee: $("#bMelee"), scan: $("#bScan"), fire: $("#bFire"), form: $("#bForm"), misT: $("#bMis span"), melT: $("#bMelee span"), bstT: $(".b.boost span"), jet: false };
function uiTick() { if (time - uT < 0.08) return; uT = time; const P = S.P; EL.mis.style.setProperty("--cd", P.misCd > 0 ? P.misCd / S.K.cd : 0); EL.vent.classList.toggle("hot", P.heat >= S.HOT[0] && P.heat <= S.HOT[1] || P.over > 0 && !!P.overTry); EL.melee.classList.toggle("hot", !!S.canExec(P.tgt)); const near = S.wrecks.some((w) => !w.k && w.p.distanceTo(P.p) < 150) || (S.poi && !S.poi.k && S.poi.p.distanceTo(P.p) < 150); EL.scan.classList.toggle("hot", near); EL.part.textContent = P.tgt && P.tgt.parts.length ? (P.part === "auto" ? "自动" : P.tgt[P.part] ? P.tgt[P.part].name : "自动") : "—"; EL.fire.classList.toggle("dead", P.over > 0); EL.form.classList.toggle("lit", !!P.jet); if (EL.jet !== !!P.jet) { EL.jet = !!P.jet; document.body.classList.toggle("jet", EL.jet); EL.misT.textContent = EL.jet ? "重型弹" : "导弹"; EL.melT.textContent = EL.jet ? "变形斩" : "近战"; EL.bstT.textContent = EL.jet ? "滚转" : "推进"; } }

if (MOBILE) document.body.classList.add("mob"); fin.uExp.value = 1.0; fin.uCool.value = 0.6; fin.uBloom.value = 0.5;
boot().catch((e) => { console.error(e); $("#ldT").innerHTML = "载入失败，请检查网络后刷新<br><small style=\"opacity:.6;font-size:11px\">" + String((e && e.message) || e).replace(/[<&]/g, "").slice(0, 140) + "</small>" + "<br><button id=\"ldR\" style=\"margin-top:10px;padding:8px 18px;border:1px solid #6cf;background:none;color:#cfe;border-radius:6px;font-size:14px\">清缓存重试</button>"; document.getElementById("ldR").onclick = function () { (window.caches ? caches.keys().then(function (k) { return Promise.all(k.map(function (n) { return caches.delete(n); })); }) : Promise.resolve()).catch(function () {}).then(function () { location.replace(location.pathname + "?r=" + Date.now()); }); }; });
if (TEST) window.__s = { get S() { return S; }, get M() { return M; }, get view() { return view; }, camera, PL, input, get mode() { return mode; }, launch, start, hub, tickFrame, pause, get paused() { return paused; }, set paused(v) { paused = v; }, sky, save, rocks: () => rocks, V, setAns(v) { ans = v; sky.uAns.value = v; } };
