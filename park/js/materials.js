/*
 * 万象乐园 · 材质
 * - PBR 贴图（Poly Haven，CC0）：先用纯色上场（首帧快），贴图一张张到了再无缝换上，不重新编译着色器。
 * - 贴图只提供「细节」：颜色由顶点色决定（贴图除以它自己的平均色），设计好的配色不会被贴图带偏。
 * - 大面积地面做「反平铺」：再用一个很大的尺度采样一次，打散重复感。
 * - 玻璃 / 窗：白天反射天空（菲涅耳），夜里窗户自己发光。
 */
import * as THREE from "three";
import { glowMaterial } from "./util.js";

const BASE = "park/assets/tex/";
/** m：一张贴图在世界里覆盖几米 */
export const TEX = {
  grass: { file: "grass", m: 4.2, anti: true },
  pave: { file: "pave", m: 2.4, anti: true },
  prom: { file: "promenade", m: 2.6, anti: true },
  plaster: { file: "plaster", m: 3.2 },
  marble: { file: "marble", m: 2.8 },
  stone: { file: "stone", m: 3.2, ao: 0.4 }, // 这张的 AO 很深（平均 0.47），减弱，免得阴影里发黑
  brick: { file: "brick", m: 1.9 },
  wood: { file: "wood", m: 1.5 },
  roof: { file: "roof", m: 1.9 },
  corr: { file: "corr", m: 2.4 },
  rock: { file: "rock", m: 3.6 },
};
const ORDER = ["grass", "pave", "prom", "plaster", "marble", "stone", "brick", "wood", "roof", "corr", "rock"];

function placeholder(rgb, srgb) {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const x = c.getContext("2d");
  x.fillStyle = `rgb(${rgb.join(",")})`;
  x.fillRect(0, 0, 1, 1);
  const t = new THREE.Texture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 1;
  t.unpackAlignment = 1; // 换上真贴图时改成 4：缓存键变化 → 重新分配显存（尺寸不同）
  t.needsUpdate = true;
  return t;
}

function makeSet(def) {
  return {
    def,
    map: placeholder([255, 255, 255], true),
    nor: placeholder([128, 128, 255], false),
    arm: placeholder([255, 255, 255], false),
    norm: { value: new THREE.Vector3(1, 1, 1) }, // 1 / 贴图平均色（线性）
    loaded: false,
  };
}

/** 给标准材质打补丁：贴图颜色除以平均色；可选反平铺；可选额外的自发光项 */
function patch(m, set, { anti = false, extra = null, key = "" } = {}) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uTexNorm = set.norm;
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", "uniform vec3 uTexNorm;\nvoid main() {")
      .replace("#include <map_fragment>", `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D(map, vMapUv);
        vec3 dtl = min(sampledDiffuseColor.rgb * uTexNorm, vec3(2.5));
        ${anti ? `float macro = texture2D(map, vMapUv * 0.083 + vec2(0.37, 0.11)).g * uTexNorm.g;
        float macro2 = texture2D(map, vMapUv * 0.021 + vec2(0.71, 0.53)).r * uTexNorm.r;
        dtl *= clamp(0.72 + 0.28 * macro, 0.6, 1.3) * clamp(0.8 + 0.2 * macro2, 0.7, 1.2);` : ""}
        diffuseColor.rgb *= dtl;
      #endif`);
    if (extra) extra(s);
  };
  m.customProgramCacheKey = () => "wxtex" + (anti ? "a" : "") + key;
}

export function createMaterials(renderer, settings) {
  const sets = {};
  for (const k of ORDER) sets[k] = makeSet(TEX[k]);

  const tex = (k, o = {}) => {
    const S = sets[k];
    const m = new THREE.MeshStandardMaterial({
      vertexColors: o.vertexColors !== false, color: o.color || 0xffffff,
      map: S.map, normalMap: S.nor, roughnessMap: S.arm, metalnessMap: S.arm, aoMap: S.arm,
      roughness: o.roughness ?? 1, metalness: o.metalness ?? 0, aoMapIntensity: o.ao ?? S.def.ao ?? 0.85,
      normalScale: new THREE.Vector2(o.ns ?? 1, o.ns ?? 1), side: o.side || THREE.FrontSide,
      polygonOffset: !!o.offset, polygonOffsetFactor: o.offset ? -1 : 0, polygonOffsetUnits: o.offset ? -2 : 0,
    });
    m.userData.worldUV = 1 / S.def.m;
    m.userData.cast = o.cast !== false;
    patch(m, S, { anti: !!S.def.anti && o.anti !== false, key: o.key || "", extra: o.extra || null });
    return m;
  };

  /* ---- 不带贴图的 ---- */
  const std = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, normalMap: sets.plaster.nor, normalScale: new THREE.Vector2(0.35, 0.35) });
  std.userData.worldUV = 1 / 2.6;
  const std2 = std.clone(); std2.side = THREE.DoubleSide; std2.userData = { ...std.userData };
  // 光面漆（单轨列车、路灯杆、栏杆、售货亭）
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.12 });
  // 金属（铜、金饰）
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.92 });
  const flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: true });

  // 玻璃：低透明度 + 菲涅耳（斜着看反射更强，不透明度也跟着变高）
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 });
  glass.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `
      float gNdv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
      float gFr = 1.0 - gNdv; gFr = gFr * gFr; gFr = gFr * gFr;
      diffuseColor.a = clamp(diffuseColor.a + gFr * 0.7, 0.0, 0.92);
      #include <opaque_fragment>`);
  };
  glass.customProgramCacheKey = () => "wxglass";
  glass.userData.receive = false;

  // 窗：白天是反光的深色玻璃，夜里顶点色发光
  const winU = { uNight: { value: 0 }, uGain: { value: 1.3 }, uDay: { value: new THREE.Color("#33424f") } };
  const win = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.0, envMapIntensity: 1.35 });
  win.userData.u = winU;
  win.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, winU);
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", "uniform float uNight, uGain; uniform vec3 uDay;\nvoid main() {")
      .replace("#include <color_fragment>", "vec3 wLit = vColor;\n diffuseColor.rgb = mix(uDay, wLit * 0.35, uNight);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += wLit * (0.05 + uNight * uGain);");
  };
  win.customProgramCacheKey = () => "wxwin";

  const mats = {
    std, std2, paint, metal, flat, glass, win,
    grass: tex("grass", { vertexColors: false, color: "#8cbb63", key: "g" }),
    pave: tex("pave", { offset: true, cast: false }),
    prom: tex("prom", { offset: true, cast: false }),
    plaster: tex("plaster", { ns: 0.9 }),
    plaster2: tex("plaster", { ns: 0.9, side: THREE.DoubleSide, key: "d" }),
    marble: tex("marble", { roughness: 0.9 }),
    stone: tex("stone"),
    brick: tex("brick"),
    wood: tex("wood", { ns: 0.9 }),
    roof: tex("roof", { ns: 1.2, side: THREE.DoubleSide, key: "d" }),
    corr: tex("corr", { metalness: 0.55, roughness: 0.9, side: THREE.DoubleSide, key: "d" }),
    rock: tex("rock", { ns: 1.3 }),
    stone2: tex("stone", { side: THREE.DoubleSide, key: "d" }),
    stoneF: tex("stone", { offset: true, cast: false, key: "o" }),
    // 树叶 / 绿篱：用草叶贴图做细节 + 轻微透光（背光面不会死黑）
    leaf: tex("grass", { ns: 0.9, key: "leaf", anti: false, extra: (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.07;");
    } }),
    // 霓虹 / 灯泡（不受光照，夜里变亮）
    neon: glowMaterial({ dayGain: 1.0, nightGain: 2.3 }),
    lamp: glowMaterial({ day: "#f2ead8", dayMix: 0.55, nightGain: 2.4 }),
  };
  mats.leaf.userData.worldUV = 1 / 1.8;
  // 抛光青铜（浑天仪、雕塑）：不用顶点色
  mats.bronze = new THREE.MeshStandardMaterial({ color: "#b8863f", metalness: 1, roughness: 0.24 });
  mats.gold = new THREE.MeshStandardMaterial({ color: "#d9a948", metalness: 1, roughness: 0.2 });
  for (const k of ["std", "std2", "paint", "metal", "leaf", "flat"]) mats[k].userData.cast = true;

  /* ---- 逐步加载贴图 ---- */
  const maxAniso = Math.min(settings.tier === "low" ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const avgCanvas = document.createElement("canvas");
  avgCanvas.width = avgCanvas.height = 16;
  const avgCtx = avgCanvas.getContext("2d", { willReadFrequently: true });
  const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  function average(img) {
    avgCtx.clearRect(0, 0, 16, 16);
    avgCtx.drawImage(img, 0, 0, 16, 16);
    const d = avgCtx.getImageData(0, 0, 16, 16).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += toLin(d[i] / 255); g += toLin(d[i + 1] / 255); b += toLin(d[i + 2] / 255); }
    const n = d.length / 4;
    return [r / n, g / n, b / n];
  }
  const loadImg = (url) => new Promise((res, rej) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => res(img));
    img.onerror = () => rej(new Error("tex " + url));
    img.src = url;
  });
  function swap(t, img) {
    t.image = img;
    t.anisotropy = maxAniso;
    t.unpackAlignment = 4;
    t.needsUpdate = true;
  }
  async function loadSet(k) {
    const S = sets[k], f = BASE + S.def.file;
    const [d, n, a] = await Promise.all([loadImg(f + "_diff.jpg"), loadImg(f + "_nor.jpg"), loadImg(f + "_arm.jpg")]);
    const avg = average(d);
    S.norm.value.set(1 / Math.max(avg[0], 0.02), 1 / Math.max(avg[1], 0.02), 1 / Math.max(avg[2], 0.02));
    swap(S.map, d); swap(S.nor, n); swap(S.arm, a);
    S.loaded = true;
  }
  /** 依次加载（同时 2 组）；onEach(key, done, total) */
  async function load(onEach) {
    const queue = ORDER.slice();
    let done = 0;
    const worker = async () => {
      while (queue.length) {
        const k = queue.shift();
        try { await loadSet(k); } catch (e) { console.warn(e.message); }
        done++;
        onEach && onEach(k, done, ORDER.length);
        await new Promise((r) => setTimeout(r, 30)); // 给主线程喘口气
      }
    };
    await Promise.all([worker(), worker()]);
  }

  return { mats, sets, load, glows: [win, mats.neon, mats.lamp] };
}
