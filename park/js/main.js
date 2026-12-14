/*
 * 万象乐园 · Wanxiang Park —— 第一人称 3D 主题乐园（整个站点的入口）
 * 每个世界都是园里的一座景点：走到门口，进入；在同一个页面里全屏打开，返回时回到门外。
 */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { autoQuality } from "../../shared/perf.js";
import { Batcher, Kit, glowMaterial, clamp, lerp } from "./util.js";
import { createSky, createHills, palette, hourNow } from "./sky.js";
import { buildWorld, pavingTexture } from "./world.js";
import { buildAttractions } from "./buildings.js";
import { createLife } from "./life.js";
import { createPlayer, yawTo } from "./player.js";
import { createUI } from "./ui.js";
import { createPortal } from "./portal.js";
import { createAmbient } from "./audio.js";
import { ATTRACTIONS, SPAWN, GATE_Z } from "./data.js";

const L = window.__wxLoad || { step() {}, done() {}, fail() {} };
const $ = (s) => document.querySelector(s);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mobile = matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

/** 防止后期处理里出现 NaN / 无穷大（曾经在手机上导致大片黑块） */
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

async function boot() {
  L.step("正在搭建园区…", 0.12);
  const canvas = $("#park");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", stencil: false });
    if (!renderer.getContext()) throw new Error("no gl");
  } catch (e) {
    L.fail("你的设备暂时打不开 3D 画面");
    return;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); L.fail("3D 画面意外中断了，刷新一下试试"); });

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe3f0, 90, 520);
  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 1400);
  camera.rotation.order = "YXZ";

  /* ---------- 材质 ---------- */
  const paving = pavingTexture();
  const mats = {
    std: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }),
    std2: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide }),
    flat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: true }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.85 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
    pave: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, map: paving, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    brick: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, map: brickTexture() }),
    win: glowMaterial({ day: "#7aa3c6", dayMix: 0.82, nightGain: 1.25 }),
    neon: glowMaterial({ dayGain: 1.0, nightGain: 2.3 }),
    lamp: glowMaterial({ day: "#f2ead8", dayMix: 0.55, nightGain: 2.4 }),
  };
  for (const k of ["std", "std2", "flat", "metal", "brick"]) mats[k].userData.cast = true;
  mats.pave.userData.worldUV = 1 / 3.2;
  mats.brick.userData.worldUV = 1 / 1.6;
  mats.glass.userData.receive = false;
  const glows = [mats.win, mats.neon, mats.lamp];

  /* ---------- 搭建 ---------- */
  const ctx = {
    batch: new Batcher(), cols: { boxes: [], circles: [], walk: [], dyn: [] }, signs: new THREE.Group(), redraws: [],
    scene, flags: [], cloth: [], bulbs: [], flashers: [], bobbers: [], Kit,
  };
  scene.add(ctx.signs);
  await tick();
  const world = buildWorld(ctx, mats);
  L.step("正在建造景点…", 0.35);
  await tick();
  const spots = buildAttractions(ctx);
  L.step("正在铺设道路与灯光…", 0.55);
  await tick();
  const statics = new THREE.Group();
  statics.name = "static";
  scene.add(statics);
  ctx.batch.build(mats, statics);
  const sky = createSky(scene);
  createHills(scene, mats.flat);
  const life = createLife(scene, mats, ctx, { mobile, lamps: world.lamps, spots });
  L.step("正在点亮天空…", 0.72);
  await tick();

  /* ---------- 灯光 ---------- */
  const hemi = new THREE.HemisphereLight(0xc8e0ff, 0x6d5c48, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 1; sc.far = 400;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  // 环境反射（金属 / 玻璃用）：从天空生成
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.group.children[0].geometry, sky.group.children[0].material));
  let envRT = null, envNight = -1;
  function refreshEnv(n) {
    if (Math.abs(n - envNight) < 0.12 && envRT) return;
    envNight = n;
    const old = envRT;
    envRT = pmrem.fromScene(envScene, 0, 1, 1000);
    scene.environment = envRT.texture;
    if (old) old.dispose();
  }

  /* ---------- 后期（只在夜里开泛光） ---------- */
  const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new ShaderPass(GuardShader));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.6, mobile ? 0.18 : 0.45, mobile ? 1.0 : 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let bloomAllowed = true, night = 0;

  /* ---------- 画质 ---------- */
  let pr = 1;
  const q = autoQuality({
    id: "park",
    maxPR: Math.min(devicePixelRatio || 1, mobile ? 2 : 1.75),
    setPR: (v) => { pr = v; resize(); },
    setBloom: (on) => { bloomAllowed = on; },
  });
  function resize() {
    const w = innerWidth, h = innerHeight;
    camera.aspect = w / h;
    camera.fov = w < h ? 78 : 66;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    const proj = (h * pr) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    if (ctx.jetU) ctx.jetU.uScale.value = proj * 0.26;
    life.setViewport(proj);
  }
  addEventListener("resize", resize);
  resize();

  /* ---------- 时间与天色 ---------- */
  let lastHour = -1;
  function applyTime(force) {
    const h = hourNow();
    if (!force && Math.abs(h - lastHour) < 0.02) return;
    lastHour = h;
    const p = palette(h);
    night = p.night;
    sky.apply(p);
    scene.fog.color.copy(p.fog);
    scene.fog.near = lerp(90, 60, night); scene.fog.far = lerp(560, 420, night);
    hemi.color.copy(p.hs); hemi.groundColor.copy(p.hg); hemi.intensity = p.hI * 0.75;
    sun.color.copy(p.sun); sun.intensity = p.sunI;
    sunDir.copy(p.sunDir);
    renderer.toneMappingExposure = p.exp;
    const w = ctx.water;
    w.uTop.value.copy(p.top); w.uHor.value.copy(p.hor); w.uSunDir.value.copy(p.sunDir); w.uSunCol.value.copy(p.sun);
    w.uFog.value.copy(p.fog); w.uFogR.value.set(scene.fog.near, scene.fog.far); w.uNight.value = night;
    w.uDeep.value.set("#0b6a86").lerp(new THREE.Color("#061a30"), night);
    w.uShallow.value.set("#2fb8b0").lerp(new THREE.Color("#163a5a"), night);
    for (const m of glows) m.userData.u.uNight.value = clamp((night - 0.2) / 0.6, 0, 1);
    const ng = clamp((night - 0.2) / 0.6, 0, 1);
    ctx.signs.traverse((o) => { if (o.material && o.material.userData.glow) o.material.color.setScalar(lerp(0.95, o.material.userData.glow, ng)); });
    life.setNight(night);
    audio.setNight(night);
    if (ctx.jetU) ctx.jetU.uBright.value = lerp(1, 1.4, ng);
    bloom.strength = lerp(0.3, 0.62, ng) * (mobile ? 0.5 : 1); // 竖屏手机上招牌占满画面，泛光要收一点
    refreshEnv(night);
    shadowDirty = true;
  }
  const sunDir = new THREE.Vector3(0, 1, 0);
  let shadowDirty = true;
  const shadowAt = new THREE.Vector2(1e9, 1e9);
  function updateShadow(px, pz) {
    if (!shadowDirty && Math.hypot(px - shadowAt.x, pz - shadowAt.y) < 14) return;
    shadowDirty = false;
    shadowAt.set(Math.round(px / 8) * 8, Math.round(pz / 8) * 8);
    sun.target.position.set(shadowAt.x, 0, shadowAt.y);
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 160);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true;
  }

  /* ---------- 玩家 / 界面 / 景点入口 ---------- */
  const audio = createAmbient();
  const player = createPlayer(camera, canvas, ctx.cols, { enabled: () => !ui.blocking && !portal.open, joyEl: $("#joy"), knobEl: $("#knob") });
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
        ui.toast(spot.att.id === "mech" ? "机甲机库正在施工，「澜」很快就能开出来，敬请期待！" : "这里还在建设中，敬请期待");
        return;
      }
      portal.enter(spot);
    },
    onTravel(spot) { travel(spot); },
    onSound() { return audio.toggle(); },
  });

  function travel(spot) {
    const c = $("#curtain");
    $("#curtainGlyph").textContent = spot ? spot.att.glyph : "门";
    $("#curtainText").textContent = spot ? `前往 ${spot.att.name.split(" · ")[0]}…` : "前往入口大门…";
    c.style.setProperty("--c", spot ? spot.att.color : "#c8423a");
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

  applyTime(true);
  updateShadow(player.state.x, player.state.z);
  L.step("马上开园…", 0.9);
  await tick();
  try { renderer.compile(scene, camera); } catch {}

  /* ---------- 主循环 ---------- */
  const clock = { last: performance.now(), t: 0 };
  let running = false, timeAcc = 0, saveAcc = 0;
  const bobM = new THREE.Matrix4();
  function frame(now) {
    const raw = Math.max(0, (now - clock.last) / 1000);
    clock.last = now;
    const dt = Math.min(raw, 0.05);
    clock.t += dt;
    const t = clock.t;
    q.tick(raw);
    player.update(dt);
    life.update(dt, t, camera);
    for (const f of world.anim) f(dt, t);
    ctx.water.uTime.value = t;
    for (const b of ctx.bobbers) { b.mesh.matrix.copy(b.base).premultiply(bobM.makeTranslation(0, Math.sin(t * b.speed) * b.amp, 0)); b.mesh.matrixWorldNeedsUpdate = true; }
    for (const s of ctx.flashers) {
      const ng = clamp((night - 0.2) / 0.6, 0, 1);
      const flick = Math.sin(t * 2.2) > 0.93 ? 0.55 : 1;
      s.material.color.setScalar(lerp(1, 1.5 + Math.sin(t * 5) * 0.15, ng) * (ng > 0 ? flick : 1));
    }
    sky.follow(camera);
    updateShadow(player.state.x, player.state.z);
    ui.update(dt);
    timeAcc += dt; saveAcc += dt;
    if (timeAcc > 20) { timeAcc = 0; applyTime(false); }
    if (saveAcc > 2) { saveAcc = 0; savePos(); }
    if (bloomAllowed && night > 0.3) composer.render(dt);
    else renderer.render(scene, camera);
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
  ui.show();
  setTimeout(() => ui.hint(), 900);
  window.__park = { scene, camera, renderer, player, ui, portal, spots, q, travel, applyTime, life, ctx, stats: () => renderer.info.render };
}

function brickTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  x.fillStyle = "#d8cbbb"; x.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) {
    const v = 200 + Math.floor(Math.random() * 55);
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(k * 32 + (r % 2) * 16 + 1.5, r * 16 + 1.5, 29, 13);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

boot().catch((e) => { console.error(e); L.fail("乐园加载出错了"); });
