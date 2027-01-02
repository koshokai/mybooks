/*
 * 「澜」LAN-01 —— 原创机甲（模型在 Blender 里建，导出为 assets/lan/lan.bin + lan.json）
 * 一整台机甲 = 一个 SkinnedMesh（每个顶点只跟一根骨骼），9 个材质槽，所以整机只要 9 次绘制。
 * bin 里只存中线件和左半边，右半边在这里镜像出来。
 * 坐标：+Y 上，+Z 前，+X 机体左侧。所有骨骼静止时旋转为 0，动作代码直接写欧拉角。
 */
import * as THREE from "three";
import { MOBILE } from "./render.js";

/** 离镜头多近开始变透明（0 = 关；只在第三人称战斗里开） */
export const NEAR = { value: 0 }, HOT = { value: 0 }; /* HOT：地面版的受击闪光 —— 装甲被打热，不是整台变白 */
export const PAINTS = [
  { id: "yuebai", name: "月白", sub: "初始涂装", A: 0xdfe4ea, A2: 0x2f3f66, B: 0x23283a, C: 0xf08a1e, G: 0x66dcff, cost: 0, fac: "xluan2" },
  { id: "xuanchi", name: "玄朱", sub: "玄色 × 朱砂", A: 0x1c1e24, A2: 0x343841, B: 0x08090b, C: 0xe2261a, G: 0xff5a2a, cost: 0 },
  { id: "tianqing", name: "天青", sub: "天青 × 象牙", A: 0x4d8fa8, A2: 0xe6e0cf, B: 0x15222c, C: 0xf4c33a, G: 0x9affea, cost: 0 },
  { id: "ouhe", name: "藕荷", sub: "藕荷 × 绛紫", A: 0xdcc3cf, A2: 0xa98a9f, B: 0x2a1530, C: 0xff5d8a, G: 0xff9be8, cost: 120 },
  { id: "liujin", name: "鎏金", sub: "全机镀金", A: 0xd79a2c, A2: 0xb97a1c, B: 0x1a1410, C: 0xf5f0e6, G: 0xffd27a, cost: 300, metal: 0.95 },
];

/** 被蚀占住的采掘机械：黑铁、暗红、血橙的光（和太空的敌人同一族） */
export const RUST = { A: 0x24262c, A2: 0x561c14, B: 0x101115, C: 0x8f3a1a, G: 0xff3e18 };
/** 雕刻机体贴图里的原厂颜色（sRGB）：主装甲 / 副装甲 / 点缀。换涂装时按这三个颜色找到对应的甲片再改色，磨损和拼缝都留着 */
const REF = { xluan2: [0xb2b6bc, 0x2f3a4a, 0xdc8418], xsui2: [0x73573f, 0x3e3c3b, 0xa43c2c], xye: [0x797b6a, 0x585a4f, 0xcba230] }; REF.xjluan = REF.xluan2;

const SURF = { // 金属度 / 粗糙度 / 磨损亮边 / 清漆
  A: [0.12, 0.40, 0.5, 0.7], A2: [0.22, 0.42, 0.5, 0.5], B: [0.35, 0.40, 0.55, 0.6], C: [0.12, 0.38, 0.45, 0.7],
  F: [0.85, 0.44, 0.35, 0], S: [1.0, 0.26, 0.2, 0], K: [0.3, 0.55, 0, 0], V: [0.0, 0.06, 0, 1],
};
const FIXED = { F: 0x4c5058, S: 0xb4b6ba, K: 0x15181c, V: 0x0b1016 };

/* VBN：外形也重做过的机体，模型和贴图一起换版本 */
const cache = {}, VBN = { xluan2: "?v=6", xsui2: "?v=6", xye: "?v=6", xjluan: "?v=6", ...Object.fromEntries("xace xbi2 xyuan xjing xshield2 xchui xyi xjet xwing xmote xgnat xcrab xlimu xray xjelly xurchin xpylon".split(" ").map((n) => [n, "?v=7"])) }, VER = VBN, VNM = VBN, HQ = new Set(["xluan2", "xsui2", "xye", "xjluan", "xace", "xbi2", "xyuan", "xjing", "xcrab", "xlimu", "xray", "xpylon"]); /* 贴图改过的机体加版本号，免得手机还用旧缓存 */
/** 载入一台机体：name = lan（澜）| jelly（哨母）| crab（锈蟹）| boss（掘海者） */
export async function loadModel(name, base = "assets/lan/", onProgress) {
  if (cache[name]) return cache[name];
  const tl = new THREE.TextureLoader();
  const tex = (u, srgb) => new Promise((ok, no) => tl.load(base + u, (t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; onProgress && onProgress(u); ok(t); }, undefined, no));
  const sculpt = name[0] === "x", sm = MOBILE && HQ.has(name) ? "s.webp" : ".webp"; // x 开头：雕刻机体，自带颜色 / 法线 / 遮蔽·粗糙·发光三张贴图；HQ 的几台另有一套 _as/_ns/_ms 小图给手机
  const [meta, buf, mask, decal, tN, tM] = await Promise.all([
    fetch(base + name + ".json" + (VBN[name] || "")).then((r) => r.json()),
    fetch(base + name + ".bin" + (VBN[name] || "")).then((r) => r.arrayBuffer()).then((b) => { onProgress && onProgress("bin"); return b; }),
    tex(name + (sculpt ? "_a" + sm : "_mask.webp") + (VER[name] || ""), sculpt), name === "lan" ? tex("decal.webp", true) : null, sculpt ? tex(name + "_n" + sm + (VNM[name] || ""), false) : null, sculpt ? tex(name + "_m" + sm + (VNM[name] || ""), false) : null,
  ]);
  const c = (cache[name] = { name, meta, buf, mask, decal, tN, tM, geo: null });
  buildGeometry(c);
  return c;
}

function buildGeometry(c) {
  const m = c.meta, nv = m.nv, k = m.scale / 32767;
  const names = m.bones.map((b) => b[0]);
  // 骨骼表：左侧骨骼补出右侧
  const bones = [], index = {};
  const add = (name, parent, pos) => { index[name] = bones.length; bones.push({ name, parent, pos }); };
  for (const [n, p, c0] of m.bones) add(n, n === "rifle" ? "hand.R" : n === "blade" ? "shield.L" : p, n === "rifle" ? null : n === "blade" ? null : c0);
  for (const [n, p, [x, y, z]] of m.bones) if (n.endsWith(".L")) add(n.slice(0, -2) + ".R", p.endsWith(".L") ? p.slice(0, -2) + ".R" : p, [-x, y, z]);
  const by = (n) => bones[index[n]];
  if (index.rifle != null) {
    const h = by("hand.R").pos; by("rifle").pos = [h[0] - 0.02, h[1] - 0.95, h[2] + 0.30];
    const s = by("shield.L").pos; by("blade").pos = [s[0] + 0.34, s[1] - 2.35, s[2]];
  }
  const toR = names.map((n) => (n.endsWith(".L") ? index[n.slice(0, -2) + ".R"] : index[n]));

  const P = new Int16Array(c.buf, m.off.pos, nv * 3), N = new Int8Array(c.buf, m.off.nor, nv * 3), U = new Uint16Array(c.buf, m.off.uv, nv * 2);
  const B = new Uint8Array(c.buf, m.off.bone, nv), D = new Uint8Array(c.buf, m.off.side, nv);
  const I = m.idx32 ? new Uint32Array(c.buf, m.off.idx, m.ni) : new Uint16Array(c.buf, m.off.idx, m.ni);
  const rmap = new Int32Array(nv).fill(-1); let nr = 0;
  for (let i = 0; i < nv; i++) if (D[i]) rmap[i] = nv + nr++;
  const T = nv + nr, pos = new Float32Array(T * 3), nor = new Float32Array(T * 3), uv = new Float32Array(T * 2), si = new Uint8Array(T * 4), sw = new Uint8Array(T * 4);
  const off = {}; // 步枪、刀刃的网格原点在自己身上，摆到骨骼的静止位置
  for (const n of ["rifle", "blade"]) if (index[n] != null) off[index[n]] = by(n).pos;
  for (let i = 0; i < nv; i++) {
    const o = off[B[i]] || [0, 0, 0], x = P[i * 3] * k + o[0], y = P[i * 3 + 1] * k + o[1], z = P[i * 3 + 2] * k + o[2];
    const put = (j, sx, b) => {
      pos[j * 3] = x * sx; pos[j * 3 + 1] = y; pos[j * 3 + 2] = z;
      nor[j * 3] = (N[i * 3] / 127) * sx; nor[j * 3 + 1] = N[i * 3 + 1] / 127; nor[j * 3 + 2] = N[i * 3 + 2] / 127;
      uv[j * 2] = U[i * 2] / 65535; uv[j * 2 + 1] = U[i * 2 + 1] / 65535;
      si[j * 4] = b; sw[j * 4] = 255;
    };
    put(i, 1, B[i]);
    if (D[i]) put(rmap[i], -1, toR[B[i]]);
  }
  const out = [], groups = [];
  for (const [slot, st, n] of m.groups) {
    const g0 = out.length;
    for (let t = st; t < st + n; t += 3) {
      const a = I[t], b = I[t + 1], d = I[t + 2];
      out.push(a, b, d);
      if (rmap[a] >= 0 && rmap[b] >= 0 && rmap[d] >= 0) out.push(rmap[a], rmap[d], rmap[b]);
    }
    groups.push([slot, g0, out.length - g0]);
  }
  // 贴花并进同一个网格，单独一组
  const dv = m.decal.v, dn = dv.length;
  const cat = (A, extra, C) => { const r = new C(A.length + extra.length); r.set(A); r.set(extra, A.length); return r; };
  const dp = [], dno = [], du = [], ds = [], dw = [];
  for (const v of dv) { const b = v[8], o = b === "rifle" || b === "blade" ? by(b).pos : [0, 0, 0]; dp.push(v[0] + o[0], v[1] + o[1], v[2] + o[2]); dno.push(v[3], v[4], v[5]); du.push(v[6], v[7]); ds.push(index[b], 0, 0, 0); dw.push(255, 0, 0, 0); }
  const g0 = out.length; for (const i of m.decal.i) out.push(i + T); if (m.decal.i.length) groups.push(["D", g0, m.decal.i.length]);

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(cat(pos, dp, Float32Array), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(cat(nor, dno, Float32Array), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(cat(uv, du, Float32Array), 2));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(cat(si, ds, Uint8Array), 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(cat(sw, dw, Uint8Array), 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(out), 1));
  groups.forEach(([, a, n], i) => g.addGroup(a, n, i));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 9, 0), 18);
  c.geo = g; c.slots = groups.map((x) => x[0]); c.bones = bones; c.index = index;
}

/** 给标准材质加上：烘焙遮蔽 / 边缘掉漆 / 流痕 / 动画片式轮廓光 / 受击闪白 / 扫描显形 */
export function stylize(mat, shared, { mask, wear = 0.4, rim = 1, dirt = 0.35 } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, { tMask: { value: mask }, uWear: { value: wear }, uRim: { value: rim }, uDirt: { value: dirt } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vMk; varying vec3 vWp;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\nvMk = uv; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec2 vMk; varying vec3 vWp;
      uniform float uHotF; uniform sampler2D tMask; uniform float uWear, uRim, uDirt, uFlash, uScan, uSunVis, uNear; uniform vec3 uRimCol, uRimDir, uFlashCol, uScanCol;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      ${mask ? "vec3 mk = texture2D(tMask, vMk).rgb;" : "vec3 mk = vec3(1.0, 0.0, 0.5);"}
      if (uScan < 900.0 && vWp.y > uScan) discard;
      { float nz_ = length(vViewPosition); if (nz_ < uNear && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(uNear * 0.45, uNear, nz_) + 0.04) discard; } // 贴近镜头：网点透明
      float cav = mk.r;
      float grime = smoothstep(0.45, 0.75, mk.b) * uDirt;
      diffuseColor.rgb *= mix(vec3(0.16, 0.20, 0.28), vec3(1.0), smoothstep(0.0, 0.85, cav));
      diffuseColor.rgb *= 1.0 - 0.45 * grime * (1.0 - 0.6 * cav) - 0.10 * grime;
      diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.5 + vec3(0.10, 0.105, 0.11), vec3(0.92)), clamp(mk.g * uWear * 1.6, 0.0, 1.0));`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + grime * 0.28 - mk.g * uWear * 0.12, 0.04, 1.0);")
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>
      { float aoK = mix(0.25, 1.0, cav); reflectedLight.indirectDiffuse *= aoK; reflectedLight.indirectSpecular *= smoothstep(0.05, 0.9, cav);
        #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect *= smoothstep(0.1, 0.95, cav);
        #endif
      }`)
      .replace("#include <opaque_fragment>", `
      { vec3 V_ = normalize(vViewPosition); float f = 1.0 - clamp(dot(normal, V_), 0.0, 1.0);
        float side = clamp(dot(normal, uRimDir) * 0.6 + 0.4, 0.0, 1.0);
        outgoingLight += uRimCol * uRim * f * f * f * side * smoothstep(0.2, 0.9, cav);
        outgoingLight = mix(mix(outgoingLight, uFlashCol, uFlash), outgoingLight * (1.0 + 2.2 * uFlash) + vec3(1.0, 0.52, 0.22) * uFlash * (0.42 + 3.0 * f * f), uHotF);
        if (uScan < 900.0) outgoingLight += uScanCol * smoothstep(0.55, 0.0, uScan - vWp.y);
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => "wx-styl" + (mask ? 1 : 0);
  return mat;
}

/** 漆下面是钢：金属度比贴图里写的再高一档 */
const heavy = (c) => Math.max(0.44, (c.meta.metal ?? 0.3) + 0.14);
/** 雕刻机体的材质：贴图里已经有颜色、凹凸、遮蔽和裂缝里的光；沿用同一套轮廓光 / 闪白 / 近处网点 */
function sculptMat(c, shared, uGlow, uTint, re) {
  const cr = !!c.meta.crisp, m = new THREE.MeshStandardMaterial({ map: c.mask, normalMap: c.tN, metalness: heavy(c), roughness: 1 }); // crisp：硬表面新流程出的机体，漆面不带金属感
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, { tMask: { value: c.tM }, uGlow, uTint }, re || {});
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vMk;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvMk = uv;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      uniform float uHotF; varying vec2 vMk; uniform sampler2D tMask; uniform float uFlash, uNear; uniform vec3 uRimCol, uRimDir, uFlashCol, uGlow, uTint;${re ? "uniform float uRe; uniform vec3 uRf[3], uTo[3];" : ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      { float nz_ = length(vViewPosition); if (nz_ < uNear && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(uNear * 0.45, uNear, nz_) + 0.04) discard; }
      vec3 mk = texture2D(tMask, vMk).rgb; float pm_;${re ? `
      if (uRe > 0.5) { vec3 c0 = diffuseColor.rgb, q0 = sqrt(c0), t0 = vec3(1.0); float ws = 1e-3, lc = dot(c0, vec3(0.2126, 0.7152, 0.0722)); vec3 acc = vec3(0.0); for (int i = 0; i < 3; i++) { vec3 d0 = q0 - sqrt(uRf[i]); float w0 = exp(-dot(d0, d0) * (i == 2 ? 26.0 : 38.0)); acc += w0 * uTo[i] * min(pow(lc / dot(uRf[i], vec3(0.2126, 0.7152, 0.0722)), 0.8), 1.45); ws += w0; } diffuseColor.rgb = mix(c0, min(acc / ws, vec3(0.95)), max(smoothstep(0.24, 0.62, ws), smoothstep(0.26, 0.42, max(q0.r, max(q0.g, q0.b))))); }` : ""} { float l0 = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb *= uTint * ${cr ? "mix(0.16, 1.0, smoothstep(0.08, 0.88, mk.r))" : "mix(0.10, 1.0, smoothstep(0.10, 0.92, mk.r)) * mix(0.66, 1.06, smoothstep(0.01, 0.30, l0))"}; pm_ = smoothstep(0.035, 0.15, l0); }`)
      .replace("#include <metalnessmap_fragment>", cr ? "float metalnessFactor = metalness > 0.7 ? metalness * mix(0.75, 1.0, pm_) : mix(0.72, 0.05, pm_); /* 浅色是漆，深色是钢 */" : "#include <metalnessmap_fragment>")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(mk.g * 0.86, 0.10, 1.0);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { /* 倒角、拼缝两侧和铆钉头：漆磨掉了，露出底下的钢。坡度直接用法线贴图的，不多采样 */
        float sl = length(mapN.xy), ed = smoothstep(0.24, 0.58, sl) * smoothstep(0.42, 0.86, mk.r) * (1.0 - smoothstep(0.05, 0.3, mk.b)); vec3 st = vec3(0.50, 0.52, 0.545);
        diffuseColor.rgb = mix(diffuseColor.rgb, max(st, diffuseColor.rgb), ed * ${cr ? "0.40" : "0.72"}); metalnessFactor = mix(metalnessFactor, 1.0, ed * ${cr ? "0.45" : "0.85"}); roughnessFactor = mix(roughnessFactor, 0.26, ed * 0.8); }`)
      .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>
      #if defined(RE_IndirectDiffuse)
        iblIrradiance = mix(iblIrradiance, vec3(dot(iblIrradiance, vec3(0.2126, 0.7152, 0.0722))), 0.62); /* 天光压掉一半多的颜色：白甲在蓝天下还是白的 */
      #endif
      #if defined(RE_IndirectSpecular)
        radiance = mix(radiance, vec3(dot(radiance, vec3(0.2126, 0.7152, 0.0722))), 0.45);
      #endif`)
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(0.08, 1.0, mk.r); reflectedLight.indirectSpecular *= smoothstep(0.05, 0.95, mk.r);")
      .replace("#include <opaque_fragment>", `
      { vec3 V_ = normalize(vViewPosition); float f = 1.0 - clamp(dot(normal, V_), 0.0, 1.0); float side = clamp(dot(normal, uRimDir) * 0.6 + 0.4, 0.0, 1.0);
        outgoingLight += uRimCol * f * f * f * side * smoothstep(0.15, 0.8, mk.r); { float lq = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), ov = max(lq - 0.74, 0.0); outgoingLight *= (lq - ov + ov / (1.0 + ov * 1.6)) / max(lq, 1e-3); } /* 高光收一收：夕阳正对着白甲时不再糊成一片白 */ outgoingLight += ${c.meta.amber ? 'mix(uGlow, vec3(0.6, 0.2, 0.02) * max(uGlow.r, max(uGlow.g, uGlow.b)), smoothstep(0.25, 0.6, diffuseColor.r - diffuseColor.b))' : 'uGlow'} * mk.b * mk.b; if (uHotF > 0.5) { float up_ = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)) * 0.5 + 0.5, lm = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)); outgoingLight += (diffuseColor.rgb * 0.95 + 0.010) * vec3(0.66, 0.76, 0.92) * (0.25 + 0.75 * up_) * mk.r * 0.62 * (1.0 - smoothstep(0.04, 0.30, lm)); } /* 夜里的星球：只托一下最暗的地方，缝还是黑的 */ vec3 hf = outgoingLight * (1.0 + 2.2 * uFlash) + vec3(1.0, 0.52, 0.22) * uFlash * (0.42 + 3.0 * f * f); outgoingLight = mix(mix(outgoingLight, uFlashCol, uFlash), hf, uHotF); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "wx-sculpt" + (c.meta.amber ? "-am" : "") + (cr ? "-cr" : "") + (re ? "-re" : "");
  return m;
}

export const makeShared = () => ({
  uNear: NEAR, uHotF: HOT, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(3, 3, 3) }, uScan: { value: 999 }, uScanCol: { value: new THREE.Color(0.6, 2.4, 3.2) }, uSunVis: { value: 1 },
  uRimCol: { value: new THREE.Color(0.5, 0.7, 1.0) }, uRimDir: { value: new THREE.Vector3(0, 0.4, 0) },
});

export function createRig(c, { physical = true, glow = 6, dirt = 0.35, wearK = 1 } = {}) {
  const shared = makeShared();
  const mats = {}, list = [], uGlow = { value: new THREE.Color() }, uTint = { value: new THREE.Color(1, 1, 1) }, rf = REF[c.name], re = rf && { uRe: { value: 0 }, uRf: { value: rf.map((h) => new THREE.Color(h)) }, uTo: { value: rf.map((h) => new THREE.Color(h)) } };
  for (const s of c.slots) {
    let m;
    if (s === "X") m = sculptMat(c, shared, uGlow, uTint, re);
    else if (s === "G") m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    else if (s === "D") m = stylize(new THREE.MeshStandardMaterial({ map: c.decal, transparent: true, roughness: 0.55, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }), shared, { mask: null, rim: 0.6 });
    else {
      const [me, ro, wear, cc] = SURF[s];
      const Ctor = physical && cc ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
      m = new Ctor({ color: FIXED[s] ?? 0xffffff, metalness: me, roughness: ro });
      if (physical && cc) { m.clearcoat = cc; m.clearcoatRoughness = 0.18; }
      stylize(m, shared, { mask: s === "V" || s === "K" ? null : c.mask, wear: wear * wearK, dirt, rim: s === "V" ? 0.4 : 1 });
    }
    m.name = s; mats[s] = m; list.push(m);
  }
  // 骨骼
  const bones = c.bones.map((b) => { const o = new THREE.Bone(); o.name = b.name; return o; });
  const B = {};
  c.bones.forEach((b, i) => {
    B[b.name] = bones[i];
    const pp = b.parent ? c.bones[c.index[b.parent]].pos : [0, 0, 0];
    bones[i].position.set(b.pos[0] - pp[0], b.pos[1] - pp[1], b.pos[2] - pp[2]);
    bones[i].userData.rest = bones[i].position.clone();
    if (b.parent) bones[c.index[b.parent]].add(bones[i]);
  });
  const group = new THREE.Group();
  group.add(B.root); group.updateMatrixWorld(true);
  const mesh = new THREE.SkinnedMesh(c.geo, list);
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);

  const wa = c.meta.wingAxis;
  const api = {
    name: c.name, group, mesh, bones: B, mats, shared,
    wingAxis: { L: new THREE.Vector3(...wa), R: new THREE.Vector3(wa[0], -wa[1], -wa[2]) }, // 镜像后的旋转轴（伪矢量）
    rest: Object.fromEntries(c.bones.map((b) => [b.name, new THREE.Vector3(...b.pos)])),
    glowColor: new THREE.Color(), glowPower: glow, paint: null, ext: c.meta.ext || null, // ext：枪口、刀尖、喷口（燧、霆各有自己的）
    setPaint(p) {
      api.paint = p;
      for (const s of ["A", "A2", "B", "C"]) {
        if (!mats[s]) continue;
        mats[s].color.setHex(p[s]);
        mats[s].metalness = p.metal && s !== "B" ? p.metal : SURF[s][0]; mats[s].roughness = p.metal && s !== "B" ? 0.24 : SURF[s][1];
      }
      if (mats.D) mats.D.color.setHex(p.A === 0x1c1e24 ? 0xb8bcc4 : 0xffffff);
      if (re) { re.uRe.value = p.A != null && p.fac !== (c.name === "xjluan" ? "xluan2" : c.name) ? 1 : 0; if (p.A != null) { re.uTo.value[0].setHex(p.A); re.uTo.value[1].setHex(p.A2); re.uTo.value[2].setHex(p.C); } if (mats.X) mats.X.metalness = p.metal || heavy(c); }
      uTint.value.setRGB(1, 1, 1); if (p.T != null) uTint.value.setHex(p.T).multiplyScalar(p.Tk || 1);
      api.glowColor.setHex(p.G); api.setGlow(1);
      shared.uScanCol.value.copy(api.glowColor).multiplyScalar(3);
    },
    /** 发光部件亮度（0 = 断电） */
    setGlow(k) { uGlow.value.copy(api.glowColor).multiplyScalar(0.02 + api.glowPower * k); if (mats.G) mats.G.color.copy(api.glowColor).multiplyScalar(0.02 + api.glowPower * k); },
  };
  api.setPaint(c.name === "lan" ? PAINTS[0] : RUST);
  return api;
}
