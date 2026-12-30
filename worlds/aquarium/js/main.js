// 鱼 · 水族箱：主程序（渲染、交互、云养进度、界面）
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { autoQuality } from "../../../shared/perf.js";
import { T, U, clamp, lerp } from "./gfx.js";
import { SP, SPECIES, MAX_FISH } from "./data.js";
import { loadState, saveState, newState, catchUp, awayStories, advance, makeFish, dayKey, algaeMean, avg, AG } from "./state.js";
import { Env, phaseName, THEMES } from "./env.js";
import { FX } from "./fx.js";
import { Scape } from "./scape.js";
import { School, Food, Fish } from "./fish.js";
import { audio } from "./audio.js";
import { fishThumb } from "./thumbs.js";
import { Editor } from "./editor.js";
import { FISH_PHOTOS } from "./fish-photos.js";
const PHOTO_KEY = { neon: "neon", betta: "betta", angel: "angel", discus: "discus", guppy: "guppy", goldfish: "goldfish", zebra: "zebra", oto: "oto", shrimp: "cherry" };

/* 作为水族馆的「水草厅」嵌在馆里时：把照料动作告诉外层，外层告诉这里今天该做什么 */
const EMB = new URLSearchParams(location.search).has("hall") && parent !== window;
const tell = (m, v) => { if (EMB) parent.postMessage({ aq: m, v }, location.origin); };
if (EMB) document.documentElement.classList.add("emb");
let forceWater = false;
const $ = (s) => document.querySelector(s);
const A = window.WXArcade || { getStardust: () => 0, addStardust: () => 0, spendStardust: () => false, unlock: () => false, achievements: () => [], on() {} };
const loadEl = $("#load");
const say = (t) => { if (loadEl) loadEl.textContent = t; };

/* ---------------- 存档 ---------------- */
let state = loadState();
const fresh = !state;
if (!state) state = newState();
const summary = fresh ? null : catchUp(state);
if (!state.gifted) { state.gifted = true; if (A.getStardust() === 0) A.addStardust(20, "aquarium"); }
let gifted2 = 0;
if (!state.school2) { // 老朋友的鱼缸：补送一群红绿灯，让鱼群真正成群
  state.school2 = true;
  while (gifted2 < 9 && state.fish.length < 34) { state.fish.push(makeFish(state, "neon", { happy: 80 })); gifted2++; }
}
saveState(state);

/* ---------------- 渲染器 ---------------- */
const canvas = $("#scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: false }); renderer.debug.checkShaderErrors = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a171c);
scene.fog = new THREE.Fog(0x2b6a86, 10, 34);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 200);
const target = new THREE.Vector3(0, 2.75, 0.4);

// 环境光照（给湿润鱼体、眼睛和玻璃提供柔和的反射）
function relight() {
  const es = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = mix(vec3(0.05, 0.12, 0.16), vec3(0.45, 0.7, 0.85), smoothstep(-0.4, 0.4, y)); c = mix(c, vec3(1.6, 1.55, 1.45), smoothstep(0.75, 0.95, y)); gl_FragColor = vec4(c, 1.0); }" }));
  es.add(sky);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(es, 0.03).texture; pm.dispose();
}
relight();
/* 显卡画面被系统收走又还回来：反光重拍一张，接着看 */
window.__glBack = { hold() { document.body.classList.add("nopic"); }, redo() { relight(); q.reset(); q.pause(4); document.body.classList.remove("nopic"); } };
say("正在铺底床…");
const env = new Env(scene);
const scape = new Scape(scene, env);
scape.load(state.layout);
U.uAlgae.value = algaeMean(state) * 0.5;

const W = {
  env, night: 0, hide: [], obst: [],
  ground: (x, z) => scape.ground(x, z),
  onEat: (f) => onEat(f),
};
Object.defineProperty(W, "hide", { get: () => scape.hide });
Object.defineProperty(W, "obst", { get: () => scape.obst });
const food = new Food(scene, W); W.food = food;
say("鱼儿们正在入缸…");
const school = new School(scene, W);
school.sync(state.fish);
const fx = new FX(scene, W);
if (!THEMES.some((t) => t.id === state.settings.theme)) state.settings.theme = "natural";
env.theme = state.settings.theme;

/* 后期：景深（选中鱼时）→ 泛光 → 输出 → 颗粒与暗角 */
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: (window.devicePixelRatio || 1) > 1.4 ? 2 : 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
// 安全过滤：个别 GPU 上着色器偶尔算出 NaN/无穷大，泛光会把它扩散成大片黑块；在泛光之前把这些像素清掉
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); bool bad = !(c.r == c.r) || !(c.g == c.g) || !(c.b == c.b) || !(c.a == c.a) || any(greaterThan(abs(c), vec4(1e4))); gl_FragColor = bad ? vec4(0.0, 0.0, 0.0, 1.0) * 0.0 + vec4(0.02, 0.06, 0.07, 1.0) : min(c, vec4(32.0)); }",
}));
const bokeh = new BokehPass(scene, camera, { focus: 15, aperture: 0.0016, maxblur: 0.006 });
bokeh.enabled = false; composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.5, 0.93);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grain = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.035 }, uVig: { value: 0.9 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; uniform float uTime; uniform float uGrain; uniform float uVig; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      float n = h(vUv * 1000.0 + fract(uTime * 7.3) * 100.0) - 0.5;
      c.rgb += n * uGrain * (1.0 - dot(c.rgb, vec3(0.3)));
      vec2 d = vUv - 0.5; c.rgb *= 1.0 - dot(d, d) * uVig;
      gl_FragColor = c; }`,
});
composer.addPass(grain);

let maxPR = (window.devicePixelRatio || 1) < 1.5 ? 1.5 : Math.min(2.5, window.devicePixelRatio);
let curPR = 1, started = false, studioFish = null;
const q = autoQuality({
  id: "aquarium-fresh3", maxPR, cap: 2.5, start: 2.1, crisp: maxPR > 2.4 ? 1.7 : devicePixelRatio > 1.4 ? Math.min(1.5, maxPR) : 0, slowMs: devicePixelRatio > 1.4 ? 20 : 30,
  setPR: (pr) => { curPR = pr; renderer.setPixelRatio(pr); composer.setPixelRatio(pr); if (started) resize(); },
  setBloom: (on) => { bloom.enabled = on; },
});

/* ---------------- 相机 ---------------- */
let baseDist = 16;
function fit() {
  const w = innerWidth, h = innerHeight, asp = w / h;
  camera.aspect = asp; camera.fov = asp < 0.8 ? 44 : 36; camera.updateProjectionMatrix();
  const t = Math.tan((camera.fov * Math.PI) / 360);
  const vH = asp < 0.8 ? 5.0 : 6.0, vW = asp < 0.8 ? 3.9 : 8.2;
  baseDist = Math.max(vH / 2 / t, vW / 2 / (t * asp));
  if (!studioFish) { controls.minDistance = Math.max(4.5, baseDist * 0.32); controls.maxDistance = baseDist * 1.08; }
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  fit();
}

/* ---------------- 交互 ---------------- */
let mode = "view"; // view | feed | clean | trim | edit
let savedView = null, wipeStart = 0;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null, wiping = false, editorDrag = false, wipeN = 0, lastAlgaeDraw = 0;
function rayAt(x, y) { ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray; }
const planeHit = (n, c) => { const p = new THREE.Plane(n, -c), v = new THREE.Vector3(); return ray.ray.intersectPlane(p, v) ? v : null; };
const cursor = $("#cursor");

let lastStir = 0;
function waterPoint(x, y) {
  rayAt(x, y);
  const p = planeHit(new THREE.Vector3(0, 0, 1), 0.8);
  if (!p || Math.abs(p.x) > T.X1 - 0.15 || p.y < scape.ground(clamp(p.x, T.X0, T.X1), 0.8) + 0.1 || p.y > T.WATER - 0.1) return null;
  return p;
}
canvas.addEventListener("pointerdown", (e) => {
  audio.start(); syncSound();
  if (saver) { stopSaver(); down = null; return; }
  if (!themesEl.hidden) themesEl.hidden = true;
  down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  if (mode === "clean") { wiping = true; controls.enabled = false; wipeAt(e.clientX, e.clientY); }
  if (mode === "edit" && editor.down(e, rayAt(e.clientX, e.clientY))) { editorDrag = true; controls.enabled = false; }
});
addEventListener("pointermove", (e) => {
  cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  if (wiping && down && e.pointerId === down.id) wipeAt(e.clientX, e.clientY);
  if (editorDrag) editor.move(e, rayAt(e.clientX, e.clientY));
  // 夜光时拖动手指：沿途搅起一串星光
  if (down && e.pointerId === down.id && mode === "view" && !saver && W.glow > 0.25 && e.target === canvas) {
    const now = performance.now();
    if (now - lastStir > 45) { lastStir = now; const p = waterPoint(e.clientX, e.clientY); if (p) fx.stir(p, q.level <= 1 ? 9 : 5, 0.7); }
  }
});
addEventListener("pointerup", (e) => {
  if (!down || e.pointerId !== down.id) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dtp = performance.now() - down.t;
  if (editorDrag) { editor.up(e); editorDrag = false; }
  if (wiping) { wiping = false; finishWipe(); }
  controls.enabled = mode !== "clean";
  if (e.target === canvas && moved < 9 && dtp < 500) tap(e.clientX, e.clientY);
  down = null;
});
addEventListener("pointercancel", () => { down = null; wiping = false; editorDrag = false; controls.enabled = mode !== "clean"; });

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
controls.minAzimuthAngle = -0.5; controls.maxAzimuthAngle = 0.5;
controls.minPolarAngle = 1.2; controls.maxPolarAngle = 1.68;
controls.rotateSpeed = 0.55; controls.zoomSpeed = 0.8;
controls.target.copy(target);
started = true;
fit();
camera.position.set(0, target.y + 0.5, baseDist);
camera.position.set(-baseDist * 0.08, target.y - 0.1, baseDist * 1.04);
controls.update();

function tap(x, y) {
  rayAt(x, y);
  if (mode === "edit") return editor.tap(ray);
  if (mode === "feed") return feedAt();
  if (mode === "trim") return trimAt();
  if (mode === "clean") return;
  const f = school.pick(x, y, camera, innerWidth, innerHeight);
  if (f) { openCard(f); audio.blip(0.08, 700); return; }
  if (sel) closeCard();
  const wp = waterPoint(x, y);
  rayAt(x, y);
  const p = planeHit(new THREE.Vector3(0, 0, 1), T.Z1);
  if (p && Math.abs(p.x) < T.X1 && p.y > 0 && p.y < T.H) {
    audio.tap(); school.startle(new THREE.Vector3(p.x, p.y, T.Z1 - 0.3), 3.4);
    // 敲玻璃：贴着玻璃冒出一小串气泡；夜光时再搅起一团星光
    if (p.y < T.WATER - 0.2) fx.bubbles(new THREE.Vector3(p.x, p.y, T.Z1 - 0.25), 9);
    if (wp && W.glow > 0.25) { fx.stir(wp, q.level <= 1 ? 46 : 26, 1.1); audio.sparkle(); hintOnce("stir", "夜光浮游生物被搅亮了 · 试试在水里拖动手指"); }
    else hintOnce("tap", "鱼儿被吓了一跳 · 别敲太多次哦");
  }
}

/* 喂食 */
function feedAt() {
  const p = planeHit(new THREE.Vector3(0, 0, 1), 0) || new THREE.Vector3();
  const x = clamp(p.x, T.X0 + 0.5, T.X1 - 0.5), z = (Math.random() - 0.5) * 1.6;
  food.drop(x, z, 9); env.ripple(x, z, 1); audio.sprinkle();
  state.stats.feeds++;
  if (A.unlock("aquarium:first-feed", "第一次喂食")) toast("解锁成就 · <b>第一次喂食</b>");
  credit("fed", 2, "喂食"); tell("feed");
}
function onEat(f) {
  f.d.hunger = Math.max(0, f.d.hunger - 14); f.d.happy = Math.min(100, f.d.happy + 1.5);
  state.stats.flakes++;
  if (audio.on && Math.random() < 0.5) audio.blip(0.03, 900 + Math.random() * 400);
}

/* 擦玻璃 */
function wipeAt(x, y) {
  rayAt(x, y);
  const p = planeHit(new THREE.Vector3(0, 0, 1), T.Z1); if (!p) return;
  const u = (p.x - T.X0) / T.W, v = p.y / T.H;
  if (u < -0.05 || u > 1.05 || v < -0.05 || v > 1.05) return;
  const R = innerWidth < innerHeight ? 3.6 : 2.6; let any = 0;
  for (let j = 0; j < AG.Y; j++) for (let i = 0; i < AG.X; i++) {
    const d = Math.hypot((i / (AG.X - 1) - u) * AG.X, (j / (AG.Y - 1) - v) * AG.Y);
    if (d < R) { const k = j * AG.X + i, o = state.algae[k]; state.algae[k] = Math.max(0, o - 0.5 * (1 - d / R)); any += o - state.algae[k]; }
  }
  wipeN++;
  if (any > 0.01 || wipeN % 6 === 0) { const now = performance.now(); if (now - lastAlgaeDraw > 45) { env.drawAlgae(state.algae); lastAlgaeDraw = now; } if (wipeN % 4 === 0) audio.wipe(); }
}
function finishWipe() {
  env.drawAlgae(state.algae);
  U.uAlgae.value = algaeMean(state) * 0.5;
  const am = algaeMean(state);
  if ((am < 0.04 || (wipeStart > 0.05 && am < wipeStart * 0.25)) && wipeN > 12) {
    env.glassU.uWipe.value = U.uTime.value;
    if (!state.daily.clean) { state.stats.cleans++; audio.chime(); }
    if (A.unlock("aquarium:clean", "窗明几净")) toast("解锁成就 · <b>窗明几净</b>");
    credit("clean", 1, "擦玻璃"); tell("clean");
  }
  updateMeters(); save();
}

/* 修剪 */
function trimAt() {
  const hit = ray.intersectObjects(scape.plantMeshes, false)[0];
  if (!hit) return toast("点一下想修剪的水草");
  const it = hit.object.userData.item, info = scape.plantInfo(it);
  if ((it.g ?? 0.8) < 0.95) return toast(`${info.name}还很精神，不需要修剪`);
  it.g = Math.max(0.6, it.g - 0.45); scape.place(it); scape.refresh();
  audio.snip(); env.ripple(hit.point.x, hit.point.z, 0.3);
  state.stats.trims++;
  toast(`修剪了${info.name}`);
  if (A.unlock("aquarium:trim", "小园丁")) toast("解锁成就 · <b>小园丁</b>");
  credit("trim", 1, "修剪水草"); updateMeters(); save(); tell("trim");
}

/* 换水 */
let waterAnim = 0;
function changeWater() {
  if (waterAnim > 0) return;
  if (state.water > 92 && !forceWater) return toast("水还很清澈，过几天再换吧");
  waterAnim = 3.6; audio.pour();
  school.startle(new THREE.Vector3(0, T.WATER, 0), 2.5);
  setMode("view");
  hint("正在换水 · 换掉三分之一的旧水");
}

/* ---------------- 每日照料与星尘 ---------------- */
function dailyCheck() {
  const k = dayKey();
  if (state.daily.date === k) return;
  const y = dayKey(Date.now() - 864e5);
  state.streak.n = state.streak.last === y ? state.streak.n + 1 : 1;
  state.streak.last = k; state.streak.days++;
  state.daily = { date: k, fed: 0, clean: 0, water: 0, trim: 0, earned: 0 };
  if (state.streak.n >= 7 && A.unlock("aquarium:week", "一周照料")) setTimeout(() => toast("解锁成就 · <b>一周照料</b>"), 2500);
}
function credit(task, amt, name) {
  if (state.daily[task]) return;
  state.daily[task] = 1;
  const give = Math.min(amt, 5 - state.daily.earned);
  if (give > 0) { A.addStardust(give, "aquarium"); state.daily.earned += give; setTimeout(() => toast(`今日照料 · ${name} <b>+${give} ✦</b>`), 900); bumpDust(); }
  updateDock(); save();
}

/* ---------------- 界面 ---------------- */
let toastT = 0;
function toast(html, ms = 2600) {
  const el = $("#toast"); el.innerHTML = html; el.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), ms);
}
let hintT = 0; const hinted = new Set();
function hint(t, ms = 4200) { const el = $("#hint"); el.textContent = t; el.style.opacity = 1; clearTimeout(hintT); if (ms) hintT = setTimeout(() => (el.style.opacity = 0), ms); }
function hintOnce(k, t) { if (hinted.has(k)) return; hinted.add(k); hint(t); }
function bumpDust() { const el = $("#dust"); el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); updateDust(); }
function updateDust() { $("#dustN").textContent = A.getStardust(); }
A.on("change", updateDust);

const MODE_HINT = { feed: "轻点水面撒下饲料 · 再点一次「喂食」结束", clean: "在玻璃上来回擦拭，抹掉藻斑", trim: "轻点长得茂盛的水草进行修剪", view: "" };
function setMode(m) {
  if (mode === "edit" && m !== "edit") editor.close();
  mode = m;
  document.body.classList.toggle("m-feed", m === "feed"); document.body.classList.toggle("m-clean", m === "clean"); document.body.classList.toggle("m-trim", m === "trim");
  for (const b of document.querySelectorAll(".dock [data-mode]")) b.classList.toggle("on", b.dataset.mode === m);
  controls.enabled = m !== "clean";
  if (MODE_HINT[m]) hint(MODE_HINT[m], 0); else $("#hint").style.opacity = 0;
  if (m === "clean") {
    wipeN = 0; wipeStart = algaeMean(state);
    if (wipeStart < 0.02) toast("玻璃很干净，随手擦一擦也不错");
    // 擦玻璃时把整面前玻璃放进画面
    savedView = { p: camera.position.clone(), t: controls.target.clone() };
    const t = Math.tan((camera.fov * Math.PI) / 360), d = Math.max(T.H * 1.08 / 2 / t, T.W * 1.04 / 2 / (t * camera.aspect));
    controls.target.set(0, T.H / 2, 0); camera.position.set(0, T.H / 2, T.Z1 + d); controls.maxDistance = Math.max(controls.maxDistance, T.Z1 + d + 1); controls.update();
  } else if (savedView) { camera.position.copy(savedView.p); controls.target.copy(savedView.t); savedView = null; fit(); controls.update(); }
}
$("#dock").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  audio.start(); syncSound(); audio.click();
  if (b.dataset.mode) return setMode(mode === b.dataset.mode ? "view" : b.dataset.mode);
  const a = b.dataset.act;
  if (a === "water") changeWater();
  if (a === "shop") openShop();
  if (a === "edit") { closeCard(); closeSheet(); setMode("edit"); editor.open(); }
});

const eaters = () => state.fish.filter((f) => !SP[f.sp].deco);
function updateMeters() {
  const full = 100 - avg(eaters(), "hunger"), happy = avg(state.fish, "happy"), water = state.water, clean = 100 - algaeMean(state) * 100;
  for (const [k, v] of [["full", full], ["happy", happy], ["water", water], ["clean", clean]]) {
    const el = document.querySelector(`.meter[data-k="${k}"]`);
    el.querySelector("b").style.width = clamp(v, 3, 100) + "%";
    el.classList.toggle("low", v < (k === "clean" ? 75 : 45));
  }
  updateDock();
}
function updateDock() {
  const set = (sel, on) => { const b = document.querySelector(sel); if (b) b.classList.toggle("todo", on); };
  set('[data-mode="feed"]', !state.daily.fed || avg(eaters(), "hunger") > 55);
  set('[data-mode="clean"]', algaeMean(state) > 0.12);
  set('[data-act="water"]', state.water < 70);
  set('[data-mode="trim"]', state.layout.items.some((i) => i.t === "plant" && (i.g ?? 0) > 1.2));
}
function reminders() {
  if (avg(eaters(), "hunger") > 60) return toast("鱼儿们有点饿了，正在水面附近张望 · 去喂喂它们吧", 4200);
  if (state.water < 60) return toast("水有点浑了 · 换一次水，鱼儿会更开心", 4200);
  if (algaeMean(state) > 0.2) return toast("玻璃上长了些藻斑 · 拿海绵擦一擦吧", 4200);
  if (state.layout.items.some((i) => i.t === "plant" && (i.g ?? 0) > 1.25)) return toast("水草长得有点茂盛了 · 修剪一下更好看", 4200);
}

/* 灯光与时间 */
let hourOverride = null;
const LIGHT_ICON = {
  auto: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>',
  day: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>',
  night: '<svg viewBox="0 0 24 24"><path d="M19 15A8 8 0 0 1 9 5a8 8 0 1 0 10 10z"/></svg>',
};
const LIGHT_NAME = { auto: "灯光跟随真实时间", day: "开灯（白天）", night: "关灯（月光）" };
const IN_HALL = /[?&]hall=1/.test(location.search); if (IN_HALL) LIGHT_NAME.auto = "白天，缸灯亮着";
function curHour() {
  if (hourOverride != null) return hourOverride;
  if (state.settings.light === "day") return 12;
  if (state.settings.light === "night") return 23;
  if (IN_HALL) return 12; // 当班时展厅的灯都开着，想看夜景可以手动关灯
  const d = new Date(); return d.getHours() + d.getMinutes() / 60;
}
function updateLightBtn() { $("#bLight").innerHTML = LIGHT_ICON[state.settings.light]; $("#bLight").title = LIGHT_NAME[state.settings.light]; }
$("#bLight").addEventListener("click", () => {
  const order = ["auto", "day", "night"]; state.settings.light = order[(order.indexOf(state.settings.light) + 1) % 3];
  updateLightBtn(); toast(LIGHT_NAME[state.settings.light]); save(); audio.click();
});
updateLightBtn();

/* 灯光主题 */
const themesEl = $("#themes");
function renderThemes() {
  $("#tList").innerHTML = THEMES.map((t) => `<button data-theme="${t.id}" class="${state.settings.theme === t.id ? "on" : ""}"><i style="background:${t.sw}"></i>${t.name}<small>${t.en}</small></button>`).join("");
  const left = Math.ceil(showCooldown());
  $("#bShow").disabled = left > 0; $("#bShow").innerHTML = left > 0 ? `鱼儿在休息 ${left}s` : "<i>✦</i> 鱼群表演";
}
function setTheme(id, quiet) {
  if (!THEMES.some((t) => t.id === id)) return;
  state.settings.theme = id; env.theme = id; renderThemes();
  if (!quiet) { const t = THEMES.find((x) => x.id === id); toast(`灯光 · <b>${t.name}</b>`); audio.chime(); if (id !== "natural" && A.unlock("aquarium:lamp", "灯光师")) setTimeout(() => toast("解锁成就 · <b>灯光师</b>"), 2700); }
  save();
}
$("#bTheme").addEventListener("click", (e) => { e.stopPropagation(); menu.hidden = true; themesEl.hidden = !themesEl.hidden; renderThemes(); audio.start(); syncSound(); audio.click(); });
$("#tList").addEventListener("click", (e) => { const b = e.target.closest("[data-theme]"); if (b) setTheme(b.dataset.theme); });
$("#bShow").addEventListener("click", () => { themesEl.hidden = true; startShow(); });
$("#bSaver").addEventListener("click", () => { themesEl.hidden = true; startSaver(); });
addEventListener("click", (e) => { if (!themesEl.hidden && !themesEl.contains(e.target) && !e.target.closest("#bTheme")) themesEl.hidden = true; });

/* 表演：鱼群龙卷 */
let lastShow = -1e9, showView = null;
const SHOW_GAP = 150;
function showCooldown() { return Math.max(0, SHOW_GAP - (simT - lastShow)); }
function startShow() {
  if (fx.show) return;
  if (saver) stopSaver();
  const left = showCooldown();
  if (left > 0) return toast(`鱼儿们刚表演完，再让它们歇 ${Math.ceil(left)} 秒`);
  if (!school.list.some((f) => f.sp.beh === "school" || f.sp.beh === "solo")) return toast("缸里还没有会游泳表演的鱼");
  closeCard(); closeSheet(); if (mode !== "view") setMode("view");
  lastShow = simT; fx.startShow();
  showView = { p: camera.position.clone(), t: controls.target.clone() };
  controls.enabled = false; document.body.classList.add("showing");
  audio.whoosh(); toast("鱼群表演 · <b>龙卷</b>", 2200);
  if (A.unlock("aquarium:show", "鱼群龙卷")) setTimeout(() => toast("解锁成就 · <b>鱼群龙卷</b>"), 11000);
}
const cine = { p: new THREE.Vector3(), t: new THREE.Vector3() };
function showCamera() {
  const sh = fx.show, u = clamp(sh.e / sh.dur, 0, 1);
  const az = -0.42 + 0.84 * (u * u * (3 - 2 * u)), r = baseDist * (1.0 - 0.2 * Math.sin(u * Math.PI));
  cine.t.set(0, 2.9, 0); cine.p.set(Math.sin(az) * r, 3.0 + 0.5 * Math.sin(u * Math.PI), Math.cos(az) * r);
  const w = Math.min(1, sh.e / 1.4) * Math.min(1, (sh.dur - sh.e) / 1.4), k = w * w * (3 - 2 * w);
  camera.position.lerpVectors(showView.p, cine.p, k); controls.target.lerpVectors(showView.t, cine.t, k);
  camera.lookAt(controls.target);
}
function endShow() {
  camera.position.copy(showView.p); controls.target.copy(showView.t); showView = null;
  controls.enabled = mode !== "clean"; document.body.classList.remove("showing"); controls.update();
}

/* 屏保：自动运镜 */
let saver = null;
function startSaver() {
  if (saver || fx.show) return;
  closeCard(); closeSheet(); menu.hidden = true; if (mode !== "view") setMode("view");
  saver = { t: 0, shot: -1, fish: null, view: { p: camera.position.clone(), t: controls.target.clone() }, p: camera.position.clone(), tg: controls.target.clone() };
  controls.enabled = false; document.body.classList.add("saver", "saver-new");
  setTimeout(() => document.body.classList.remove("saver-new"), 3500);
}
function stopSaver() {
  if (!saver) return;
  camera.position.copy(saver.view.p); controls.target.copy(saver.view.t); saver = null;
  document.body.classList.remove("saver", "saver-new"); controls.enabled = mode !== "clean"; fit(); controls.update();
}
const SHOT = 13;
function saverCamera(dt) {
  const s = saver; s.t += dt;
  const shot = Math.floor(s.t / SHOT) % 3, lt = s.t % SHOT;
  if (shot !== s.shot) {
    s.shot = shot;
    const sw = school.list.filter((f) => f.sp.beh !== "shrimp" && f.sp.beh !== "bottom" && f.sp.beh !== "glass");
    s.fish = sw.length ? sw[Math.floor(Math.random() * sw.length)] : null; s.dir = Math.random() < 0.5 ? -1 : 1;
  }
  const t = Math.tan((camera.fov * Math.PI) / 360), wide = Math.min(Math.max(6.4 / 2 / t, 9.4 / 2 / (t * camera.aspect)), baseDist * 1.6);
  if (shot === 0 || !s.fish && shot === 1) {           // 全景：缓缓横移
    const az = 0.32 * Math.sin(s.t * 0.09) * s.dir;
    cine.t.set(0, 2.9, 0); cine.p.set(Math.sin(az) * wide, 3.1 + 0.25 * Math.sin(s.t * 0.06), Math.cos(az) * wide);
  } else if (shot === 1) {                             // 跟拍一条鱼
    const f = s.fish.pos;
    cine.t.copy(f); cine.p.set(f.x + 0.9 * Math.sin(s.t * 0.12), f.y + 0.2, Math.max(T.Z1 + 1.0, f.z + 2.6));
  } else {                                             // 低机位：贴着底床穿过水草
    const x = s.dir * (-3.2 + (lt / SHOT) * 6.4);
    cine.p.set(x, 1.35, T.Z1 + 1.3); cine.t.set(x * 0.55, 2.5, -1.2);
  }
  const k = 1 - Math.exp(-dt * (lt < 2.5 ? 1.5 : 0.8));
  s.p.lerp(cine.p, k); s.tg.lerp(cine.t, k);
  camera.position.copy(s.p); controls.target.copy(s.tg); camera.lookAt(s.tg);
}

/* 菜单 */
const menu = $("#menu");
$("#bMore").addEventListener("click", (e) => { e.stopPropagation(); themesEl.hidden = true; menu.hidden = !menu.hidden; });
addEventListener("click", (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== $("#bMore")) menu.hidden = true; });
function syncSound() { audio.setMuted(state.settings.mute); $("#mSound").textContent = state.settings.mute ? "关" : audio.on ? "开" : "轻触后开启"; $("#mTags").textContent = state.settings.tags ? "开" : "关"; }
menu.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const a = b.dataset.act;
  if (a === "sound") { state.settings.mute = !state.settings.mute; audio.start(); syncSound(); }
  if (a === "tags") { state.settings.tags = !state.settings.tags; syncSound(); }
  if (a === "dex") { menu.hidden = true; openDex(); }
  if (a === "ach") { menu.hidden = true; openAch(); }
  if (a === "photo") { menu.hidden = true; photo(); }
  if (a === "show") { menu.hidden = true; startShow(); }
  if (a === "saver") { menu.hidden = true; startSaver(); }
  save();
});

/* 资料卡 */
let sel = null, follow = false;
const card = $("#card");
function ageText(f) { const d = (Date.now() - f.born) / 864e5; return d < 1 ? "不到 1 天" : `${Math.floor(d)} 天`; }
function moodText(f) {
  if (W.night > 0.6) return "正在休息";
  if (f.hunger > 70) return "肚子饿了";
  if (f.happy < 35) return "有点难过，躲起来了";
  if (f.happy > 80) return "心情很好";
  return "悠闲自在";
}
function openCard(f) {
  sel = f; const d = f.d, s = SP[d.sp];
  card.hidden = false; card.style.animation = "none"; void card.offsetWidth; card.style.animation = "";
  $("#cName").value = d.name;
  $("#cSp").textContent = s.name + (s.alias ? ` · ${s.alias}` : "");
  $("#cLatin").textContent = s.latin;
  const tags = [ageText(d), s.deco ? "观赏住客 · 不用喂食" : moodText(d)];
  if (d.sex) tags.unshift(d.sex === "m" ? "雄" : "雌");
  if (d.fry) tags.unshift("鱼苗");
  $("#cTags").innerHTML = tags.map((t) => `<span>${t}</span>`).join("");
  $("#cOrigin").textContent = s.origin; $("#cHabit").textContent = s.habit;
  $("#cFacts").innerHTML = s.facts.map((t) => `<li>${t}</li>`).join("");
  const ph = $("#cPhoto"), photos = (FISH_PHOTOS && FISH_PHOTOS[PHOTO_KEY[d.sp]]) || [];
  ph.hidden = !photos.length;
  if (photos.length) {
    $("#cThumbs").innerHTML = photos.length > 1 ? photos.map((q, i) => `<button data-ph="${i}" aria-label="第 ${i + 1} 张"><img alt="" loading="lazy" src="${q.thumb}" /></button>`).join("") : "";
    showPhoto(photos, 0);
  }
  updateCardBars();
  follow = false; $("#cFollow").classList.remove("on"); $("#cFollow").textContent = "跟随它";
}
let curPhotos = [], curPh = 0;
const photoCredit = (q) => `📷 ${q.author} · <a href="${q.licenseUrl}" target="_blank" rel="noopener">${q.license}</a> · <a href="${q.source}" target="_blank" rel="noopener">iNaturalist</a>`;
function showPhoto(list, i) {
  curPhotos = list; curPh = i; const q = list[i];
  $("#cMain img").src = q.thumb; $("#cMain img").alt = "实拍照片";
  $("#cCredit").innerHTML = photoCredit(q);
  for (const b of document.querySelectorAll("#cThumbs button")) b.classList.toggle("on", +b.dataset.ph === i);
}
$("#cThumbs").addEventListener("click", (e) => { const b = e.target.closest("[data-ph]"); if (b) showPhoto(curPhotos, +b.dataset.ph); });
$("#cMain").addEventListener("click", () => { const q = curPhotos[curPh]; if (!q) return; $("#lbImg").src = q.src; $("#lbCap").innerHTML = photoCredit(q); $("#lb").hidden = false; });
$("#lb").addEventListener("click", (e) => { if (e.target.closest("a")) return; $("#lb").hidden = true; });
addEventListener("keydown", (e) => { if (e.key === "Escape") { if (saver) stopSaver(); else if (!$("#lb").hidden) $("#lb").hidden = true; else if (sel) closeCard(); } });
function updateCardBars() { if (!sel) return; $("#cHappy").style.width = clamp(sel.d.happy, 3, 100) + "%"; $("#cFull").style.width = clamp(100 - sel.d.hunger, 3, 100) + "%"; }
function closeCard() { sel = null; card.hidden = true; follow = false; }
$("#cClose").addEventListener("click", closeCard);
$("#cName").addEventListener("change", () => { if (!sel) return; const v = $("#cName").value.trim().slice(0, 10); if (v) { sel.d.name = v; toast(`它现在叫「${v}」`); save(); } else $("#cName").value = sel.d.name; });
$("#cName").addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.blur(); e.stopPropagation(); });
$("#cFollow").addEventListener("click", () => { follow = !follow; $("#cFollow").classList.toggle("on", follow); $("#cFollow").textContent = follow ? "停止跟随" : "跟随它"; });

/* 面板：鱼店 / 我的鱼 / 成就 */
const sheet = $("#sheet");
function openSheet(title, sub, html) { closeCard(); sheet.hidden = false; $("#sTitle").textContent = title; $("#sSub").innerHTML = sub; $("#sBody").innerHTML = html; }
function closeSheet() { sheet.hidden = true; }
$("#sClose").addEventListener("click", closeSheet);
function openShop() {
  const own = (id) => state.fish.filter((f) => f.sp === id).length;
  const html = SPECIES.map((s) => `<div class="scard" data-sp="${s.id}"><img alt="" data-thumb="${s.id}" /><b>${s.name}</b><i>${s.latin}</i><small>缸里有 ${own(s.id)} ${s.unit || (s.id === "shrimp" ? "只" : "条")}${s.deco ? " · 不用喂" : ""}</small><button class="buy" data-buy="${s.id}" ${s.max && own(s.id) >= s.max ? "disabled" : ""}>✦ ${s.price}</button></div>`).join("");
  openSheet("鱼店", `用星尘迎接新伙伴 · 现有 <b style="color:var(--gold)">✦ ${A.getStardust()}</b>`, html);
  fillThumbs();
}
function fillThumbs() {
  const imgs = [...sheet.querySelectorAll("img[data-thumb]")];
  let i = 0;
  const next = async () => { if (i >= imgs.length || sheet.hidden) return; const im = imgs[i++]; const sp = im.dataset.thumb; im.src = await fishThumb(sp, +(im.dataset.v || 0), sp === "guppy" ? im.dataset.sex || "m" : sp === "betta" ? "m" : undefined); setTimeout(next, 16); };
  next();
}
$("#sBody").addEventListener("click", (e) => {
  const b = e.target.closest("[data-buy]");
  if (b) return buy(b.dataset.buy);
  const r = e.target.closest("[data-fish]");
  if (r) { const f = school.byId.get(r.dataset.fish); if (f) { closeSheet(); openCard(f); follow = true; $("#cFollow").classList.add("on"); $("#cFollow").textContent = "停止跟随"; } }
});
function buy(id) {
  const s = SP[id];
  if (state.fish.length >= MAX_FISH) return toast("缸里已经很热闹了，再多就挤啦");
  if (s.max && state.fish.filter((f) => f.sp === id).length >= s.max) return toast("一缸只能养一条雄性斗鱼");
  if (!A.spendStardust(s.price)) return toast(`星尘不足 · 需要 ✦ ${s.price}，每天照料鱼缸，会慢慢攒起来`);
  const f = makeFish(state, id); f.enter = true;
  state.fish.push(f); school.sync(state.fish);
  state.stats.bought++;
  audio.chime(); bumpDust();
  toast(`欢迎新成员「${f.name}」（${s.name}）`);
  env.ripple(school.byId.get(f.id).pos.x, school.byId.get(f.id).pos.z, 1.2);
  if (A.unlock("aquarium:new-fish", "新成员")) setTimeout(() => toast("解锁成就 · <b>新成员</b>"), 2700);
  if (new Set(state.fish.map((x) => x.sp)).size >= 6 && A.unlock("aquarium:collector", "小小图鉴")) setTimeout(() => toast("解锁成就 · <b>小小图鉴</b>"), 5400);
  if (state.fish.length >= 30) A.unlock("aquarium:full", "热闹的一缸");
  if (id === "jelly" && A.unlock("aquarium:jelly", "水母之舞")) setTimeout(() => toast("解锁成就 · <b>水母之舞</b> · 换个深色灯光看看它"), 2700);
  save(); openShop();
}
function openDex() {
  const html = state.fish.map((f) => { const s = SP[f.sp]; return `<div class="scard row" data-fish="${f.id}"><img alt="" data-thumb="${f.sp}" data-v="${f.v | 0}" data-sex="${f.sex || ""}" /><div><b>${f.name}</b><small>${s.name}${f.fry ? " · 鱼苗" : ""} · ${ageText(f)}</small><small>心情 ${Math.round(f.happy)} · 饱腹 ${Math.round(100 - f.hunger)}</small></div></div>`; }).join("");
  openSheet("我的鱼", `共 ${state.fish.length} 位 · 点一下跟随它`, html); fillThumbs();
}
const ACH = [["first-feed", "第一次喂食", "撒下第一把饲料"], ["clean", "窗明几净", "把玻璃擦得干干净净"], ["water", "清水一缸", "第一次换水"], ["trim", "小园丁", "修剪一次水草"], ["new-fish", "新成员", "从鱼店迎来新的鱼"],
  ["scaper", "造景师", "完成一次至少 12 件素材的造景"], ["fry", "新生命", "孔雀鱼生下了小鱼苗"], ["night", "夜观鱼眠", "在夜里看鱼儿们睡觉"], ["collector", "小小图鉴", "缸里同时有 6 种生物"], ["week", "一周照料", "连续 7 天照料鱼缸"], ["full", "热闹的一缸", "缸里有 30 位居民"],
  ["lamp", "灯光师", "换上一种新的灯光主题"], ["show", "鱼群龙卷", "看一场鱼群表演"], ["jelly", "水母之舞", "迎来一只桃花水母"]];
function openAch() {
  const got = new Set(A.achievements().map((a) => a.id));
  const html = ACH.map(([id, n, d]) => `<div class="scard"><b style="color:${got.has("aquarium:" + id) ? "var(--gold)" : "var(--mute)"}">${got.has("aquarium:" + id) ? "✦ " : ""}${n}</b><small>${d}</small></div>`).join("");
  openSheet("成就", `已解锁 ${ACH.filter(([id]) => got.has("aquarium:" + id)).length} / ${ACH.length} · 连续照料 ${state.streak.n} 天`, html);
}

/* 名牌 */
const tagsEl = $("#tags"), tagPool = new Map();
const pv = new THREE.Vector3();
function updateTags() {
  const on = state.settings.tags && mode !== "edit";
  tagsEl.style.display = on ? "" : "none";
  if (!on) return;
  const seen = new Set();
  for (const f of school.list) {
    let el = tagPool.get(f.d.id);
    if (!el) { el = document.createElement("div"); el.className = "tag"; tagsEl.appendChild(el); tagPool.set(f.d.id, el); }
    if (el.textContent !== f.d.name) el.textContent = f.d.name;
    pv.copy(f.pos); pv.y += f.size * 0.45; pv.project(camera);
    el.style.transform = `translate(${(pv.x * 0.5 + 0.5) * innerWidth}px, ${(-pv.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -120%)`;
    seen.add(f.d.id);
  }
  for (const [id, el] of tagPool) if (!seen.has(id)) { el.remove(); tagPool.delete(id); }
}

/* 拍照 */
function photo() {
  document.body.classList.add("photo");
  requestAnimationFrame(() => requestAnimationFrame(() => {
    render();
    canvas.toBlob((b) => {
      document.body.classList.remove("photo");
      if (!b) return toast("保存失败");
      const a = document.createElement("a"); const d = new Date();
      a.download = `aquarium-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${d.getHours()}${d.getMinutes()}.png`;
      a.href = URL.createObjectURL(b); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast("照片已保存"); audio.tone(1200, 0.1, 0.08);
    }, "image/png");
  }));
}

/* 离开期间 */
function fmtDur(ms) { const m = Math.round(ms / 6e4); if (m < 60) return `${m} 分钟`; const h = Math.floor(m / 60); if (h < 24) return `${h} 小时 ${m % 60} 分`; return `${Math.floor(h / 24)} 天 ${h % 24} 小时`; }
function showAway(sum) {
  if (!sum || sum.ms < 5 * 6e4) return false;
  const b = sum.before, a = sum.after;
  $("#aDur").textContent = `你离开了 ${fmtDur(sum.ms)}`;
  const row = (n, x, y, inv) => { const up = inv ? y < x : y > x; return `<div>${n}<b class="${Math.abs(y - x) < 1 ? "" : up ? "up" : "dn"}">${Math.round(x)} → ${Math.round(y)}</b></div>`; };
  $("#aStats").innerHTML = row("饱腹", 100 - b.hunger, 100 - a.hunger) + row("心情", b.happy, a.happy) + row("水质", b.water, a.water) + row("洁净", 100 - b.algae * 100, 100 - a.algae * 100);
  const st = awayStories(state, sum);
  $("#aStory").innerHTML = st.map((s) => `<li>${s}</li>`).join("");
  $("#away").hidden = false;
  if (sum.fry.length && A.unlock("aquarium:fry", "新生命")) setTimeout(() => toast("解锁成就 · <b>新生命</b>"), 1500);
  return true;
}
$("#aOk").addEventListener("click", () => { $("#away").hidden = true; audio.start(); syncSound(); setTimeout(reminders, 700); });

/* ---------------- 编辑器 ---------------- */
const editor = new Editor({ scape, state: () => state, toast, hint, audio, save: () => save(), A, controls, camera, bumpDust, exit: () => setMode("view"), refreshAll: () => { school.sync(state.fish); updateMeters(); } });

/* ---------------- 主循环 ---------------- */
let simT = 0, liveAcc = 0, saveAcc = 0, nightT = 0, raf = 0, last = performance.now();
const camOff = new THREE.Vector3();
function step(dt) {
  simT += dt; U.uTime.value = simT; grain.uniforms.uTime.value = simT;
  const hour = curHour();
  const viewH = innerHeight * curPR / (2 * Math.tan((camera.fov * Math.PI) / 360));
  const L = env.update(dt, hour, state.water, viewH);
  W.night = L.n; W.glow = L.glow; audio.setNight(Math.max(L.n, L.dark * 0.6));
  renderer.toneMappingExposure = L.exp;
  bloom.strength = L.bloom; bloom.threshold = L.bloomT;
  // 雾：与相机距离匹配
  const cd = camera.position.distanceTo(controls.target);
  const gd = Math.max(0.5, camera.position.z - T.Z1);
  scene.fog.near = gd; scene.fog.far = gd + 38 - (1 - state.water / 100) * 16;
  U.uAbs.value.copy(L.fog).multiplyScalar(0.9);
  // 换水动画
  if (waterAnim > 0) {
    waterAnim -= dt;
    env.partU.uDirt.value = Math.max(env.partU.uDirt.value, Math.sin(Math.min(1, (3.6 - waterAnim) / 3.6) * Math.PI) * 0.8);
    if (Math.random() < dt * 8) env.ripple((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4, 1.2);
    U.uFlow.value = 1 + Math.sin(Math.min(1, (3.6 - waterAnim) / 3.6) * Math.PI) * 2.5;
    if (waterAnim <= 0) {
      U.uFlow.value = 1;
      state.water = Math.min(100, state.water + 60); state.stats.changes++;
      toast("换水完成 · 水变得清澈透亮"); audio.chime();
      if (A.unlock("aquarium:water", "清水一缸")) setTimeout(() => toast("解锁成就 · <b>清水一缸</b>"), 2700);
      credit("water", 1, "换水"); updateMeters(); save(); forceWater = false; tell("water");
    }
  }
  school.update(dt, simT); food.update(dt, simT);
  fx.tier = q.level; fx.emitters = scape.emitters || [];
  const hadShow = !!fx.show;
  fx.update(dt, simT, L, viewH, school);
  env.rayBoost = fx.show ? 1 + 1.2 * Math.sin(clamp(fx.show.e / fx.show.dur, 0, 1) * Math.PI) : 1;
  if (hadShow && !fx.show && showView) endShow();
  if (studioFish) studioFish.update(dt);
  if (food.wasted) { state.water = Math.max(18, state.water - food.wasted * 0.25); food.wasted = 0; }
  // 实时“云养”推进
  liveAcc += dt; saveAcc += dt;
  if (liveAcc > 2) {
    const ev = advance(state, liveAcc / 3600, true); liveAcc = 0;
    state.lastTick = Date.now();
    if (ev.fry.length) { school.sync(state.fish); toast(`孔雀鱼妈妈生下了 ${ev.fry.length} 条小鱼苗！`, 4000); if (A.unlock("aquarium:fry", "新生命")) setTimeout(() => toast("解锁成就 · <b>新生命</b>"), 4200); }
    for (const f of school.list) if (f.d.fry) f.applyScale();
    updateMeters(); updateCardBars(); dailyCheck();
    $("#clock").textContent = `${phaseName(hour)} ${String(Math.floor(hour)).padStart(2, "0")}:${String(Math.floor((hour % 1) * 60)).padStart(2, "0")}`;
  }
  if (saveAcc > 10) { saveAcc = 0; save(); }
  if (L.n > 0.8) { nightT += dt; if (nightT > 6 && A.unlock("aquarium:night", "夜观鱼眠")) toast("解锁成就 · <b>夜观鱼眠</b> · 鱼儿们睡着了，轻一点哦"); } else nightT = 0;
  // 跟随
  const auto = fx.show && showView ? 1 : saver ? 2 : 0;
  if (auto === 1) showCamera();
  else if (auto === 2) saverCamera(dt);
  else {
    if (sel && follow) {
      camOff.copy(sel.pos).sub(controls.target).multiplyScalar(1 - Math.exp(-dt * 2.5));
      controls.target.add(camOff); camera.position.add(camOff);
    } else if (!sel && mode !== "edit" && mode !== "clean") {
      camOff.copy(target).sub(controls.target).multiplyScalar(1 - Math.exp(-dt * 1.2));
      controls.target.add(camOff); camera.position.add(camOff);
    }
    controls.update();
  }
  // 景深：选中鱼时对焦（低画质档位关闭）；屏保跟拍时也对焦到那条鱼
  const focusOn = sel || (saver && saver.shot === 1 && saver.fish) || null;
  bokeh.enabled = !!focusOn && q.level <= 1;
  if (bokeh.enabled) { bokeh.uniforms.focus.value = camera.position.distanceTo(focusOn.pos); bokeh.uniforms.aperture.value = 0.0011; bokeh.uniforms.maxblur.value = 0.0075; }
  grain.uniforms.uGrain.value = q.level >= q.levels.length - 1 ? 0 : 0.03;
  env.rays.forEach((r) => (r.visible = q.level < q.levels.length - 2));
  if (q.level >= q.levels.length - 2) env.aurora.forEach((a, i) => { if (i > 0) a.visible = false; });
  audio.tick(dt);
  updateTags();
  editor.tick && editor.tick(dt);
}
function render() { composer.render(); }
function frame(now) {
  raf = requestAnimationFrame(frame);
  const raw = Math.max(0, (now - last) / 1000); last = now; // 首帧的时间戳可能早于 performance.now()，负的间隔会让动画插值爆掉
  q.tick(raw);
  step(Math.min(raw, 0.05));
  render();
}
function save() { state.lastTick = Date.now(); saveState(state); }

document.addEventListener("visibilitychange", () => {
  if (document.hidden) { cancelAnimationFrame(raf); raf = 0; save(); }
  else if (!raf) {
    const sum = catchUp(state); school.sync(state.fish); refreshFromState();
    if (sum.ms > 30 * 6e4) showAway(sum);
    last = performance.now(); raf = requestAnimationFrame(frame);
  }
});
addEventListener("pagehide", save);
addEventListener("resize", resize);

function refreshFromState() {
  for (const it of state.layout.items) if (it.t === "plant") scape.place(it);
  scape.refresh();
  env.drawAlgae(state.algae); U.uAlgae.value = algaeMean(state) * 0.5;
  updateMeters(); updateDust();
}

/* ---------------- 调试钩子 ---------------- */
window.__aq = {
  get state() { return state; }, school, scape, env, camera, controls, food, editor, renderer,
  advance(sec, fps = 30) { const n = Math.round(sec * fps); for (let i = 0; i < n; i++) step(1 / fps); render(); return n; },
  timeTravel(hours) { state.lastTick -= hours * 36e5; const sum = catchUp(state); school.sync(state.fish); refreshFromState(); showAway(sum); save(); return sum; },
  setHour(h) { hourOverride = h; },
  feed(x = 0) { food.drop(x, 0, 10); },
  wipeAll() { state.algae.fill(0); env.drawAlgae(state.algae); },
  buy, openCard: (i) => openCard(school.list[i]), select: (id) => openCard(school.byId.get(id)), openShop, openDex, openAch, setMode, photo, closeCard, closeSheet,
  render, toast, q, fx, setTheme, startShow, startSaver, stopSaver, waterPoint,
  get saver() { return saver; }, get show() { return fx.show; }, get light() { return env.light; }, get baseDist() { return baseDist; },
  resetShowCooldown() { lastShow = -1e9; },
  /** 把相机转到指定方位（调试：检查各角度有没有黑块） */
  orbit(az, polar, distK = 1) { const d = baseDist * distK, t = controls.target; camera.position.set(t.x + d * Math.sin(polar) * Math.sin(az), t.y + d * Math.cos(polar), t.z + d * Math.sin(polar) * Math.cos(az)); controls.update(); },
  /** 近景对照：把一条鱼摆在镜头前（调试 / 截图用） */
  studio(sp, opts = {}, yaw = 0.0) {
    for (const f of school.list) f.obj.visible = false;
    if (studioFish) scene.remove(studioFish.obj);
    const d = makeFish(state, sp, opts);
    const f = (studioFish = new Fish(d, scene, W, null));
    const at = new THREE.Vector3(0, 3.4, 1.0);
    f.update = (dt) => { f.anim(dt, sp === "shrimp" ? 0.5 : 1.3, sp === "shrimp" ? 0.01 : 0.06, 1); f.pos.copy(at); f.yaw = yaw; f.pitch = 0; f.yawRate = 0; f.roll = 0; f.pose(dt); };
    f.update(0.016);
    const dist = f.size * (sp === "shrimp" ? 2.0 : 1.55) * (["discus", "angel", "betta", "goldfish"].includes(sp) ? 1.25 : 1) + 0.15;
    controls.minDistance = 0.2; controls.target.copy(at); camera.position.set(at.x, at.y + 0.05, at.z + dist); controls.update();
    sel = f; follow = false;
    return f;
  },
};

/* ---------------- 开始 ---------------- */
say("灯光亮起…");
if (EMB) addEventListener("message", (e) => {
  if (e.origin !== location.origin || !e.data || !e.data.aqh) return; const { aqh, v } = e.data;
  if (aqh === "job") { forceWater = v === "water"; for (const b of document.querySelectorAll(".dock button")) b.classList.toggle("lead", !!v && (b.dataset.mode === v || b.dataset.act === v)); if (!v) setMode("view"); }
  if (aqh === "use") { const b = document.querySelector(`.dock [data-mode="${v}"], .dock [data-act="${v}"]`); if (b && !b.classList.contains("on")) b.click(); }
  if (aqh === "mute") { state.settings.mute = v; syncSound(); save(); }
  if (aqh === "ui") { const c = document.documentElement.classList; if ("care" in v) { c.toggle("care", v.care); if (!v.care) { setMode("view"); for (const k of ["#menu", "#themes"]) $(k).hidden = true; } } }
  if (aqh === "card") openDex();
  if (aqh === "bye") { save(); cancelAnimationFrame(raf); raf = 0; }
});
if (EMB) addEventListener("pointerdown", () => tell("tap"), { passive: true, capture: true });
if (EMB) { let was = null; setInterval(() => { const c = document.body.classList, on = ["#sheet", "#editor", "#away", "#lb"].some((k) => !$(k).hidden) || c.contains("saver") || c.contains("showing") || c.contains("photo") || c.contains("editing"); if (on !== was) { was = on; tell("cover", on); } }, 150); }
resize();
dailyCheck();
refreshFromState();
syncSound();
updateDust();
setTimeout(() => {
  document.body.classList.add("ready"); tell("ready", { clean: algaeMean(state), trim: state.layout.items.some((i) => i.t === "plant" && (i.g ?? 0.8) >= 0.97) });
  const away = showAway(summary);
  if (fresh) setTimeout(() => toast("欢迎来到你的水族箱 · 送你一缸小鱼和 <b>✦ 20</b> 星尘", 4500), 1400);
  else if (gifted2) setTimeout(() => toast(`鱼缸换了新的灯光 · 送你 <b>${gifted2} 条红绿灯</b>`, 4500), away ? 5000 : 1400);
  else if (!away) setTimeout(reminders, 2200);
  setTimeout(() => hint("拖动环顾 · 双指缩放 · 轻点鱼儿查看资料", 5200), 1600);
}, 120);
last = performance.now();
raf = requestAnimationFrame(frame);
