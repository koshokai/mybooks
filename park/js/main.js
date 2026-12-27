/*
 * 万象乐园 · Wanxiang Park —— 第一人称 3D 主题乐园（整个站点的入口）
 * 每个世界都是园里的一座景点：走到门口，进入；在同一个页面里全屏打开，返回时回到门外。
 *
 * 画面：PBR 贴图（CC0）+ HDRI 环境光照 + 物理天空 + 柔和阴影 + 电影色调映射与调色；
 * 档位（高 / 中 / 低）决定阴影精度、抗锯齿、湖面实时反射、环境光遮蔽、夜里的点光源数量。
 * 首帧只用纯色（很快），贴图和 HDRI 在画面出来之后再一张张换上。
 */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";
import { autoQuality } from "../../shared/perf.js";
import { Batcher, Kit, clamp, lerp } from "./util.js";
import { createSky, createHills, palette, hourNow } from "./sky.js";
import { createMaterials } from "./materials.js";
import { createEnvironment } from "./env.js";
import { createWater } from "./water.js";
import { buildWorld } from "./world.js";
import { buildAttractions } from "./buildings.js";
import { createLife } from "./life.js";
import { loadTrees, createTrees } from "./trees.js";
import { createIntro } from "./intro.js";
import { createPlayer, yawTo } from "./player.js";
import { EXTRA } from "./extra-cols.js";
import { createUI } from "./ui.js";
import { createPortal } from "./portal.js";
import { createAmbient } from "./audio.js";
import { gpuInfo, guessTier, getChoice, setChoice, tierSettings, TIER_NAMES } from "./quality.js";
import { SPAWN, GATE_Z, PLAZA, LAGOON_R } from "./data.js";

const L = window.__wxLoad || { step() {}, done() {}, fail() {} };
const $ = (s) => document.querySelector(s);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mobile = matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

/** 防止后期处理里出现 NaN / 无穷大（曾经在手机上导致大片黑块）——紧跟在 RenderPass 之后 */
const GuardShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      bool bad = !(c.r == c.r) || !(c.g == c.g) || !(c.b == c.b) || any(greaterThan(abs(c.rgb), vec3(1e4)));
      #if __VERSION__ >= 300
      bad = bad || any(isnan(c.rgb)) || any(isinf(c.rgb));
      #endif
      gl_FragColor = bad ? vec4(0.0, 0.0, 0.0, 1.0) : vec4(clamp(c.rgb, 0.0, 32.0), 1.0);
    }`,
};

/** 最后一道：ACES 电影色调映射 → sRGB → 调色（暗部微青、亮部微暖、轻微提饱和）→ 暗角 → 抖动 */
const FinalShader = {
  uniforms: {
    tDiffuse: { value: null }, uExposure: { value: 1 }, uVignette: { value: 0.32 }, uSat: { value: 1.06 }, uContrast: { value: 1.04 },
    uShadow: { value: new THREE.Vector3(-0.012, 0.006, 0.02) }, uHigh: { value: new THREE.Vector3(0.03, 0.012, -0.022) }, uTime: { value: 0 },
  },
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uExposure, uVignette, uSat, uContrast, uTime; uniform vec3 uShadow, uHigh; varying vec2 vUv;
    vec3 RRTAndODTFit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
    vec3 aces(vec3 c) {
      const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
      const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
      c = I * (c * uExposure / 0.6); c = RRTAndODTFit(max(c, vec3(0.0))); return clamp(O * c, 0.0, 1.0);
    }
    vec3 toSRGB(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      bool bad = !(c.r == c.r) || !(c.g == c.g) || !(c.b == c.b);
      c = bad ? vec3(0.0) : clamp(c, 0.0, 64.0);
      c = toSRGB(aces(c));
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c += uShadow * (1.0 - smoothstep(0.0, 0.45, l)) + uHigh * smoothstep(0.45, 1.0, l);
      c = mix(vec3(l), c, uSat);
      c = (c - 0.5) * uContrast + 0.5;
      vec2 q = vUv - 0.5;
      c *= 1.0 - dot(q, q) * uVignette;
      c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

async function boot() {
  L.step("正在搭建园区…", 0.12);
  const treeJob = Promise.race([loadTrees().catch(() => null), new Promise((r) => setTimeout(() => r(null), 12000))]);
  const canvas = $("#park");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false }); renderer.debug.checkShaderErrors = false;
    if (!renderer.getContext()) throw new Error("no gl");
  } catch (e) {
    L.fail("你的设备暂时打不开 3D 画面");
    return;
  }
  /* ---------- 画质档位 ---------- */
  const gpu = gpuInfo(renderer);
  const choice = getChoice();
  const autoTier = guessTier(mobile, gpu);
  const tier = choice === "auto" ? autoTier : choice;
  const Q = tierSettings(tier, mobile);
  const isGL2 = renderer.capabilities.isWebGL2;
  if (!isGL2) Q.msaa = 0, Q.fxaa = true;

  renderer.toneMapping = THREE.NoToneMapping; // 色调映射在最后一道后期里做
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = Q.softShadow ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); });

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe3f0, 90, 520);
  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 1400);
  camera.rotation.order = "YXZ";

  /* ---------- 材质 ---------- */
  const MS = createMaterials(renderer, Q);
  const mats = MS.mats;
  const glows = MS.glows;

  /* ---------- 搭建 ---------- */
  const ctx = {
    batch: new Batcher(), cols: { boxes: [], circles: [], walk: [], dyn: [] }, signs: new THREE.Group(), redraws: [],
    scene, realTrees: true, hedges: [], flags: [], cloth: [], bulbs: [], flashers: [], bobbers: [], blobs: [], lamps: [], Kit, Q, mobile,
  };
  scene.add(ctx.signs);
  await tick();
  const world = buildWorld(ctx, mats);
  L.step("正在建造景点…", 0.35);
  await tick();
  const spots = buildAttractions(ctx, mats);
  L.step("正在铺设道路与灯光…", 0.55);
  await tick();
  const statics = new THREE.Group();
  statics.name = "static";
  scene.add(statics);
  ctx.batch.build(mats, statics);
  const water = createWater(scene, { reflect: Q.reflectWater, rtSize: Q.waterRT, lagoonR: LAGOON_R, poolPos: new THREE.Vector3(PLAZA.x, 0.5, PLAZA.z), mirrors: ctx.mirrors || [] });
  const sky = createSky(scene);
  createHills(scene, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.6 }));
  const life = createLife(scene, mats, ctx, { mobile, lamps: world.lamps, spots, Q });
  L.step("正在点亮天空…", 0.72);
  await tick();

  /* ---------- 灯光 ---------- */
  const hemi = new THREE.HemisphereLight(0xc8e0ff, 0x6d5c48, 0.3);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  const sc = sun.shadow.camera;
  const SH = Q.shadow >= 2048 ? 48 : 40;
  sc.left = -SH; sc.right = SH; sc.top = SH; sc.bottom = -SH; sc.near = 1; sc.far = 420;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  // 夜里玩家身边几盏路灯真的照亮地面（数量有上限）
  const pls = [];
  for (let i = 0; i < Q.pointLights; i++) {
    const l = new THREE.PointLight(0xffc98a, 0, 17, 2);
    l.visible = false;
    scene.add(l);
    pls.push(l);
  }
  let plOn = false, plAcc = 1;
  function updatePointLights(dt) {
    if (!pls.length) return;
    const want = night > 0.35;
    if (want !== plOn) { plOn = want; for (const l of pls) l.visible = want; }
    if (!want) return;
    plAcc += dt;
    if (plAcc < 0.4) return;
    plAcc = 0;
    const px = camera.position.x, pz = camera.position.z;
    const near = world.lamps.map((p) => [p, (p.x - px) ** 2 + (p.z - pz) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, pls.length);
    near.forEach(([p], i) => { pls[i].position.set(p.x, 3.7, p.z); pls[i].intensity = 11 * clamp((night - 0.35) / 0.4, 0, 1); });
  }

  // 环境光照（IBL）
  const env = createEnvironment(renderer);
  env.attach(scene);

  /* ---------- 后期 ---------- */
  const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: Q.msaa });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (Q.ao) {
    try {
      const { GTAOPass } = await import("three/addons/postprocessing/GTAOPass.js");
      gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
      gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12 });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
      gtao.blendIntensity = 0.85;
      composer.addPass(gtao);
    } catch (e) { console.warn("GTAO off", e); gtao = null; }
  }
  const guard = new ShaderPass(GuardShader);
  composer.addPass(guard);
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.2, mobile ? 0.25 : 0.45, 1.0);
  composer.addPass(bloom);
  const final = new ShaderPass(FinalShader);
  composer.addPass(final);
  let fxaa = null;
  if (Q.fxaa) { fxaa = new ShaderPass(FXAAShader); composer.addPass(fxaa); }
  let bloomAllowed = true, night = 0;

  /* ---------- 自动画质（分辨率 + 泛光） ---------- */
  let pr = 1;
  let fovBase = 66, fovRun = 0;
  const q = autoQuality({
    id: "park-" + tier,
    maxPR: Math.min(devicePixelRatio || 1, Q.maxPR),
    setPR: (v) => { pr = v; resize(); },
    setBloom: (on) => { bloomAllowed = on; if (gtao && !on) gtao.enabled = false; },
  });
  function resize() {
    const w = innerWidth, h = innerHeight;
    camera.aspect = w / h;
    fovBase = w < h ? 78 : 66;
    camera.fov = fovBase + fovRun;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    if (fxaa) fxaa.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
    const proj = (h * pr) / (2 * Math.tan((fovBase * Math.PI) / 360));
    if (ctx.jetU) ctx.jetU.uScale.value = proj * 0.26;
    life.setViewport(proj);
  }
  addEventListener("resize", resize);
  resize();

  /* ---------- 时间与天色 ---------- */
  let lastHour = -1, trees = null;
  const envMats = Object.values(mats);
  function applyTime(force) {
    const h = hourNow();
    if (!force && Math.abs(h - lastHour) < 0.02) return;
    lastHour = h;
    const p = palette(h);
    night = p.night;
    p.fog.copy(sky.fog(h)); sky.apply(p); if (trees) trees.setNight(night);
    scene.fog.color.copy(p.fog);
    scene.fog.near = lerp(110, 60, night); scene.fog.far = lerp(620, 420, night);
    hemi.color.copy(p.hs); hemi.groundColor.copy(p.hg); hemi.intensity = p.hI * lerp(0.28, 1.25, night);
    sun.color.copy(p.sun); sun.intensity = p.sunI * lerp(1.12, 1.3, night);
    sunDir.copy(p.sunDir);
    final.uniforms.uExposure.value = p.exp * lerp(0.84, 1.42, night);
    water.setTime(p);
    const ng = clamp((night - 0.2) / 0.6, 0, 1);
    for (const m of glows) m.userData.u.uNight.value = ng;
    for (const m of envMats) if (m.isMeshStandardMaterial && m !== mats.glass && m !== mats.win) m.envMapIntensity = lerp(1.0, 0.7, night);
    ctx.signs.traverse((o) => { if (o.material && o.material.userData.glow) o.material.color.setScalar(lerp(1.05, o.material.userData.glow, ng)); });
    life.setNight(night);
    audio.setNight(night);
    if (ctx.jetU) ctx.jetU.uBright.value = lerp(1, 1.4, ng);
    bloom.strength = night > 0.3 ? lerp(0.32, 0.6, ng) * (mobile ? 0.55 : 1) : 0.14;
    bloom.threshold = night > 0.3 ? 0.9 : 1.6;
    env.update(p, force);
    shadowDirty = true;
  }
  sky.onChange = () => { env.setSky(sky.ph); shadowDirty = true; };
  const sunDir = new THREE.Vector3(0, 1, 0);
  let shadowDirty = true;
  const shadowAt = new THREE.Vector2(1e9, 1e9);
  function updateShadow(px, pz) {
    if (!shadowDirty && Math.hypot(px - shadowAt.x, pz - shadowAt.y) < SH * 0.28) return;
    shadowDirty = false;
    // 阴影相机跟着玩家（往视线前方偏一点），按格子对齐，避免移动时阴影边缘闪烁
    const fx = -Math.sin(player.state.yaw) * SH * 0.35, fz = -Math.cos(player.state.yaw) * SH * 0.35;
    const step = (2 * SH) / Q.shadow * 16;
    shadowAt.set(Math.round((px + fx) / step) * step, Math.round((pz + fz) / step) * step);
    sun.target.position.set(shadowAt.x, 0, shadowAt.y);
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 180);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true;
  }

  /* ---------- 玩家 / 界面 / 景点入口 ---------- */
  let intro = null;
  const audio = createAmbient();
  ctx.cols.boxes.push(...EXTRA);
  const player = createPlayer(camera, canvas, ctx.cols, { enabled: () => !intro && !ui.blocking && !portal.open, joyEl: $("#joy"), knobEl: $("#knob") });
  let pendingStamp = null;
  const portal = createPortal({
    onOpen(spot) {
      running = false;
      renderer.setAnimationLoop(null);
      audio.pause();
      player.release();
      ui.hide();
      const id = spot.small ? "arcade" : spot.att.id;
      pendingStamp = ui.stamp(id) ? id : null;
      savePos(spot);
    },
    onClose(spot) {
      const d = spot.door, o = spot.exitPos;
      player.teleport(o.x, o.z, yawTo(d.x, d.z, o.x, o.z));
      ui.show();
      start();
      audio.resume();
      if (pendingStamp) { const id = pendingStamp; pendingStamp = null; setTimeout(() => ui.playStamp(id), 500); }
      savePos();
    },
  });
  const ui = createUI({
    spots, player, mobile,
    onEnter(spot) {
      if (!spot.att.href || spot.att.soon) {
        ui.toast("这里还在建设中，敬请期待");
        return;
      }
      portal.enter(spot);
    },
    onTravel(spot) { travel(spot); },
    onSound() { return audio.toggle(); },
  });

  // 画质按钮：自动 → 高 → 中 → 低 → 自动（切换后重新载入）
  const qN = $("#qN"), qBtn = $("#qBtn");
  const qLabel = () => (choice === "auto" ? `自动·${TIER_NAMES[tier]}` : TIER_NAMES[tier]);
  if (qN) qN.textContent = qLabel();
  if (qBtn) qBtn.addEventListener("click", () => {
    const order = ["auto", "high", "medium", "low"];
    const next = order[(order.indexOf(choice) + 1) % order.length];
    setChoice(next);
    ui.toast(`画质：${next === "auto" ? `自动（${TIER_NAMES[autoTier]}）` : TIER_NAMES[next]} · 正在重新载入…`, 2000);
    savePos();
    setTimeout(() => { location.href = location.pathname + location.search.replace(/[?&]q=\w+/, "").replace(/^&/, "?"); }, 600);
  });

  function travel(spot) {
    const c = $("#curtain");
    $("#curtainGlyph").textContent = spot ? spot.att.glyph : "门";
    $("#curtainText").textContent = spot ? `前往 ${spot.att.name.split(" · ")[0]}…` : "前往入口大门…";
    c.style.setProperty("--c", spot ? spot.att.color : "#ffd9a0"); portal.paint(c, spot && spot.att);
    c.classList.add("on", "quick");
    setTimeout(() => {
      if (spot) { const v = spot.viewPos, d = spot.door; player.teleport(v.x, v.z, yawTo(v.x, v.z, d.x, d.z), 0.08); }
      else player.teleport(SPAWN.x, GATE_Z + 8, 0, 0.05);
      updateShadow(player.state.x, player.state.z);
      setTimeout(() => c.classList.remove("on", "quick"), 180);
    }, 380);
  }

  /* ---------- 初始位置：#景点 → 门前；刷新 → 上次的位置；否则大门外 ---------- */
  const hashId = decodeURIComponent(location.hash.slice(1));
  const hashSpot = spots.find((s) => !s.small && s.att.id === hashId);
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem("wx.park.pos") || "null"); } catch {}
  if (hashSpot) {
    const d = hashSpot.door, v = hashSpot.viewPos;
    player.teleport(v.x, v.z, yawTo(v.x, v.z, d.x, d.z), 0.08);
    try { history.replaceState(null, "", location.pathname + location.search); } catch {}
  } else if (saved && Number.isFinite(saved.x) && player.walkable(saved.x, saved.z)) {
    player.teleport(saved.x, saved.z, saved.yaw || 0, saved.pitch || 0);
  } else player.teleport(SPAWN.x, SPAWN.z, SPAWN.yaw, 0.02);
  function savePos(spot) {
    const s = player.state;
    const v = spot ? { x: spot.exitPos.x, z: spot.exitPos.z, yaw: yawTo(spot.door.x, spot.door.z, spot.exitPos.x, spot.exitPos.z), pitch: 0 } : { x: s.x, z: s.z, yaw: s.yaw, pitch: s.pitch };
    try { sessionStorage.setItem("wx.park.pos", JSON.stringify(v)); } catch {}
  }
  addEventListener("pagehide", () => { if (!portal.open) savePos(); });

  // 字体加载完再重画一遍招牌
  if (document.fonts && document.fonts.addEventListener) {
    let t;
    document.fonts.addEventListener("loadingdone", () => { clearTimeout(t); t = setTimeout(() => ctx.redraws.forEach((f) => f()), 200); });
  }

  // 第一次来：先站在门外看一眼，点「入园」再穿过月洞门走进来
  if (!hashSpot && !saved) intro = createIntro({ player, onDone() { intro = null; ui.show(); setTimeout(() => ui.hint(), 500); } });
  applyTime(true);
  updateShadow(player.state.x, player.state.z);
  L.step("正在种树…", 0.82);
  { const d = await treeJob; if (d) trees = createTrees(renderer, scene, world.trees, ctx.hedges, d, { tier, density: Q.trees, msaa: Q.msaa }); else { const { plantTrees } = await import("./detail.js"); plantTrees(scene, world.trees, mats.leaf, { detail: 0, density: Q.trees }); } }
  if (trees) trees.setNight(night);
  L.step("马上开园…", 0.9);
  await Promise.race([sky.ready(), new Promise((r) => setTimeout(r, 6000))]);
  await tick();
  try { renderer.compile(scene, camera); } catch {}

  /* ---------- 主循环 ---------- */
  const clock = { last: performance.now(), t: 0 };
  let running = false, timeAcc = 0, saveAcc = 0;
  const bobM = new THREE.Matrix4();
  function frame(now) {
    renderer.info.reset();
    const raw = Math.max(0, (now - clock.last) / 1000);
    clock.last = now;
    const dt = Math.min(raw, 0.05);
    clock.t += dt;
    const t = clock.t;
    q.tick(raw);
    player.update(dt);
    // 奔跑时视野稍微拉宽（缓动）
    const runT = clamp((player.state.speed - 5) / 2.5, 0, 1) * 7;
    if (Math.abs(runT - fovRun) > 0.01) { fovRun += (runT - fovRun) * (1 - Math.exp(-dt * 4)); camera.fov = fovBase + fovRun; camera.updateProjectionMatrix(); }
    if (intro) intro.update(dt, camera);
    if (trees && trees.update(t, camera.position.x, camera.position.z)) shadowDirty = true;
    life.update(dt, t, camera);
    for (const f of world.anim) f(dt, t);
    water.update(dt, t);
    for (const b of ctx.bobbers) { b.mesh.matrix.copy(b.base).premultiply(bobM.makeTranslation(0, Math.sin(t * b.speed) * b.amp, 0)); b.mesh.matrixWorldNeedsUpdate = true; }
    for (const s of ctx.flashers) {
      const ng = clamp((night - 0.2) / 0.6, 0, 1);
      const flick = Math.sin(t * 2.2) > 0.93 ? 0.55 : 1;
      s.material.color.setScalar(lerp(1.05, 1.5 + Math.sin(t * 5) * 0.15, ng) * (ng > 0 ? flick : 1));
    }
    sky.follow(camera);
    updateShadow(player.state.x, player.state.z);
    updatePointLights(dt);
    ui.update(dt);
    timeAcc += dt; saveAcc += dt;
    if (timeAcc > 20) { timeAcc = 0; applyTime(false); }
    if (saveAcc > 2) { saveAcc = 0; savePos(); }
    final.uniforms.uTime.value = t;
    const bloomOn = bloomAllowed && (night > 0.3 || Q.bloomDay);
    bloom.enabled = guard.enabled = bloomOn;
    composer.render(dt);
  }
  function start() {
    if (running) return;
    running = true;
    clock.last = performance.now();
    renderer.setAnimationLoop(frame);
  }
  // 先画一帧再撤掉加载画面
  frame(performance.now());
  start();
  L.done();
  if (intro) intro.show(); else { ui.show(); setTimeout(() => ui.hint(), 900); }

  // 画面出来以后再下载 HDRI 和贴图（中国大陆 / 手机网络下首屏不受影响）
  const assets = { hdr: false, tex: 0 };
  setTimeout(async () => {
    assets.hdr = env.hasHDR;
    await MS.load((k, done) => { assets.tex = done; if (done % 3 === 0) renderer.shadowMap.needsUpdate = true; });
  }, 400);

  window.__park = {
    scene, camera, renderer, player, ui, portal, spots, q, travel, applyTime, life, ctx, tier, Q, gpu, assets, env, mats, sky, get trees() { return trees; }, get intro() { return intro; },
    stats: () => ({ ...renderer.info.render, tier }),
  };
}

boot().catch((e) => { console.error(e); L.fail("乐园加载出错了"); });
