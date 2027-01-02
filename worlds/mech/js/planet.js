/*
 * 星球：七颗星球 = 七个战场。天空、地表、岩石、残骸、碰撞盒、长影子全部在进关时由代码生成，只下载两三张小材质。
 *   PLANETS[id]    每颗星球的数据（天色、太阳、天体、地表、地貌、天气）
 *   createPlanets  管理当前星球：load(id) → 换天空、换地表、换地貌；同一时间显存里只留一颗
 * 布局跟着任务点走：起点、星门、供氧塔、中继塔、首领场地四周留空，其余地方撒石头，石头之间一定走得过去。
 */
import * as THREE from "three";
import { SUN, SKY_GLSL, FOG_GLSL, tex } from "./level.js";
import { Kit3 } from "./arms.js";
import { frame, inTown, buildTown, townMaterial } from "./town.js";
import { planOut, buildOut, IN, OUT } from "./outpost.js";
const V = THREE.Vector3, PI = Math.PI, BASE = "assets/planet/", clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// ———————————————— 数据 ————————————————
/** 天体：d 方向 [方位角°, 仰角°]，r 视半径°，c 三个颜色，ring [内, 外, 倾斜, 转角]，lit 受光方向（省略 = 跟着太阳） */
export const PLANETS = {
  sea: {
    name: "澄海", sub: "带环巨星下的浅海", sun: [52, 13], floor: "water", rock: "strata", style: "stack", shoal: 26, n: 58, H: [26, 92], R: [16, 34], arch: 0.3, seed: 11,
    sky: { z0: [0.92, 0.42, 0.25], z1: [0.30, 0.32, 0.46], z2: [0.060, 0.125, 0.25], k: 0.42, glow: [1.15, 0.46, 0.16], cloud: [1.5, 0.80, 0.52], shade: [0.30, 0.28, 0.40], cov: 0.46, cs: 0.55, neb: [0, 0, 0], neb2: [0, 0, 0], stars: 0.25, disc: [26, 16, 8], dr: 1.5 },
    big: { d: [118, 25], r: 17, c: [[0.95, 0.76, 0.52], [0.62, 0.42, 0.30], [1.0, 0.90, 0.74]], ring: [1.32, 2.25, 0.30, 0.42], rc: [0.95, 0.80, 0.62], k: 0.62 }, moon: { d: [78, 34], r: 1.5, c: [0.75, 0.72, 0.7] },
    ridge: [[0.012, 0.030, 3, 0.2, 0.30], [0.004, 0.050, 6, 0.4, 0.55]], rid: [0.16, 0.13, 0.17],
    rockC: [[0.40, 0.29, 0.22], [0.20, 0.17, 0.17], [0.16, 0.22, 0.15]], topK: 0.5, wet: 1, water: [[0.006, 0.050, 0.058], [0.016, 0.110, 0.108]], bounce: [0.05, 0.09, 0.09],
  },
  dunes: {
    name: "赤漠", sub: "两颗太阳，和一堵沙墙", sun: [28, 31], floor: "sand", ground: "sand", rock: "strata", style: "mesa", n: 46, H: [22, 74], R: [20, 44], arch: 0.42, seed: 23,
    sky: { z0: [0.90, 0.45, 0.245], z1: [0.56, 0.325, 0.25], z2: [0.15, 0.145, 0.235], k: 0.55, glow: [0.9, 0.55, 0.30], cloud: [1.05, 0.62, 0.42], shade: [0.55, 0.32, 0.25], cov: 0.36, cs: 0.32, neb: [0, 0, 0], neb2: [0, 0, 0], stars: 0, disc: [30, 24, 16], dr: 1.25 },
    sun2: { d: [47, 21], r: 0.62, c: [30, 10, 4] }, big: { d: [-62, 30], r: 7.5, c: [[0.62, 0.38, 0.30], [0.36, 0.20, 0.18], [0.78, 0.55, 0.42]], k: 0.5 }, moon: { d: [-104, 46], r: 1.1, c: [0.7, 0.6, 0.5] },
    ridge: [[0.034, 0.060, 2.2, 0.9, 0.42], [0.014, 0.075, 4.5, 0.95, 0.65]], rid: [0.30, 0.13, 0.08], wall: 1,
    rockC: [[0.52, 0.235, 0.125], [0.30, 0.125, 0.075], [0.60, 0.33, 0.19]], topK: 0.85, groundC: [[0.50, 0.235, 0.125], [0.62, 0.34, 0.19]], hill: [34, 0.0034], bounce: [0.20, 0.09, 0.05], dust: [0.95, 0.52, 0.32],
  },
  lava: {
    name: "熔原", sub: "玄武岩柱与岩浆河", sun: [40, 17], floor: "lava", ground: "crack", rock: "basalt", style: "column", n: 60, H: [18, 84], R: [14, 34], arch: 0, seed: 37,
    sky: { z0: [0.95, 0.27, 0.085], z1: [0.23, 0.10, 0.085], z2: [0.050, 0.040, 0.050], k: 0.36, glow: [0.7, 0.20, 0.06], cloud: [0.42, 0.13, 0.065], shade: [0.055, 0.042, 0.046], cov: 0.74, cs: 0.75, neb: [0, 0, 0], neb2: [0, 0, 0], stars: 0.1, disc: [16, 5, 1.6], dr: 1.7 },
    big: { d: [-70, 27], r: 10, c: [[0.30, 0.13, 0.10], [0.10, 0.05, 0.05], [0.42, 0.20, 0.13]], k: 0.35 },
    ridge: [[0.030, 0.085, 2.6, 0.0, 0.10], [0.010, 0.060, 6, 0.0, 0.26]], rid: [0.030, 0.020, 0.022], volcano: 1,
    rockC: [[0.105, 0.098, 0.105], [0.050, 0.046, 0.052], [0.17, 0.145, 0.14]], topK: 0.45, groundC: [[0.060, 0.052, 0.054], [0.115, 0.095, 0.092]], hill: [60, 0.0040], hot: [5.2, 1.15, 0.16], bounce: [0.34, 0.085, 0.02], dust: [0.30, 0.25, 0.25],
  },
  crystal: {
    name: "晶雾", sub: "会发光的水晶林", sun: [64, 24], floor: "water", rock: "block", style: "crystal", shoal: 18, n: 78, H: [20, 88], R: [10, 24], arch: 0, seed: 41,
    sky: { z0: [0.135, 0.36, 0.37], z1: [0.070, 0.215, 0.255], z2: [0.022, 0.070, 0.120], k: 0.62, glow: [0.35, 0.55, 0.50], cloud: [0.20, 0.42, 0.44], shade: [0.045, 0.13, 0.16], cov: 0.50, cs: 0.5, neb: [0.10, 0.42, 0.40], neb2: [0.22, 0.10, 0.36], stars: 0.35, disc: [5, 8, 8], dr: 1.0 },
    big: { d: [-150, 32], r: 9, c: [[0.38, 0.62, 0.66], [0.18, 0.34, 0.44], [0.62, 0.86, 0.86]], k: 0.42 }, moon: { d: [150, 40], r: 2.2, c: [0.6, 0.8, 0.85] },
    ridge: [[0.030, 0.090, 5, 0.0, 0.70], [0.010, 0.060, 11, 0.0, 0.82]], rid: [0.05, 0.13, 0.15],
    rockC: [[0.13, 0.20, 0.21], [0.07, 0.115, 0.13], [0.20, 0.34, 0.33]], topK: 0.4, cry: [0.16, 0.62, 0.66], cry2: [0.42, 0.22, 0.72], water: [[0.004, 0.045, 0.055], [0.020, 0.150, 0.150]], bounce: [0.03, 0.13, 0.13], wet: 0.5,
  },
  ice: {
    name: "寒渊", sub: "暴风雪里的冰海", sun: [70, 11], floor: "water", rock: "block", style: "blade", n: 52, H: [16, 78], R: [14, 34], arch: 0.16, seed: 53, floe: 1,
    sky: { z0: [0.30, 0.37, 0.44], z1: [0.155, 0.200, 0.255], z2: [0.045, 0.064, 0.095], k: 0.6, glow: [0.35, 0.42, 0.46], cloud: [0.34, 0.43, 0.53], shade: [0.060, 0.090, 0.135], cov: 0.72, cs: 0.7, neb: [0.02, 0.24, 0.17], neb2: [0.05, 0.08, 0.22], stars: 0.2, disc: [4, 5, 6], dr: 1.2 },
    big: { d: [-28, 21], r: 11, c: [[0.52, 0.64, 0.76], [0.30, 0.40, 0.55], [0.72, 0.82, 0.90]], ring: [1.5, 1.72, 0.12, -0.3], rc: [0.6, 0.75, 0.9], k: 0.34 },
    ridge: [[0.028, 0.080, 4, 0.0, 0.60], [0.008, 0.050, 9, 0.0, 0.78]], rid: [0.13, 0.19, 0.26],
    rockC: [[0.36, 0.53, 0.66], [0.13, 0.27, 0.42], [0.86, 0.92, 0.98]], topK: 1, icy: 1, water: [[0.004, 0.018, 0.030], [0.010, 0.048, 0.066]], bounce: [0.06, 0.10, 0.14], wet: 0.4,
  },
  wreck: {
    name: "铁坟", sub: "坠毁战舰的坟场", sun: [35, 26], floor: "grit", ground: "grit", rock: "basalt", style: "hull", n: 40, H: [14, 60], R: [22, 58], arch: 0, seed: 67,
    sky: { z0: [0.092, 0.080, 0.150], z1: [0.034, 0.030, 0.066], z2: [0.007, 0.008, 0.019], k: 0.5, glow: [0.16, 0.13, 0.22], cloud: [0.14, 0.11, 0.19], shade: [0.030, 0.026, 0.050], cov: 0.22, cs: 0.4, neb: [0.24, 0.075, 0.32], neb2: [0.03, 0.13, 0.30], stars: 1.2, disc: [9, 9, 13], dr: 0.9 },
    big: { d: [-168, 36], r: 13, c: [[0.36, 0.30, 0.44], [0.17, 0.14, 0.25], [0.52, 0.44, 0.60]], ring: [1.28, 1.95, 0.55, 0.9], rc: [0.62, 0.52, 0.72], gap: 1, k: 0.9 }, moon: { d: [30, 40], r: 1.9, c: [0.8, 0.82, 0.95] },
    ridge: [[0.016, 0.060, 3, 0.1, 0.08], [0.006, 0.045, 7, 0.2, 0.22]], rid: [0.026, 0.022, 0.036],
    rockC: [[0.125, 0.118, 0.135], [0.065, 0.062, 0.075], [0.16, 0.15, 0.165]], topK: 0.5, groundC: [[0.075, 0.070, 0.082], [0.135, 0.125, 0.140]], hill: [40, 0.0036], bounce: [0.035, 0.03, 0.05], dust: [0.36, 0.33, 0.40],
  },
  rift: {
    name: "归墟", sub: "碎裂的星球，黑色的太阳", sun: [-168, 23], floor: "rift", ground: "crack", rock: "block", style: "shard", n: 48, H: [16, 82], R: [15, 38], arch: 0.1, seed: 79, afloat: 1,
    sky: { z0: [0.190, 0.052, 0.042], z1: [0.050, 0.020, 0.028], z2: [0.007, 0.005, 0.011], k: 0.4, glow: [0.40, 0.30, 0.30], cloud: [0.26, 0.085, 0.075], shade: [0.028, 0.018, 0.026], cov: 0.36, cs: 0.5, neb: [0.26, 0.045, 0.035], neb2: [0.05, 0.04, 0.16], stars: 1.05, disc: [0, 0, 0], dr: 5.4, ecl: 1 },
    big: { d: [118, 27], r: 9, c: [[0.34, 0.12, 0.10], [0.11, 0.05, 0.06], [0.46, 0.22, 0.17]], k: 0.6 }, moon: { d: [40, 50], r: 1.2, c: [0.6, 0.4, 0.4] },
    ridge: [[0.012, 0.085, 3.4, 0.0, 0.22], [0.004, 0.055, 8, 0.0, 0.45]], rid: [0.034, 0.018, 0.022],
    rockC: [[0.150, 0.128, 0.132], [0.070, 0.056, 0.062], [0.185, 0.160, 0.165]], topK: 0.45, groundC: [[0.070, 0.056, 0.059], [0.125, 0.102, 0.105]], hill: [70, 0.0044], hot: [3.6, 0.42, 0.12], hotK: 0.7, bounce: [0.17, 0.035, 0.025], dust: [0.40, 0.30, 0.30],
  },
};
/** 机库门外：长明号停在轨道上，只有星空和一颗带环的行星 */
const SPACE = { sun: [52, 13], sky: { z0: [0.030, 0.050, 0.072], z1: [0.016, 0.026, 0.042], z2: [0.008, 0.012, 0.022], k: 0.5, glow: [0.1, 0.09, 0.08], cloud: [0, 0, 0], shade: [0, 0, 0], cov: 0, cs: 0.5, neb: [0.06, 0.26, 0.34], neb2: [0.26, 0.10, 0.34], stars: 1.3, disc: [10, 9, 8], dr: 0.7 }, big: { d: [-10, 14], r: 9, c: [[0.55, 0.72, 0.86], [0.28, 0.42, 0.58], [0.86, 0.93, 0.98]], ring: [1.32, 2.1, 0.22, 0.35], rc: [0.7, 0.8, 0.9], k: 1 }, ridge: [[-1, 0, 1, 0, 0], [-1, 0, 1, 0, 0]], rid: [0, 0, 0] };

const dir = ([a, e]) => { a *= PI / 180; e *= PI / 180; return new V(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)); }; // 方位角 0 = +Z，90 = +X

// ———————————————— 天空 ————————————————
const NOISE = `
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }`;
/** 全景底图：渐变、云、星云。rgb = 颜色（编码后），a = 透光（云越厚，后面的天体越看不见） */
const PANO_FS = `varying vec2 vUv; uniform vec3 z0, z1, z2, glow, cloud, shade, neb, neb2, uS, rid; uniform vec4 P; uniform float wall, volc; ${NOISE}
void main(){ float v = mix(-0.06, 1.0, vUv.y) * 1.5707963, a = (vUv.x - 0.5) * 6.2831853, ce = cos(v); vec3 d = vec3(ce * cos(a), sin(v), ce * sin(a)); float y = max(d.y, 0.0);
  float t = pow(y, P.x); vec3 c = mix(z0, z1, smoothstep(0.0, 0.62, t)); c = mix(c, z2, smoothstep(0.45, 1.0, t)); float s = max(dot(d, uS), 0.0), hz = exp(-y * 7.0);
  c += glow * (pow(s, 5.0) * 0.35 + pow(s, 26.0) * 0.8 + pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uS.x, 0.0, uS.z))), 0.0), 3.0) * hz * 0.45);
  if (neb.r + neb.g + neb2.b > 0.01) { vec3 q = d * 2.3 + 3.0; float w = fb(q + fb(q * 1.6) * 1.4), r = 1.0 - abs(fb(q * 1.9 + w * 1.2) * 2.0 - 1.0); float band = exp(-pow(abs(dot(d, normalize(vec3(0.45, 0.62, -0.64))) * 1.7), 2.0)); c += (neb * pow(w, 2.4) * 2.6 + neb2 * pow(r, 5.0) * 0.9) * (0.18 + band) * (1.0 - hz * 0.7); c *= 1.0 - 0.45 * smoothstep(0.55, 0.75, fb(q * 3.1 + 5.0)) * band; }
  float al = 0.0; if (P.y > 0.01) { vec2 q = d.xz / (y + 0.13) * P.z; vec3 k = vec3(q.x, 0.0, q.y); float w = fb(k * 0.6 + 7.0), n = fb(k * vec3(1.0, 1.0, 1.7) + w * 1.3), n2 = fb((k + vec3(uS.x, 0.0, uS.z) * 0.22) * vec3(1.0, 1.0, 1.7) + w * 1.3), th = 0.72 - P.y * 0.42; al = smoothstep(th, th + 0.24, n) * smoothstep(0.0, 0.10, y);
    float li = clamp(0.5 + (n - n2) * 3.4, 0.0, 1.0); vec3 cc = mix(shade, cloud, li * (0.45 + 0.55 * smoothstep(0.0, 0.35, 1.0 - al)) + 0.12) ; cc += glow * pow(s, 10.0) * (1.0 - al) * 1.6; cc = mix(cc, c, hz * 0.75); c = mix(c, cc, al * 0.92); }
  if (wall > 0.5) { float b = n3(vec3(d.x, 0.0, d.z) * 2.2 + 3.0), top = 0.075 + 0.085 * fb(vec3(d.x, 0.0, d.z) * 5.0 + 9.0) * smoothstep(0.35, 0.62, b); float m = smoothstep(top, top - 0.035, d.y) * smoothstep(0.42, 0.60, b); vec3 wc = mix(vec3(0.62, 0.29, 0.15), vec3(1.0, 0.54, 0.30), fb(vec3(d.x * 9.0, d.y * 26.0, d.z * 9.0)) * 1.2 - 0.1); c = mix(c, wc, m * 0.85); al = max(al, m); }
  if (volc > 0.5) { vec3 m = normalize(vec3(0.35, 0.0, -0.94)); float x = dot(d, normalize(vec3(m.z, 0.0, -m.x))), f = step(0.0, dot(d, m)); float pl = exp(-pow(abs((x - y * 0.35 - (n3(vec3(y * 9.0, 0.0, 1.0)) - 0.5) * 0.08) / (0.030 + y * 0.42)), 2.0)) * smoothstep(0.085, 0.12, d.y) * f; float n = fb(vec3(x * 14.0, d.y * 9.0, 3.0)); c = mix(c, mix(vec3(0.045, 0.034, 0.036), vec3(0.95, 0.24, 0.06), pow(abs(n), 2.0) * exp(-(y - 0.1) * 7.0) * 1.5), pl * 0.9); al = max(al, pl); }
  c = pow(c / (1.0 + c), vec3(1.0 / 2.2)); c += (h3(vec3(gl_FragCoord.xy, 1.7)) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0 - al); }`;

export function skyUniforms() {
  const v3 = () => ({ value: new V() }), v4 = () => ({ value: new THREE.Vector4() });
  return { uDisc: { value: 1 }, uDiscC: v3(), uDiscR: { value: 0.03 }, uEcl: { value: 0 }, uStars: { value: 0 }, uS2: v4(), uS2C: v3(), uB: v4(), uBC: { value: [new V(), new V(), new V()] }, uBK: { value: 0 }, uBL: v3(), uRg: v4(), uRgA: v3(), uRgC: v3(), uMo: v4(), uMoC: v3(), uRd: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uRdF: { value: new THREE.Vector2() }, uRdC: v3() };
}
/** 画面上的天空：底图 + 星星、太阳、带环行星、月亮、远山（这些要锐利，所以逐像素算） */
export const SKY_FS = `varying vec3 vD; uniform vec3 uSun, uDiscC, uS2C, uBC[3], uBL, uRgA, uRgC, uMoC, uRdC; uniform vec4 uS2, uB, uRg, uMo, uRd[2]; uniform vec2 uRdF; uniform float uDisc, uTime, uDiscR, uEcl, uStars, uBK; ${SKY_GLSL}${NOISE}
  float stars(vec3 d){ float s = 0.0; for (int i = 0; i < 2; i++) { vec3 q = d * (i == 0 ? 95.0 : 210.0), c = floor(q); float h = h3(c + 0.5); if (h > (i == 0 ? 0.985 : 0.972)) { vec3 o = c + 0.25 + 0.5 * vec3(h3(c + 3.1), h3(c + 7.7), h3(c + 1.9)); float r = length(q - o), b = fract(h * 977.0); s += smoothstep(0.42, 0.0, r) * (0.25 + b * b * 2.2) * (i == 0 ? 1.0 : 0.5); } } return s; }
  void main(){ vec3 d = normalize(vD); vec2 u = skyUV(d); vec4 t4 = texture2D(tSky, u, abs(u.x - 0.5) > 0.495 ? -8.0 : 0.0); vec3 c = dec(t4.rgb) * uSkyV.z, bg = c; float tr = t4.a * smoothstep(-0.005, 0.03, d.y); float up = 1.0;
    if (uStars > 0.01 && d.y > 0.0) c += stars(d) * uStars * tr * vec3(0.85, 0.93, 1.05) * smoothstep(0.0, 0.25, d.y);
    vec3 S = uSun; float a = acos(clamp(dot(d, S), -1.0, 1.0));
    if (uBK > 0.0) { /* 行星和星环 */ float R = uB.w, cd = dot(d, uB.xyz); if (cd > 0.2) { vec3 C = uB.xyz / sin(R); float b = dot(d, C), h = b * b - dot(C, C) + 1.0, tp = 1e9; vec3 bc = vec3(0.0); float cov = 0.0;
        if (h > 0.0) { tp = b - sqrt(h); vec3 n = d * tp - C; float la = dot(n, uRgA), w = fb(vec3(la * 3.0, 0.0, 0.0) + n * 1.1) ; float bd = 0.5 + 0.5 * sin(la * 17.0 + w * 7.0), b2 = n3(vec3(la * 38.0, w * 3.0, 2.0)); bc = mix(uBC[1], uBC[0], bd * 0.75 + b2 * 0.25); bc = mix(bc, uBC[2], smoothstep(0.62, 0.9, n3(vec3(la * 9.0 + w * 2.0, 4.0, 1.0)))); float nl = dot(n, uBL); bc *= smoothstep(-0.12, 0.75, nl) * 1.05 + 0.012; float fr = 1.0 - max(dot(n, -d), 0.0); bc += uBC[2] * pow(fr, 3.5) * smoothstep(-0.2, 0.5, nl) * 0.55;
          if (uRg.y > 0.0) { float q = dot(n, uRgA) / max(dot(uBL, uRgA), 0.05); vec3 sp = n - uBL * q; float r = length(sp); if (q < 0.0 && r > uRg.x && r < uRg.y) bc *= 0.45; } cov = smoothstep(0.0, 0.025, h); }
        if (uRg.y > 0.0) { float dn = dot(d, uRgA), t = dot(C, uRgA) / (abs(dn) < 1e-4 ? 1e-4 : dn); if (t > 0.0 && (t < tp || h <= 0.0)) { vec3 q = d * t - C; float r = length(q); if (r > uRg.x && r < uRg.y) { float x = (r - uRg.x) / (uRg.y - uRg.x), g = 0.35 + 0.65 * n3(vec3(x * 34.0, 1.0, 1.0)); g *= smoothstep(0.0, 0.06, x) * smoothstep(1.0, 0.93, x) * (1.0 - 0.85 * smoothstep(0.03, 0.0, abs(x - 0.62))); if (uRg.z > 0.5) g *= smoothstep(0.36, 0.60, fb(q * 1.5 + 4.0)) * 1.2; float sh = dot(q, uBL); g *= sh < 0.0 && length(q - uBL * sh) < 1.0 ? 0.10 : 1.0; bc = mix(bc, uRgC, g * 0.85); cov = max(cov, g * 0.85); } } }
        c = mix(c, c * (1.0 - uEcl) * 0.55 + bc * uBK, cov * tr * smoothstep(0.0, 0.10, d.y)); up -= cov; } }
    if (uMo.w > 0.0) { float R = uMo.w; vec3 o = (d / max(dot(d, uMo.xyz), 0.1) - uMo.xyz) / R; float r2 = dot(o, o); if (r2 < 1.0 && dot(d, uMo.xyz) > 0.5) { vec3 n = normalize(o - uMo.xyz * sqrt(1.0 - r2)); float k = smoothstep(-0.05, 0.6, dot(n, S)) * (0.6 + 0.6 * fb(n * 5.0)); c += uMoC * k * 0.55 * tr * smoothstep(1.0, 0.94, r2) * up; } }
    up = max(up, 0.0);
    if (uEcl > 0.5) { /* 黑太阳：一个洞，外面一圈日冕 */ float q = a / uDiscR; vec3 e = normalize(d - S * dot(d, S)), X = normalize(cross(S, vec3(0.0, 1.0, 0.0))), Y = cross(X, S); float an = atan(dot(e, Y), dot(e, X)); float st = fb(vec3(cos(an) * 2.4, sin(an) * 2.4, uTime * 0.02)), cor = pow(max(1.0 - (q - 1.0) / (1.0 + st * 2.2), 0.0), 2.6); if (q < 1.0) c = vec3(0.0); c += (vec3(1.0, 0.86, 0.80) * (exp(-abs(q - 1.0) * 26.0) * 5.0 + step(1.0, q) * cor * 1.0) + vec3(0.8, 0.16, 0.08) * exp(-max(q - 1.0, 0.0) * 1.3) * 0.22 * step(1.0, q)) * uDisc; }
    else { c += uDiscC * (smoothstep(uDiscR, uDiscR * 0.86, a) + exp(-a * 26.0) * 0.09 + exp(-a * 7.0) * 0.017) * uDisc * up; if (uS2.w > 0.0) { float b = acos(clamp(dot(d, uS2.xyz), -1.0, 1.0)); c += uS2C * (smoothstep(uS2.w, uS2.w * 0.84, b) + exp(-b * 40.0) * 0.08 + exp(-b * 10.0) * 0.012) * uDisc; } }
    vec2 hz = normalize(d.xz); for (int i = 0; i < 2; i++) { vec4 r = uRd[i]; vec3 q = vec3(hz * r.z, float(i) * 5.0); float n = fb(q); n = mix(n, smoothstep(0.42, 0.50, n) * 0.55 + 0.12 + n * 0.12, r.w); float h = r.x + r.y * n * 1.5, m = smoothstep(0.0, 0.0022, h - d.y); c = mix(c, mix(uRdC, skyLod(vec3(d.x, 0.03, d.z), 5.0), i == 0 ? uRdF.x : uRdF.y), m); }
    c = mix(c, skyLod(vec3(d.x, 0.01, d.z), 4.0) * vec3(0.72, 0.74, 0.78), smoothstep(0.0, -0.05, d.y));
    gl_FragColor = vec4(c, 1.0); }`;

export function createSky(W) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...W, ...skyUniforms() }, vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }", fragmentShader: SKY_FS });
  const s = new THREE.Mesh(new THREE.BoxGeometry(100, 100, 100), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

// ———————————————— 随机与噪声 ————————————————
const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const hs = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483629 | 0); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const L = (a, b, t) => a + (b - a) * t; return L(L(L(hs(i, j, k), hs(i + 1, j, k), u), L(hs(i, j + 1, k), hs(i + 1, j + 1, k), u), v), L(L(hs(i, j, k + 1), hs(i + 1, j, k + 1), u), L(hs(i, j + 1, k + 1), hs(i + 1, j + 1, k + 1), u), v), w); };
const fbm = (x, y, z) => vn(x, y, z) * 0.55 + vn(x * 2.1 + 5, y * 2.1, z * 2.1) * 0.3 + vn(x * 4.3, y * 4.3 + 9, z * 4.3) * 0.15;

// ———————————————— 网格收集 ————————————————
/** aux：x 种类（0 岩 1 金属 2 水晶 3 发光），y 每块的随机色偏，z 遮蔽，w 发光或面板坐标 */
class Bag {
  constructor() { this.P = []; this.N = []; this.A = []; this.U = []; this.I = []; }
  get n() { return this.P.length / 3; }
  v(x, y, z, a, u = 0, w = 0) { this.P.push(x, y, z); this.N.push(0, 0, 0); this.A.push(...a); this.U.push(u, w); return this.n - 1; }
  /** 一个面（顶点不共用 → 硬边） */
  face(p, a, uv) { const s = this.n; p.forEach((q, i) => this.v(q[0], q[1], q[2], a, uv ? uv[i][0] : 0, uv ? uv[i][1] : 0)); for (let i = 1; i < p.length - 1; i++) this.I.push(s, s + i, s + i + 1); }
  build() {
    const g = new THREE.BufferGeometry(), P = new Float32Array(this.P), N = new Float32Array(this.N), I = this.I; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("aux", new THREE.BufferAttribute(new Float32Array(this.A), 4)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(this.U), 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); return g;
  }
}
/** 碰撞盒局部坐标 → 世界（和 game.js 的 createWorld 同一套转法） */
const at = (b, lx, lz) => { const c = Math.cos(b.rot), s = Math.sin(b.rot); return [b.x + lx * c + lz * s, b.z - lx * s + lz * c]; };

/** 圆角岩体：超椭圆截面一圈一圈叠上去，表面往里啃，不会长到碰撞盒外面去 */
function boulder(B, b, o) {
  const { n = 24, m = 11, p = 4.5, rough = 0.16, notch = 0, taper = 0.06, strat = 0, fq = 0.055, tone = 0.5, skirt = 0, wob = 0.34, step = 0.12 } = o, y0 = b.lo ?? -3, y1 = b.h, H = y1 - y0, base = B.n, rad = Math.min(b.hx, b.hz);
  for (let j = 0; j <= m; j++) {
    const v = j / m, y = y0 + H * v; let pf = 1 - taper * v * v - 0.10 * Math.pow(v, 14) + skirt * Math.exp(-Math.pow(Math.max(y, 0) / 4.6, 1.4)); const ox = (vn(b.x * 0.3, y * 0.045, 7) - 0.5) * wob * b.hx, oz = (vn(9, y * 0.045, b.z * 0.3) - 0.5) * wob * b.hz, ped = 1 - step * (vn(b.x + 3, y * 0.11, b.z) > 0.55 ? 1 : 0) * v; if (strat) pf -= strat * (0.5 + 0.5 * Math.sin(y * 0.55 + vn(b.x, y * 0.13, b.z) * 6)) * 0.09; if (notch && b.lo === undefined) pf -= notch * Math.exp(-Math.pow((y - 3.2) / 3.4, 2)); if (b.lo !== undefined) pf -= 0.16 * Math.pow(1 - v, 5);
    for (let i = 0; i < n; i++) { const t = (i / n) * 2 * PI, c = Math.cos(t), s = Math.sin(t), r = 1 / Math.pow(Math.abs(c) ** p + Math.abs(s) ** p, 1 / p); let lx = c * r * b.hx, lz = s * r * b.hz; const [wx, wz] = at(b, lx, lz), q = fbm(wx * fq, y * fq * (strat ? 2.2 : 1), wz * fq), cr = Math.max(0, 0.36 - vn(wx * 0.11 + 40, y * 0.02, wz * 0.11)) * 0.7, big = vn(wx * 0.045 + 80, y * 0.03, wz * 0.045), k = clamp((pf + 0.05 - (1 - q) * rough - cr - Math.max(0, 0.62 - big) * 0.5) * ped, 0.42, 1.3); lx = lx * k + ox; lz = lz * k + oz; const [x, z] = at(b, lx, lz); B.v(x, y + (j === m ? -Math.max(0, 0.5 - q) * 1.6 : 0), z, [0, tone, clamp(1 - cr * 1.6 - (1 - q) * 0.35, 0.3, 1), 0]); }
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = base + j * n + i, d = base + j * n + ((i + 1) % n), e = a + n, f = d + n; B.I.push(a, e, d, d, e, f); }
  const cap = (j, y, flip) => { const [x, z] = at(b, 0, 0), k = B.n; const mid = B.n; B.v(x, y, z, [0, tone, 1, 0]); const r0 = B.n; for (let i = 0; i < n; i++) { const q = (base + j * n + i) * 3, px = B.P[q], py = B.P[q + 1], pz = B.P[q + 2]; B.v(px, py, pz, [0, tone, 1, 0]); } const r1 = B.n; for (let i = 0; i < n; i++) { const q = (base + j * n + i) * 3; const px = x + (B.P[q] - x) * 0.55, pz = z + (B.P[q + 2] - z) * 0.55; B.v(px, y + (vn(px * 0.12, 3, pz * 0.12) - 0.5) * Math.min(1.6, rad * 0.12) * (flip ? -1 : 1), pz, [0, tone, 1, 0]); } for (let i = 0; i < n; i++) { const i2 = (i + 1) % n; if (flip) B.I.push(r0 + i, r0 + i2, r1 + i, r1 + i, r0 + i2, r1 + i2, r1 + i, r1 + i2, mid); else B.I.push(r0 + i, r1 + i, r0 + i2, r0 + i2, r1 + i, r1 + i2, r1 + i, mid, r1 + i2); } return k; };
  cap(m, y1 + 0.2, false); if (b.lo !== undefined) cap(0, y0 - 1.2, true);
}
/** 天然石拱的横梁：沿长轴一圈一圈放样，底面是一道弧，两端埋进柱子里 */
function archSpan(B, b, o) {
  const n = 14, m = 16, base = B.n, T = b.h - b.lo; for (let j = 0; j <= m; j++) { const t = (j / m) * 2 - 1, e = Math.abs(t), top = b.h - 1.5 * (1 - e * e) - (vn(b.x + t * 4, 2, 5) - 0.5) * 5, bot = b.lo + 1 - Math.pow(e, 2.6) * T * 2.1 + (1 - e) * 1.5, w = b.hz * (0.72 + 0.5 * e * e);
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, c = Math.cos(a), s = Math.sin(a), q = 1 / Math.pow(Math.abs(c) ** 3 + Math.abs(s) ** 3, 1 / 3), [wx, wz] = at(b, t * b.hx, c * w), y0 = (top + bot) / 2 + (s * q * (top - bot)) / 2, f = 0.86 + 0.3 * fbm(wx * 0.07, y0 * 0.09, wz * 0.07); const [x, z] = at(b, t * b.hx * 0.98, c * q * w * f); B.v(x, (top + bot) / 2 + (s * q * (top - bot) * f) / 2, z, [0, o.tone, s < -0.3 ? 0.6 : 1, 0]); } }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = base + j * n + i, d = base + j * n + ((i + 1) % n), e = a + n, f = d + n; B.I.push(a, d, e, d, f, e); }
}
/** 玄武岩柱山：六角柱从山脚往山顶越来越高、越往上越朝中心收，轮廓是一座参差的山，不是方盒子 */
function columns(B, b, R) {
  const m = Math.min(b.hx, b.hz), r = clamp(m * 0.2, 2.0, 4.2), w = r * Math.sqrt(3), h = r * 1.5, cells = new Map(), key = (i, j) => i * 1000 + j, ni = Math.ceil(b.hx / w) + 1, nj = Math.ceil(b.hz / h) + 1, lean = 0.34, px = (R() - 0.5) * 0.7, pz = (R() - 0.5) * 0.7, wx = (R() - 0.5) * 0.4, wz = (R() - 0.5) * 0.4, pw = 0.9 + R() * 0.5;
  for (let j = -nj; j <= nj; j++) for (let i = -ni; i <= ni; i++) { const lx = (i + (j & 1) * 0.5) * w, lz = j * h, u = lx / b.hx, v = lz / b.hz, e = Math.pow(Math.abs(u) ** 2.3 + Math.abs(v) ** 2.3, 1 / 2.3); if (e > 0.95) continue; const d = Math.min(1, Math.hypot(u - px, v - pz) / 1.35), n = vn(lx * 0.09 + b.x, 3, lz * 0.09 + b.z); let y = b.h * (0.14 + 0.86 * Math.pow(1 - d, pw)) * (0.80 + 0.32 * n); y -= R() * r * 1.1; if (R() < 0.07) y *= 0.55; cells.set(key(i, j), { i, j, lx, lz, y: Math.min(b.h, Math.max(2, y)), t: R() }); }
  const P = (c, a, y) => { const q = Math.max(0, y) / b.h, k = 1 - lean * q, ox = wx * q * m, oz = wz * q * m; const [x, z] = at(b, (c.lx + Math.cos(a) * r) * k + ox, (c.lz + Math.sin(a) * r) * k + oz); return [x, y, z]; };
  for (const c of cells.values()) { const an = Array.from({ length: 6 }, (_, k) => PI / 6 + (k * PI) / 3), A = [0, c.t, 1, 0], o = c.j & 1, tp = R() * 6.28, up = an.map((a) => P(c, a, c.y + Math.cos(a - tp) * r * 0.22)); // 六个邻居，顺序和边一致
    const nb = [[o, 1], [o - 1, 1], [-1, 0], [o - 1, -1], [o, -1], [1, 0]]; B.face([...up].reverse(), A);
    for (let k = 0; k < 6; k++) { const d = cells.get(key(c.i + nb[k][0], c.j + nb[k][1])), lo = d ? d.y - r * 0.24 : -3; if (lo > c.y - 0.05) continue; const ao = d ? 0.62 : 1, k2 = (k + 1) % 6, L0 = [0, c.t, ao * 0.7, 0]; const s = B.n; B.v(...P(c, an[k], lo), L0); B.v(...up[k], A); B.v(...up[k2], A); B.v(...P(c, an[k2], lo), L0); B.I.push(s, s + 1, s + 2, s, s + 2, s + 3); } }
}
/** 一根晶体：六棱柱加尖，底在 (x,0,z)，朝 (tx,tz) 倾斜 */
function prism(B, x, z, len, r, tx, tz, tone, kind = 2, y0 = -2) {
  const ax = new V(tx, 1, tz).normalize(), u = new V(1, 0, 0).cross(ax).normalize(), w = ax.clone().cross(u), n = 6, ring = (l, k) => { const o = []; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI + tone * 5, rr = r * k * (0.82 + 0.3 * hs(i, Math.round(x * 7), Math.round(z * 7))); o.push([x + ax.x * l + (u.x * Math.cos(a) + w.x * Math.sin(a)) * rr, y0 + ax.y * l + (u.y * Math.cos(a) + w.y * Math.sin(a)) * rr, z + ax.z * l + (u.z * Math.cos(a) + w.z * Math.sin(a)) * rr]); } return o; };
  const a = ring(0, 0.8), b = ring(len * 0.78, 1), tip = [x + ax.x * len + r * 0.2, y0 + ax.y * len, z + ax.z * len], e = [kind, tone, 1, 0]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.face([a[j], a[i], b[i], b[j]], e, [[1, 0], [0, 0], [0, 0.78], [1, 0.78]]); B.face([b[j], b[i], tip], e, [[1, 0.78], [0, 0.78], [0.5, 1]]); }
}
/** 碰撞盒跟着外形走：越往上越窄的叠两层，战舰分船头和船身，免得撞上看不见的墙 */
function colsOf(b, style) {
  const box = (k, h, lo = b.lo, ox = 0, oz = 0, kz = k) => { const [x, z] = at(b, ox * b.hx, oz * b.hz); return [x, z, b.hx * k, b.hz * kz, b.rot, h + 0.7, ...(lo !== undefined ? [lo] : [])]; }; if (b.lo !== undefined) return [box(0.95, b.h)];
  if (b.hull === 1) { const X = b.hx >= b.hz; return X ? [box(0.56, b.h * 0.9, undefined, 0.38, 0, 0.86), box(0.36, b.h * 0.66, undefined, -0.54, 0, 0.5)] : [box(0.86, b.h * 0.9, undefined, 0, 0.38, 0.56), box(0.5, b.h * 0.66, undefined, 0, -0.54, 0.36)]; }
  if (!b.shoal && (b.hull || style === "blade" || style === "shard" || style === "crystal" || style === "column")) return [box(0.88, b.h * 0.42), box(style === "column" ? 0.6 : 0.5, b.h * 0.9)];
  return [box(b.shoal ? 0.86 : 0.95, b.h)];
}
/** 有棱角的冰崖 / 地壳碎块：硬边多面体。越往上越窄、朝一边歪，顶面是一道斜坡（不能像楼房） */
function slab(B, b, R, { n = 9, m = 3, p = 3, lean = 0.1, kind = 0, tone = 0.5, cut = 0.14, tip = 0.45, slope = 0.5 } = {}) {
  const fl = b.lo !== undefined, y0 = b.lo ?? -3, H = b.h - y0, L = [], la = R() * 6.28, sx = Math.cos(la) * lean * H, sz = Math.sin(la) * lean * H, ph = R() * 6.28, J = Array.from({ length: n }, () => 1 - R() * cut), ta = R() * 6.28, rad = Math.min(b.hx, b.hz);
  for (let j = 0; j <= m; j++) { const v = j / m, nar = 1 - tip * Math.pow(v, 1.3) + (fl ? 0 : 0.10 * Math.max(0, 0.25 - v) * 4), r = []; for (let i = 0; i < n; i++) { const t = ph + ((i + (hs(i, j, Math.round(b.x)) - 0.5) * 0.5) / n) * 2 * PI, c = Math.cos(t), s = Math.sin(t), q = 1 / Math.pow(Math.abs(c) ** p + Math.abs(s) ** p, 1 / p), k = J[i] * (nar - R() * 0.09) * (fl && j === 0 ? 0.45 : 1); const [x, z] = at(b, clamp(c * q * b.hx * k + sx * v, -b.hx * 1.05, b.hx * 1.05), clamp(s * q * b.hz * k + sz * v, -b.hz * 1.05, b.hz * 1.05)); const cutY = j === m ? (0.5 + 0.5 * Math.cos(t - ta)) * Math.min(slope * rad * 1.6, H * 0.42) : (j ? (R() - 0.5) * 0.26 * H / m : 0); r.push([x, y0 + H * v - cutY, z]); } L.push(r); }
  const e = [kind, tone, 1, 0]; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, A = L[j][i], C = L[j][k], D = L[j + 1][k], E = L[j + 1][i]; if ((i + j) & 1) { B.face([C, A, E], e); B.face([C, E, D], e); } else { B.face([C, A, D], e); B.face([A, E, D], e); } } B.face([...L[m]].reverse(), e); if (fl) B.face(L[0], e);
}
/** 战舰残骸：尖船头、厚船身，尾部是熄火的喷口或撕开的肋骨；趴着的有俯仰和侧倾，立着的是一截扎进地里的船头 */
const HRING = [[-0.5, 0], [-1, 0.36], [-0.84, 0.74], [-0.42, 1], [0.42, 1], [0.84, 0.74], [1, 0.36], [0.5, 0]], HST = [[-1, 0.07, 0.36, 0.50], [-0.84, 0.30, 0.22, 0.62], [-0.55, 0.56, 0.09, 0.76], [-0.15, 0.82, 0, 0.90], [0.22, 1, 0, 1], [0.6, 1, 0, 0.98], [0.86, 0.92, 0.03, 0.92], [1, 0.84, 0.07, 0.86]];
function hull(B, b, R) {
  const up = b.hull === 2, lx = b.hx >= b.hz, tone = R(), e = [1, tone, 1, 0], dk = [1, tone, 0.12, 0], sg = R() < 0.5 ? -1 : 1; let L, W, H, map;
  if (up) { L = b.h * 0.58; W = b.hx * 0.92; H = b.hz * 1.5; const a = (0.08 + R() * 0.16) * sg, c = Math.cos(a), n = Math.sin(a), sk = L * 0.32; map = (t, s, y) => { const v = L - t - sk, q = y - H / 2, [x, z] = at(b, q * c + v * n, s); return [x, v * c - q * n, z]; }; }
  else { L = (lx ? b.hx : b.hz) * 0.97; W = (lx ? b.hz : b.hx) * 0.94; const p = (0.05 + R() * 0.12) * sg, rl = (R() - 0.5) * 0.5; H = Math.max(b.h * 0.5, b.h - Math.abs(p) * L * 0.7); const y0 = -H * 0.10 - Math.abs(p) * L * 0.25, c = Math.cos(rl), n = Math.sin(rl); map = (t, s, y) => { const q = y - H * 0.4, s2 = s * c - q * n, y2 = H * 0.4 + s * n + q * c, [x, z] = lx ? at(b, t, s2) : at(b, -s2, t); return [x, y0 + y2 + t * p, z]; }; }
  const st = HST.map(([u, w, lo, hi], i) => HRING.map(([s, y], j) => map(u * L * (i === 7 ? 0.9 + 0.1 * hs(j, i, 3) : 1), s * W * w, H * (lo + (hi - lo) * y)))), len = HRING.map((p, i) => { const q = HRING[(i + 1) % 8]; return Math.hypot((q[0] - p[0]) * W, (q[1] - p[1]) * H); });
  const quad = (a, b1, c, d, q, uv) => B.face([a, b1, c, d], q, uv); let acc = 0; for (let j = 0; j < 8; j++) { const j2 = (j + 1) % 8; for (let i = 0; i < 7; i++) { const u0 = HST[i][0] * L, u1 = HST[i + 1][0] * L; quad(st[i][j], st[i + 1][j], st[i + 1][j2], st[i][j2], e, [[u0, acc], [u1, acc], [u1, acc + len[j]], [u0, acc + len[j]]]); } acc += len[j]; }
  B.face(st[0], e, st[0].map((_, i) => [i, 0])); B.face([...st[7]].reverse(), dk, st[7].map(() => [0.5, 0.5]));
  /** 任意八点块：底面四点 + 顶面四点（t, s, y） */
  const block = (Q, q = e) => { const P = Q.map((p) => map(...p)); for (const f of [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) B.face(f.map((i) => P[i]).reverse(), q, f.map((i) => [Q[i][0] + Q[i][2], Q[i][1] + Q[i][2]])); };
  const slabAt = (t0, t1, s, w, y, h, rk = 0, tp = 1, q = e) => { const c = (t0 + t1) / 2, a = (t1 - t0) / 2; block([[c - a, s - w, y], [c + a, s - w, y], [c + a, s + w, y], [c - a, s + w, y], [c - a * tp + rk, s - w * tp, y + h], [c + a * tp + rk, s - w * tp, y + h], [c + a * tp + rk, s + w * tp, y + h], [c - a * tp + rk, s + w * tp, y + h]], q); };
  const tube = (t0, r0, t1, r1, s, y, q, flip) => { const n = 9, A = [], C = []; for (let i = 0; i < n; i++) { const a = (-i / n) * 2 * PI; A.push(map(t0, s + Math.cos(a) * r0, y + Math.sin(a) * r0)); C.push(map(t1, s + Math.cos(a) * r1, y + Math.sin(a) * r1)); } for (let i = 0; i < n; i++) { const k = (i + 1) % n, f = [A[i], C[i], C[k], A[k]]; B.face(flip ? f.reverse() : f, q, [[t0, i], [t1, i], [t1, i + 1], [t0, i + 1]]); } return C; };
  if (!up) {
    const f = R() < 0.75, d0 = H * 0.96; if (f) slabAt(L * 0.08, L * 0.52, 0, W * 0.34, d0 - 1, H * (0.34 + R() * 0.3), L * 0.10, 0.52); // 后掠的舰桥
    for (let i = 0; i < 2; i++) { const t = -L * (0.22 + i * 0.24), y = H * (0.86 - i * 0.12), a = (R() - 0.5) * 1.2; slabAt(t - W * 0.2, t + W * 0.2, 0, W * 0.2, y, H * 0.12, 0, 0.7); if (R() < 0.7) for (const q of [-0.07, 0.07]) block([[t, W * q - 0.35, y + H * 0.05], [t, W * q + 0.35, y + H * 0.05], [t - W * 0.62 * Math.cos(a), W * q + 0.35 + W * 0.5 * Math.sin(a), y + H * 0.08], [t - W * 0.62 * Math.cos(a), W * q - 0.35 + W * 0.5 * Math.sin(a), y + H * 0.08], [t, W * q - 0.35, y + H * 0.05 + 0.8], [t, W * q + 0.35, y + H * 0.05 + 0.8], [t - W * 0.62 * Math.cos(a), W * q + 0.35 + W * 0.5 * Math.sin(a), y + H * 0.08 + 0.8], [t - W * 0.62 * Math.cos(a), W * q - 0.35 + W * 0.5 * Math.sin(a), y + H * 0.08 + 0.8]], [1, 0.2, 0.8, 0]); } // 折断的炮塔
    for (const q of [-1, 1]) if (R() < 0.8) slabAt(L * 0.2, L * 0.72, q * W * 0.98, W * 0.16, H * 0.2, H * 0.26, L * 0.04, 0.7); // 侧舷的装甲舱
    if (R() < 0.6) for (const [q, y] of [[-0.42, 0.34], [0.42, 0.34], [0, 0.66]]) { const rr0 = Math.min(W * 0.30, H * 0.22), c = tube(L * 0.94, rr0 * 0.72, L * 1.10, rr0 * 1.1, q * W, y * H, e), d = tube(L * 1.10, rr0 * 1.1, L * 0.96, rr0 * 0.5, q * W, y * H, dk, false); B.face([...d].reverse(), dk, d.map(() => [0.5, 0.5])); void c; } // 熄火的喷口
    else for (let i = 1; i < 5; i++) { const t = L * (0.95 + i * 0.055), k = 1 - i * 0.05; for (const q of [-1, 1]) if (R() < 0.85) block([[t, q * W * 0.80 * k - 0.5, H * 0.05], [t + 0.9, q * W * 0.80 * k - 0.5, H * 0.05], [t + 0.9, q * W * 0.80 * k + 0.5, H * 0.05], [t, q * W * 0.80 * k + 0.5, H * 0.05], [t + 1, q * W * (0.9 - i * 0.09) - 0.4, H * (0.86 - R() * 0.4)], [t + 1.7, q * W * (0.9 - i * 0.09) - 0.4, H * (0.86 - i * 0.08)], [t + 1.7, q * W * (0.9 - i * 0.09) + 0.4, H * (0.86 - i * 0.08)], [t + 1, q * W * (0.9 - i * 0.09) + 0.4, H * (0.86 - R() * 0.4)]], dk); } // 撕开的肋骨
    if (f && R() < 0.5) slabAt(L * 0.13, L * 0.17, 0, W * 0.24, d0 + H * 0.12, 0.7, 0, 1, [3, 1, 1, 0]); // 舰桥里还亮着的一条应急灯
  } else for (const q of [-1, 1]) slabAt(L * -0.3, L * 0.35, q * W * 0.9, W * 0.18, H * 0.3, H * 0.4, 0, 0.6);
}

/** 给 far.js 用：在别处摆岩柱、石拱、战舰残骸。先 at(x, z, 种子) 定原点，cols 是收集到的碰撞盒 */
export function rockKit() {
  const B = new Bag(), cols = []; let X = 0, Z = 0, R = rng(7); const push = (b, st) => cols.push(...colsOf(b, st));
  return { cols, build: () => B.build(), at(x, z, s) { X = x; Z = z; R = rng(Math.abs(Math.round(s)) * 131 + 17); },
    stack(x, z, hx, hz, h, rot = 0) { const b = { x: x + X, z: z + Z, hx, hz, h, rot }; boulder(B, b, { n: 24, m: Math.round(clamp(h / 7, 8, 20)), p: 3.4, notch: 0.13, strat: 0.4, taper: 0.34, rough: 0.22, tone: R(), skirt: 0.10 }); cols.push([b.x, b.z, hx * 0.95, hz * 0.95, rot, h * 0.5], [b.x, b.z, hx * 0.72, hz * 0.72, rot, h]); },
    arch(x, z, d, w, h, rot = 0) { const c = Math.cos(rot), s = Math.sin(rot), tone = R(); for (const q of [-1, 1]) { const b = { x: x + X + q * d * c, z: z + Z - q * d * s, hx: w * 1.25, hz: w * 1.2, h: h * (q > 0 ? 1.04 : 1.22), rot }; boulder(B, b, { n: 26, m: 14, p: 3.6, notch: 0.13, strat: 1, taper: 0.2, rough: 0.2, tone, skirt: 0.12 }); push(b, "stack"); } const b = { x: x + X, z: z + Z, hx: d + w * 0.3, hz: w * 0.8, h: h * 0.97, lo: h * 0.97 - 13, rot }; archSpan(B, b, { tone }); push(b, "stack"); },
    hull(x, z, hx, hz, h, rot = 0, kind = 1) { const b = { x: x + X, z: z + Z, hx, hz, h, rot, hull: kind }; hull(B, b, R); push(b, "hull"); },
    slab(x, z, hx, hz, h, rot = 0) { const b = { x: x + X, z: z + Z, hx, hz, h, rot }; slab(B, b, R, { n: 8, m: 3, p: 2.6, lean: 0.2, tone: R(), cut: 0.22, tip: 0.42, slope: 0.9 }); push(b, "shard"); } };
}

// ———————————————— 布局 ————————————————
/** 每章用得到的点：这些圆里不放石头 [x, z, 半径] */
const CLEAR = [[0, -62, 46], [70, 300, 34], [15, 25, 92]], CL = {
  sea: [[1080, -420, 170], [-1240, 520, 190], [260, 1380, 210], [-420, -1420, 190], [1500, 640, 170], [-900, -760, 190], [640, -1560, 210], [-1640, -260, 200]], dunes: [[300, -90, 40], [335, 15, 44], [306, 80, 38], [235, 15, 40]], lava: [[225, -60, 34], [222, -172, 32], [110, -60, 40]], crystal: [[-300, -95, 44], [-385, 35, 44], [-295, 150, 46], [-225, -240, 40]], ice: [[-210, -300, 142], [-195, -225, 60]], wreck: [[0, -200, 46], [0, -250, 90], [-92, -262, 24], [96, -268, 24], [-150, -345, 24], [150, -350, 24], [0, -400, 128]], rift: [[0, -235, 46], [0, -400, 150]],
};
function layout(id, S) {
  const R = rng(S.seed * 7919 + 13), rr = (a, b) => a + (b - a) * R(), F = [], C = [...CLEAR, ...(CL[id] || [])], out = []; let guard = 0;
  const ok = (x, z, r, gap) => { for (const [a, b, q] of C) if (Math.hypot(x - a, z - b) < q + r) return false; for (const f of F) if (Math.hypot(x - f.x, z - f.z) < f.r + r + gap) return false; return true; };
  const put = (x, z, r, H) => { F.push({ x, z, r }); const rot = R() * PI, L = [], add = (lx, lz, hx, hz, h, lo, dr = 0) => { const c = Math.cos(rot), s = Math.sin(rot), b = { x: x + lx * c + lz * s, z: z - lx * s + lz * c, hx, hz, rot: rot + dr, h, lo }; L.push(b); return b; };
    if (S.arch && r > 17 && R() < S.arch) { const w = r * 0.30, d = r * rr(0.62, 0.74), h = Math.max(38, H * 0.8); add(-d, 0, w * rr(1, 1.5), w * rr(1, 1.5), h * rr(1, 1.35), undefined, rr(-0.3, 0.3)); add(d, 0, w * rr(0.8, 1.2), w * rr(0.9, 1.3), h * rr(0.98, 1.1), undefined, rr(-0.3, 0.3)); add(0, 0, d + w * 0.3, w * 0.8, h * 0.97, h * 0.97 - rr(9, 13)).span = 1; if (R() < 0.6) add(-d * 1.5, w * rr(-0.8, 0.8), w * 0.8, w * 0.8, h * rr(0.25, 0.5), undefined, rr(-0.5, 0.5)); return L; }
    if (S.style === "hull" && R() < 0.78) { const w = r * rr(0.30, 0.42); add(0, 0, r * 0.96, w, w * rr(1.5, 2.2), undefined).hull = 1; if (R() < 0.45) { const q = add(r * rr(0.2, 0.7), w * (R() < 0.5 ? 1.9 : -1.9), w * rr(0.42, 0.6), w * 0.42, w * rr(2.6, 3.9), undefined, rr(-0.6, 0.6)); q.hull = 2; } if (R() < 0.5) add(r * rr(-0.3, 0.6), w * (R() < 0.5 ? 1.5 : -1.5), r * rr(0.3, 0.5), w * 0.42, w * rr(0.5, 0.9), undefined, rr(-0.7, 0.7)).hull = 1; return L; }
    const slim = S.style === "crystal"; add(0, 0, r * rr(0.42, 0.6) * (slim ? 0.8 : 1), r * rr(0.38, 0.56) * (slim ? 0.8 : 1), H); const k = slim ? 1 + Math.floor(R() * 2) : 1 + Math.floor(R() * 3), a0 = R() * 6.28; for (let i = 0; i < k; i++) { const a = a0 + (i / k) * 6.28 + rr(-0.4, 0.4), q = r * rr(0.24, 0.40), d = r - q * 1.15; add(Math.cos(a) * d, Math.sin(a) * d, q * rr(0.85, 1.2), q * rr(0.8, 1.1), Math.max(6, H * rr(0.16, 0.72)), undefined, rr(-0.5, 0.5)); } return L; };
  const outs = planOut(id, rr, ok); for (const q of outs) C.push([q.x, q.z, q.r]);
  let n = 0; while (n < S.n && guard++ < 6000) { const a = R() * 6.283, d = Math.sqrt(rr(0.012, 1)) * 455, x = Math.cos(a) * d, z = Math.sin(a) * d, r = rr(S.R[0], S.R[1]) * (R() < 0.3 ? 0.7 : 1), H = S.H[0] + (S.H[1] - S.H[0]) * R() ** 1.7; if (!ok(x, z, r, 17)) continue; out.push(...put(x, z, r, H)); n++; }
  /* 外圈：和里圈一样是能打的地方，石头更大、间隔更宽 */
  { const N = Math.round(S.n * 1.3); let m = 0; guard = 0; while (m < N && guard++ < 5000) { const a = R() * 6.283, d = Math.sqrt(rr(IN * IN, OUT * OUT)), x = Math.cos(a) * d, z = Math.sin(a) * d, r = rr(S.R[0] * 1.1, S.R[1] * 1.25) * (R() < 0.25 ? 0.7 : 1), H = S.H[0] + (S.H[1] * 1.15 - S.H[0]) * R() ** 1.5; if (!ok(x, z, r, 22)) continue; const L = put(x, z, r, H); for (const b of L) b.mid = 1; out.push(...L); m++; } }
  /* 浅滩：高出水面一米的礁盘，能直接走上去 */
  if (S.shoal) for (let i = 0, m = 0; i < 900 && m < S.shoal; i++) { const a = R() * 6.283, d = Math.sqrt(rr(0.02, 1)) * (OUT - 30), hx = rr(20, 46), hz = hx * rr(0.5, 0.85), x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.hypot(x - 15, z - 25) < 60 + hx || !ok(x, z, hx * 0.7, 2)) continue; out.push({ x, z, hx, hz, rot: R() * PI, h: 1.15, shoal: 1 }); F.push({ x, z, r: hx * 0.8 }); m++; }
  for (let i = 0; i < 52; i++) { const a = R() * 6.283, d = rr(OUT + 90, OUT + 720), r = rr(30, 66), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!ok(x, z, r, 24)) continue; const L = put(x, z, r, rr(S.H[1] * 0.7, S.H[1] * 1.9)); for (const b of L) b.far = 1; out.push(...L); }
  /* 星门脚下留空：环要立得下，正面要看得见 */ const open = out.filter((b) => b.shoal || Math.hypot(b.x - 70, b.z - 300) > 58 + Math.max(b.hx, b.hz) * 0.8);
  /* 定居点的地界清空（随机数的次序不动，别处的石头还在老地方） */ const T = frame(id), free = (x, z, r) => !inTown(T, x, z, r);
  return { list: T ? open.filter((b) => b.far || free(b.x, b.z, Math.max(b.hx, b.hz))) : open, R, forms: T ? F.filter((f) => free(f.x, f.z, f.r)) : F, outs: T ? outs.filter((q) => free(q.x, q.z, q.r * 0.8)) : outs, T };
}

// ———————————————— 材质 ————————————————
const SH = `uniform sampler2D tSh; uniform mat4 uShM; uniform float uShP;
  float sunVis(vec3 p, vec3 n){ vec4 q = uShM * vec4(p + n * 1.35, 1.0); vec3 s = q.xyz; if (s.x < 0.002 || s.x > 0.998 || s.y < 0.002 || s.y > 0.998) return 1.0; float z = s.z - 0.0009, r = 0.0; vec2 f = s.xy / uShP - 0.5, i = floor(f), w = f - i; vec2 b = (i + 0.5) * uShP; float a = step(z, texture2D(tSh, b).r), c = step(z, texture2D(tSh, b + vec2(uShP, 0.0)).r), d = step(z, texture2D(tSh, b + vec2(0.0, uShP)).r), e = step(z, texture2D(tSh, b + vec2(uShP)).r); return mix(mix(a, c, w.x), mix(d, e, w.x), w.y); }`;
const LN = `#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n`;
const N2 = `float h2(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31 + p.y); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }`;
const VSW = (extra, body) => `#include <common>\n#include <shadowmap_pars_vertex>\n${extra} varying vec3 vP, vN; void main(){ vec3 pp = position, nn = normal; mat4 mm = modelMatrix;\n#ifdef USE_INSTANCING\n mm = modelMatrix * instanceMatrix;\n#endif\n vec4 worldPosition = mm * vec4(pp, 1.0); vec3 transformedNormal = normalMatrix * nn; vP = worldPosition.xyz; vN = normalize(mat3(mm) * nn); ${body} gl_Position = projectionMatrix * viewMatrix * worldPosition;\n#include <shadowmap_vertex>\n}`;

function rockMaterial(W, X, low) {
  return new THREE.ShaderMaterial({
    lights: true, defines: low ? { LOW: 1 } : {}, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...W, ...X },
    vertexShader: VSW("attribute vec4 aux; varying vec4 vA; varying vec2 vU;", "vA = aux; vU = uv;\n#ifdef USE_INSTANCING\n vA = vec4(0.0, fract(instanceMatrix[3].x * 0.37), 1.0, 0.0);\n#endif\n"),
    fragmentShader: `${LN} varying vec3 vP, vN; varying vec4 vA; varying vec2 vU; uniform sampler2D tR; uniform vec3 uGlowC, uC1, uC2, uC3, uBnc, uHot, uCry, uCry2; uniform vec4 uGlowP; uniform float uAmb, uTime, uTop, uWetK, uIcy, uHotK, uStrat, uBr; ${SKY_GLSL}${FOG_GLSL}${SH}${N2}
    void main(){ vec3 N = normalize(vN), G = N, V = uCam - vP; float d = length(V); V /= d; float kd = floor(vA.x + 0.5), near = smoothstep(260.0, 60.0, d);
      vec3 w = pow(abs(G), vec3(5.0)); w /= w.x + w.y + w.z; vec3 q = vP / 24.0, a = texture2D(tR, q.zy).rgb, b = texture2D(tR, q.xz).rgb, c0 = texture2D(tR, q.xy).rgb; float det = a.b * w.x + b.b * w.y + c0.b * w.z; vec3 nt = vec3(0.0, a.g - 0.5, a.r - 0.5) * w.x + vec3(b.r - 0.5, 0.0, b.g - 0.5) * w.y + vec3(c0.r - 0.5, c0.g - 0.5, 0.0) * w.z;
      #ifndef LOW
        if (near > 0.01) { q = vP / 6.5; a = texture2D(tR, q.zy).rgb; b = texture2D(tR, q.xz).rgb; c0 = texture2D(tR, q.xy).rgb; det += ((a.b * w.x + b.b * w.y + c0.b * w.z) - 0.5) * 0.7 * near; nt += (vec3(0.0, a.g - 0.5, a.r - 0.5) * w.x + vec3(b.r - 0.5, 0.0, b.g - 0.5) * w.y + vec3(c0.r - 0.5, c0.g - 0.5, 0.0) * w.z) * 0.6 * near; }
      #endif
      float big = ns(vP.xz * 0.021 + vA.y * 9.0), sh = getShadowMask() * sunVis(vP, G), nl, sp = 0.0, gl = 22.0; vec3 al, em = vec3(0.0); float ao = vA.z * mix(0.42, 1.0, smoothstep(-1.0, 17.0, vP.y));
      if (kd > 0.5 && kd < 1.5) { /* 舰体装甲板 */ vec2 g = vU / vec2(7.0, 4.2), id = floor(g), f = fract(g); float r = h2(id + vA.y * 31.0), ln = max(smoothstep(0.035, 0.0, min(f.x, 1.0 - f.x) * 1.0), smoothstep(0.05, 0.0, min(f.y, 1.0 - f.y))); al = mix(vec3(0.085, 0.092, 0.108), vec3(0.19, 0.195, 0.205), r * 0.42 + vA.y * 0.25 + 0.12); float rs = smoothstep(0.58, 0.86, ns(vU * 0.09 + vA.y * 7.0) * 0.8 + ns(vU * 0.55) * 0.25 + (det - 0.5) * 0.35); al = mix(al, vec3(0.135, 0.062, 0.036), rs * 0.7); al *= mix(1.0, 0.30, ln * near) * (0.62 + det * 0.76); al = mix(al, vec3(0.020), step(0.965, r) * 0.7); N = normalize(N + nt * 0.4); sp = (1.0 - rs) * 0.55; gl = 34.0; }
      else if (kd > 2.5) { al = vec3(0.02); em = mix(vec3(0.35, 1.5, 1.9), vec3(3.4, 1.3, 0.35), vA.y) * (vA.y > 0.5 ? 0.55 + 0.45 * step(0.35, fract(uTime * 0.7 + vP.x)) : 1.0); }
      else if (kd > 1.5) { /* 水晶：越往上越透亮 */ float h = vU.y, e = smoothstep(0.10, 0.0, min(vU.x, 1.0 - vU.x)); vec3 k = mix(uCry, uCry2, smoothstep(0.55, 0.95, vA.y)); float st = ns(vec2(vU.x * 7.0, vU.y * 1.6 + vA.y * 8.0)), fr = pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 3.0); al = k * (0.16 + st * 0.14); N = normalize(N + nt * 0.25); em = k * (0.05 + pow(h, 2.2) * 0.85 + st * st * 0.18 + e * 0.35 * h) * (0.86 + 0.14 * sin(uTime * 0.8 + vA.y * 20.0)) + skyLod(reflect(-V, N) * vec3(1.0, sign(reflect(-V, N).y + 0.0001), 1.0), 3.0) * (0.10 + fr * 0.7); sp = 1.4; gl = 60.0; ao = mix(0.35, 1.0, h); }
      else { float y = vP.y + (big - 0.5) * 9.0, bd = uStrat > 0.0 ? smoothstep(0.30, 0.70, ns(vec2(y * 0.24, vA.y * 5.0 + 1.0))) : big * 0.6 + vA.y * 0.4; al = mix(uC2, uC1, bd); al *= 0.86 + 0.28 * vA.y; al *= 0.34 + det * 1.32; N = normalize(N + nt * 1.15);
        float tp = smoothstep(0.55, 0.86, G.y + (det - 0.5) * 0.55 + (big - 0.5) * 0.25) * uTop; al = mix(al, uC3 * (0.55 + det * 0.9), tp);
        if (uIcy > 0.5) { float fr = pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 2.4), th = smoothstep(26.0, 0.0, vP.y); al = mix(al, al * vec3(0.55, 0.85, 1.05), th); em = vec3(0.05, 0.19, 0.26) * (1.0 - tp) * (0.25 + fr) * (0.5 + det) * uAmb; sp = 0.9 * (1.0 - tp); gl = 48.0; }
        if (uHotK > 0.0) { float lo = smoothstep(13.0, 0.0, vP.y), cr = smoothstep(0.36, 0.16, det - lo * 0.05 + (big - 0.5) * 0.12); em = uHot * (cr * (lo * 0.85 + uBr * smoothstep(0.62, 0.9, big) * 0.35) + lo * lo * 0.045) * uHotK * (0.8 + 0.2 * sin(uTime * 0.7 + vP.x * 0.05)); } }
      if (uWetK > 0.0) { float wl = smoothstep(4.8, 0.7, vP.y + sin(vP.x * 1.3 + vP.z) * 0.4) * uWetK; al *= mix(vec3(1.0), vec3(0.34, 0.40, 0.36), wl); sp += wl * 0.35; }
      nl = max(dot(N, uSun), 0.0); vec3 amb = skyLod(normalize(vec3(N.x, max(N.y, 0.0) + 0.30, N.z)), 6.0) * (0.62 + 0.38 * N.y) * 0.95 + uBnc * (1.0 - N.y) * 0.5; vec3 c = al * (amb * uAmb * ao * 1.25 + uSunCol * nl * sh * 0.40);
      if (sp > 0.0) { vec3 H = normalize(uSun + V); c += uSunCol * pow(max(dot(N, H), 0.0), gl) * sp * sh * 0.10; c += skyLod(normalize(vec3(reflect(-V, N).x, abs(reflect(-V, N).y) + 0.05, reflect(-V, N).z)), 4.0) * pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 4.0) * sp * 0.35 * ao; }
      { vec3 g = uGlowP.xyz - vP; float d2 = dot(g, g); c += (al + 0.02) * uGlowC * max(dot(N, normalize(g)), 0.0) * exp(-d2 / (uGlowP.w * uGlowP.w)); } c += em; gl_FragColor = vec4(applyFog(c, vP), 1.0); }`,
  });
}
function groundMaterial(W, X, low, floor) {
  return new THREE.ShaderMaterial({
    lights: true, defines: { ["F_" + floor.toUpperCase()]: 1, ...(low ? { LOW: 1 } : {}) }, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...W, ...X }, vertexShader: VSW("", ""),
    fragmentShader: `${LN} varying vec3 vP, vN; uniform sampler2D tG, tAO; uniform vec3 uGlowC, uG1, uG2, uHot, uBnc; uniform vec4 uGlowP; uniform float uAmb, uTime, uHotK; ${SKY_GLSL}${FOG_GLSL}${SH}${N2}
    void main(){ vec3 V = uCam - vP; float d = length(V); V /= d; vec2 p = vP.xz; float near = smoothstep(420.0, 40.0, d), mid = smoothstep(1500.0, 200.0, d); vec3 N = normalize(vN), G = N;
      vec3 t1 = texture2D(tG, p / 46.0).rgb, t2 = texture2D(tG, p.yx / 13.0 + 0.37).rgb; float L1 = ns(p * 0.0085) * 0.65 + ns(p * 0.031 + 4.0) * 0.35, det = 0.5 + (t1.b - 0.5) * mid + (t2.b - 0.5) * 0.8 * near; vec2 n = (t1.rg - 0.5) * 0.9 * mid + (t2.rg - 0.5) * near; vec3 al = mix(uG1, uG2, smoothstep(0.25, 0.75, L1 + (det - 0.5) * 0.5)) * (0.42 + det * 1.16), em = vec3(0.0); float sp = 0.0;
      #ifdef F_SAND
        { /* 风纹：一道道垂直于风向的细波，再飘过一层流沙 */ float wv = ns(p * 0.02) * 9.0 + ns(p * 0.09) * 1.6; float r1 = sin(p.x * 0.55 + p.y * 0.22 + wv), r2 = sin(p.x * 1.9 + p.y * 0.7 + wv * 2.1); n.x += (r1 * 0.20 * mid + r2 * 0.16 * near); al *= 1.0 + r1 * 0.05 * mid; float st = ns(vec2(p.x * 0.012 - uTime * 0.62, p.y * 0.16 + sin(p.x * 0.02) * 1.4)); al = mix(al, uG2 * 1.25, smoothstep(0.62, 0.92, st) * 0.45 * near); sp = 0.05; }
      #endif
      #ifdef F_GRIT
        { float s2 = ns(p * 0.05 + 9.0); al = mix(al, vec3(0.045, 0.040, 0.048), smoothstep(0.55, 0.8, s2) * 0.6); sp = smoothstep(0.58, 0.82, s2) * 0.9; }
      #endif
      #if defined(F_LAVA) || defined(F_RIFT)
        { float w = ns(p * 0.021) * 2.4, r = abs(ns(p * 0.0105 + w * 0.22) - 0.5) * 2.0, out0 = smoothstep(900.0, 1080.0, length(p)); float cr = smoothstep(0.42, 0.20, det), fl = 0.70 + 0.30 * ns(p * 0.10 + vec2(uTime * 0.25, uTime * 0.11));
          #ifdef F_LAVA
            float rv = smoothstep(0.055 + out0 * 0.22, 0.012, r), bank = smoothstep(0.16 + out0 * 0.3, 0.03, r); float cool = smoothstep(0.35, 0.65, ns(p * 0.16 - vec2(uTime * 0.10, 0.0)) + (det - 0.5)); em = uHot * (rv * mix(1.5, 0.35, cool) + cr * bank * 0.7 + bank * bank * 0.05) * fl; al = mix(al, vec3(0.02), rv);
          #else
            float bank = smoothstep(0.24, 0.02, r); em = uHot * (cr * (bank * 1.1 + 0.05) + smoothstep(0.030, 0.0, r) * 0.9) * fl; al = mix(al, vec3(0.012), smoothstep(0.05, 0.0, r));
          #endif
          em *= uHotK; }
      #endif
      vec3 X = normalize(vec3(1.0, 0.0, 0.0) - N * N.x), Z = cross(X, N); N = normalize(N + (X * n.x - Z * n.y) * 1.15); vec2 au = p / 1880.0 + 0.5; float ao = 1.0 - texture2D(tAO, au).r * 0.62; float sh = getShadowMask() * sunVis(vP, G), nl = max(dot(N, uSun), 0.0);
      vec3 c = al * (skyLod(normalize(N + vec3(0.0, 0.35, 0.0)), 6.0) * uAmb * ao * 1.2 + uBnc * 0.1 + uSunCol * nl * sh * 0.40); if (sp > 0.0) { vec3 R = reflect(-V, N); float fr = 0.04 + 0.96 * pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 5.0); c += skyLod(normalize(vec3(R.x, abs(R.y) + 0.02, R.z)), 3.5) * fr * sp * ao * 0.7; c += uSunCol * pow(max(dot(R, uSun), 0.0), 40.0) * sp * sh * 0.12; }
      { vec3 g = uGlowP.xyz - vP; float d2 = dot(g, g); c += (al + 0.015) * uGlowC * max(dot(N, normalize(g)), 0.0) * exp(-d2 / (uGlowP.w * uGlowP.w)); } c += em; gl_FragColor = vec4(applyFog(c, vP), 1.0); }`,
  });
}
/** 星门、供氧塔、中继塔这些人造物的材质（far.js 的远处遗迹也用它） */
export function propMaterial(W) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: W, vertexColors: true, vertexShader: "varying vec3 vP, vN, vC; void main(){ vP = position; vN = normal; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP, vN, vC; uniform float uAmb; uniform vec4 uMe; ${SKY_GLSL}${FOG_GLSL}${N2}
      void main(){ if (uMe.w > 0.0) { /* 塔架挡在镜头和自己机体之间：挖开 */ vec3 m = uMe.xyz - uCam, e = vP - uCam; float L = length(m), z = dot(e, m / L); if (z < L - 2.0) { float R = 3.0 + uMe.w * max(z, 0.0) / L; if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(R * 0.75, R * 1.1, length(e - m / L * z)) + 0.02) discard; } }
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec2 u = abs(n.y) > 0.7 ? vP.xz : vec2(vP.x + vP.z, vP.y); float d = length(uCam - vP), nr = smoothstep(900.0, 120.0, d);
        float gr = ns(u * 0.045) * 0.6 + ns(vec2(u.x * 0.35, u.y * 0.03)) * 0.4; vec3 a = vC * (0.62 + gr * 0.75); vec2 w = abs(fract(u / vec2(6.0, 7.5)) - 0.5); float pn = smoothstep(0.47, 0.5, max(w.x, w.y)); a *= 1.0 - pn * 0.45 * nr; a *= mix(0.45, 1.0, smoothstep(0.0, 22.0, vP.y));
        vec3 V = normalize(uCam - vP), R = reflect(-V, n); vec3 c = a * (skyLod(normalize(n + vec3(0.0, 0.35, 0.0)), 6.0) * uAmb * 1.05 + uSunCol * max(dot(n, uSun), 0.0) * 0.42); c += uSunCol * 0.05 * pow(1.0 - abs(dot(n, V)), 3.0) + skyLod(vec3(R.x, abs(R.y) + 0.05, R.z), 4.0) * pow(1.0 - abs(dot(n, V)), 4.0) * 0.4; gl_FragColor = vec4(applyFog(c, vP), 1.0); }` });
}

// ———————————————— 人造物 ————————————————
const MW = [0.40, 0.41, 0.42], MD = [0.10, 0.105, 0.12], MO = [0.46, 0.20, 0.06], LC = [0.30, 0.95, 1.15], LO = [1.5, 0.62, 0.16];
/** 星门：立着的大环，人能从中间走过去。平时是暗的，门开了中间升起一道竖直的蓝光（光在 weather.js） */
const GATE = { r: 46, y: 42 };
function starGate(k, x, z) {
  const { r, y } = GATE, O = (a, d, t, h) => { const c = Math.cos(a), s = Math.sin(a); return [x + c * d - s * t, y + s * d + c * t, z + h]; }, slab = (a, d0, d1, t0, t1, h, m) => { const p = [O(a, d0, -t0, -h), O(a, d0, t0, -h), O(a, d1, t1, -h), O(a, d1, -t1, -h), O(a, d0, -t0, h), O(a, d0, t0, h), O(a, d1, t1, h), O(a, d1, -t1, h)]; for (const [i, j, u, v] of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [1, 2, 6, 5], [0, 3, 7, 4]]) { k.tri(p[i], p[j], p[u], m); k.tri(p[i], p[u], p[v], m); } };
  k.ring(y, r, 4.6, MW, { glow: false, n: 56, axis: "z", x, z }); for (const h of [-2.9, 2.9]) { k.ring(y, r + 1.6, 1.5, MD, { glow: false, n: 56, axis: "z", x, z: z + h }); k.ring(y, r - 3.4, 1.2, MD, { glow: false, n: 56, axis: "z", x, z: z + h }); } k.ring(y, r - 4.9, 0.5, LC, { n: 56, axis: "z", x, z });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI + 0.196, big = i % 4 === 1; slab(a, r - 5.4, r + (big ? 7.5 : 3.6), 2.6, big ? 3.8 : 2.9, big ? 5.2 : 4.3, big ? MO : MW); slab(a, r - 6.2, r - 5.3, 1.1, 1.5, 2.4, MD); }
  for (const s of [-1, 1]) { k.loft([[4, 15, 11, x + s * 47, z], [-2, 14, 10, x + s * 47, z], [-4, 10, 8, x + s * 47, z], [-26, 6.4, 6.4, x + s * 50, z]], MW, { axis: "y", c: 0.28 }); k.loft([[-8, 10.4, 8.4, x + s * 47.6, z], [-9.4, 10.4, 8.4, x + s * 47.8, z]], MO, { axis: "y", c: 0.28 }); for (const d of [-1, 1]) k.loft([[4, 4, 4, x + s * 38, z + d * 15], [-20, 2, 2, x + s * 46, z + d * 4]], MD, { axis: "y", c: 0.3 }); }
}
/** 环上挡人的地方：两边的斜段、底座、头顶那一段。中间四十米宽是空的 */
const gateCols = (x, z) => { const L = []; for (const s of [-1, 1]) { L.push([x + s * 48, z, 9, 6, 0, 84], [x + s * 36, z, 4, 5, 0, 18], [x + s * 36, z, 4, 5, 0, 84, 66], [x + s * 26, z, 6.5, 5, 0, 10], [x + s * 26, z, 6.5, 5, 0, 90, 74]); } L.push([x, z, 20, 5, 0, 92, 80]); return L; };
/** 供氧塔：矮胖的罐体 + 顶上的竖轴风轮 */
function airTower(k, x, z) { k.loft([[3, 15, 15, x, z], [-3, 15, 15, x, z], [-4, 12.4, 12.4, x, z], [-16, 12.4, 12.4, x, z], [-19, 8, 8, x, z], [-20, 4, 4, x, z], [-27, 3, 3, x, z]], MW, { axis: "y", c: 0.36 }); for (const y of [7, 11]) k.loft([[-y, 12.9, 12.9, x, z], [-y - 0.9, 12.9, 12.9, x, z]], MO, { axis: "y", c: 0.36 }); for (let i = 0; i < 3; i++) { const a = i * 2.094, c = Math.cos(a), s = Math.sin(a); k.loft([[-26, 1.1, 1.1, x, z], [-27.4, 1.1, 1.1, x + c * 7, z + s * 7]], MD, { axis: "y" }); k.loft([[-22, 1.8, 1.8, x + c * 7, z + s * 7], [-36, 1.5, 1.5, x + c * 6.4, z + s * 6.4]], MW, { axis: "y", c: 0.4 }); k.loft([[1, 2.6, 2.6, x + c * 11, z + s * 11], [-13, 2.6, 2.6, x + c * 11, z + s * 11], [-15, 1.2, 1.2, x + c * 11, z + s * 11]], MD, { axis: "y", c: 0.4 }); } k.ring(17.4, 5.4, 0.7, LC, { n: 18, x, z }); }
/** 中继塔：桁架杆 + 三面碟形天线 */
function relayMast(k, x, z) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.loft([[3, 1.1, 1.1, x + a * 4.2, z + b * 4.2], [-44, 0.8, 0.8, x + a * 1.6, z + b * 1.6]], MW, { axis: "y", c: 0.2 }); for (let y = 6; y < 44; y += 7.5) { const q = 4.2 - (y / 44) * 2.6; for (const s of [-1, 1]) { k.box(x + s * q, y, z, 0.6, 0.6, q * 2, MD); k.box(x, y, z + s * q, q * 2, 0.6, 0.6, MD); } } k.box(x, 46, z, 6, 4, 6, MD); k.loft([[-48, 1, 1, x, z], [-62, 0.4, 0.4, x, z]], MW, { axis: "y" }); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, c = Math.cos(a), s = Math.sin(a), cx = x + c * 6.4, cz = z + s * 6.4, y = 46, n = 12, P = (r, h) => (j) => { const t = (j / n) * 2 * PI, u = Math.cos(t) * r, v = Math.sin(t) * r; return [cx + c * h - s * u, y + v, cz + s * h + c * u]; }; const R0 = P(0.6, 0), R1 = P(3.4, 0.7), R2 = P(5.4, 2.2); for (let j = 0; j < n; j++) { k.tri(R0(j), R0(j + 1), R1(j + 1), MW); k.tri(R0(j), R1(j + 1), R1(j), MW); k.tri(R1(j), R1(j + 1), R2(j + 1), MW); k.tri(R1(j), R2(j + 1), R2(j), MW); } } k.ring(43, 3.6, 0.5, LC, { n: 16, x, z }); }
/** 每颗星球摆哪些人造物；返回要加的碰撞盒 */
function props(id, k, POI) {
  const C = [], [lx, , lz] = POI.lamp; starGate(k, lx, lz); C.push(...gateCols(lx, lz));
  if (id === "dunes") for (const [x, z] of POI.pumps) { airTower(k, x, z); C.push([x, z, 6.4, 6.4, 0, 21]); }
  if (id === "crystal") for (const [x, z] of POI.relays) { relayMast(k, x + 19, z + 15); C.push([x + 19, z + 15, 5, 5, 0, 46]); }
  return C;
}
/** 三角面列表 → 一个网格（自带法线） */
export const kitMesh = (P, C, m) => { const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); q.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); q.computeVertexNormals(); const o = new THREE.Mesh(q, m); o.frustumCulled = false; return o; };

// ———————————————— 管理 ————————————————
export function createPlanets({ renderer, W, sky, water, tier, POI, low }) {
  const group = new THREE.Group(), su = sky.material.uniforms, sz = low ? 1024 : 2048, SHN = low ? 1408 : 2560, AON = 768, texJob = {}, sfx = low ? "_s" : "";
  const pano = new THREE.WebGLRenderTarget(sz, sz / 2, { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping }); pano.texture.anisotropy = 2;
  const pu = { z0: { value: new V() }, z1: { value: new V() }, z2: { value: new V() }, glow: { value: new V() }, cloud: { value: new V() }, shade: { value: new V() }, neb: { value: new V() }, neb2: { value: new V() }, rid: { value: new V() }, uS: { value: new V() }, P: { value: new THREE.Vector4() }, wall: { value: 0 }, volc: { value: 0 } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: pu, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: PANO_FS })), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const shT = new THREE.WebGLRenderTarget(SHN, SHN, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true }); shT.depthTexture = new THREE.DepthTexture(SHN, SHN, THREE.UnsignedIntType); shT.depthTexture.minFilter = shT.depthTexture.magFilter = THREE.NearestFilter;
  const shC = new THREE.OrthographicCamera(-960, 960, 960, -960, 1, 3600), shM = new THREE.Matrix4(), shMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  const aoC = document.createElement("canvas"); aoC.width = aoC.height = AON; const aoT = new THREE.CanvasTexture(aoC);
  const vec = (o, a) => o.value.set(...a), c3 = () => ({ value: new V() }), X = { tR: { value: null }, tG: { value: null }, tAO: { value: aoT }, tSh: { value: shT.depthTexture }, uShM: { value: shM }, uShP: { value: 1 / SHN }, uC1: c3(), uC2: c3(), uC3: c3(), uG1: c3(), uG2: c3(), uBnc: c3(), uHot: c3(), uCry: c3(), uCry2: c3(), uTop: { value: 0 }, uWetK: { value: 0 }, uIcy: { value: 0 }, uHotK: { value: 0 }, uStrat: { value: 0 }, uBr: { value: 0 } };
  const rockM = rockMaterial(W, X, low), pebM = rockMaterial(W, X, low), propM = propMaterial(W), glowM = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }), gm = {}; let townM = null;
  const need = (n) => (texJob[n] ||= tex(BASE + n + sfx + ".webp", { repeat: true, aniso: tier.aniso }).catch((e) => { delete texJob[n]; throw e; }));
  function setSky(S) {
    const s = S.sky, d = dir(S.sun); for (const k of ["z0", "z1", "z2", "glow", "cloud", "shade", "neb", "neb2"]) vec(pu[k], s[k]); vec(pu.rid, S.rid); pu.uS.value.copy(d); pu.P.value.set(s.k, s.cov, s.cs, 0); pu.wall.value = S.wall || 0; pu.volc.value = S.volcano || 0;
    const rt = renderer.getRenderTarget(); renderer.setRenderTarget(pano); renderer.render(qs, qc); renderer.setRenderTarget(rt); W.tSky.value = pano.texture; W.uSkyV.value.x = -0.06;
    vec(su.uDiscC, s.disc); su.uDiscR.value = (s.dr * PI) / 180; su.uEcl.value = s.ecl || 0; su.uStars.value = s.stars; const q = (o, u) => (o ? u.value.set(...dir(o.d).toArray(), (o.r * PI) / 180) : u.value.set(0, -1, 0, 0)); q(S.sun2, su.uS2); if (S.sun2) vec(su.uS2C, S.sun2.c); q(S.moon, su.uMo); if (S.moon) vec(su.uMoC, S.moon.c);
    const b = S.big; q(b, su.uB); su.uBK.value = b ? b.k : 0; if (b) { b.c.forEach((c, i) => su.uBC.value[i].set(...c)); const P = dir(b.d), t = b.ring ? b.ring[2] : 0.2, r = b.ring ? b.ring[3] : 0.3, rt2 = new V(P.z, 0, -P.x).normalize(), up = new V().crossVectors(P, rt2).normalize(); if (up.y < 0) up.negate(); su.uRgA.value.copy(up).multiplyScalar(Math.cos(r)).addScaledVector(rt2, Math.sin(r)).multiplyScalar(Math.cos(t)).addScaledVector(P, -Math.sin(t)).normalize(); const L = d.clone().sub(P.clone().multiplyScalar(0.9)).normalize(); su.uBL.value.copy(L); su.uRg.value.set(b.ring ? b.ring[0] : 0, b.ring ? b.ring[1] : 0, b.gap || 0, 0); if (b.rc) vec(su.uRgC, b.rc); }
    S.ridge.forEach(([a, h, f, m, k], i) => { su.uRd.value[i].set(a, h, f, m); su.uRdF.value.setComponent(i, k); }); vec(su.uRdC, S.rid);
  }
  let cur = null, job = 0, live = null; const breathe = () => new Promise((ok) => setTimeout(ok, 0));
  const drop = (o) => { if (!o) return; group.remove(o.g); o.g.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); };
  /** 生成一颗星球。seed 不同，石头的摆法就不同（无尽防线每次都换一张地图） */
  async function load(id, seed = 0) {
    const S0 = PLANETS[id], key = id + ":" + seed; if (live && live.key === key) return live; const me = ++job, S = { ...S0, seed: S0.seed + seed * 101 }; const [tr, tg] = await Promise.all([need(S.rock), S.ground ? need(S.ground) : null]); if (me !== job) return null;
    const { list, R, forms, outs, T } = layout(id, S), BG = new Map(), bag = (x, z) => { const k = Math.round(x / 520) * 100 + Math.round(z / 520); let q = BG.get(k); if (!q) BG.set(k, (q = new Bag())); return q; }, rr = (a, b) => a + (b - a) * R(), D = low ? 0.72 : 1; let k = 0, spanTone = 0.5;
    for (const b of list) {
      if (++k % 9 === 0) { await breathe(); if (me !== job) return null; } const tone = R(), big = b.hx + b.hz > 34, det = (b.far ? 0.7 : b.mid ? 0.86 : 1) * D; spanTone = b.span ? spanTone : tone; const B = bag(b.x, b.z);
      if (b.shoal) boulder(B, b, { n: Math.round(26 * D), m: 3, p: 2.3, rough: 0.5, taper: 0.1, tone, skirt: 0.1, wob: 0.1, fq: 0.05 }); else if (b.span) archSpan(B, b, { tone: spanTone }); else if (b.hull) hull(B, b, R); else if (S.style === "column" && b.lo === undefined) columns(B, b, R);
      else if (S.style === "crystal") { boulder(B, { ...b, h: Math.max(4, b.h * 0.16) }, { n: 14, m: 4, rough: 0.3, tone, taper: 0.3 }); const n = b.far ? 4 : 6, r0 = Math.min(b.hx, b.hz); prism(B, b.x, b.z, b.h + 3, r0 * 0.62, rr(-0.06, 0.06), rr(-0.06, 0.06), tone); for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + rr(-0.3, 0.3), [x, z] = at(b, Math.cos(a) * b.hx * 0.55, Math.sin(a) * b.hz * 0.55); prism(B, x, z, b.h * rr(0.28, 0.72), r0 * rr(0.2, 0.38), Math.cos(a - b.rot) * rr(0.1, 0.42), Math.sin(a - b.rot) * rr(0.1, 0.42), rr(tone * 0.6, 0.5 + tone * 0.5)); } }
      else if (S.style === "blade") { slab(B, b, R, { n: 7, m: 3, p: 2.2, lean: 0.16, tone, cut: 0.25, tip: 0.62, slope: 1.1 }); const r0 = Math.min(b.hx, b.hz); for (let i = 0; i < (b.far ? 2 : 4); i++) { const a = R() * 6.28, [x, z] = at(b, Math.cos(a) * b.hx * 0.6, Math.sin(a) * b.hz * 0.6), q = r0 * rr(0.3, 0.5); slab(B, { x, z, hx: q, hz: q * rr(0.7, 1.2), rot: R() * 6, h: b.h * rr(0.3, 0.85) }, R, { n: 5, m: 2, p: 2, lean: 0.35, tone: R(), cut: 0.2, tip: 0.8, slope: 1.4 }); } }
      else if (S.style === "shard") { slab(B, b, R, { n: 8, m: 3, p: 2.6, lean: 0.20, tone, cut: 0.22, tip: 0.42, slope: 0.9 }); const r0 = Math.min(b.hx, b.hz); for (let i = 0; i < (b.far ? 1 : 3); i++) { const a = R() * 6.28, [x, z] = at(b, Math.cos(a) * b.hx * 0.7, Math.sin(a) * b.hz * 0.7), q = r0 * rr(0.35, 0.6); slab(B, { x, z, hx: q, hz: q * rr(0.7, 1.3), rot: R() * 6, h: b.h * rr(0.2, 0.6) }, R, { n: 6, m: 2, p: 2.4, lean: 0.45, tone: R(), cut: 0.25, tip: 0.5, slope: 1.2 }); } }
      else boulder(B, b, { n: Math.round((big ? 30 : 22) * det), m: Math.round(clamp(b.h / 6, 5, 14) * det), notch: S.style === "stack" ? 0.13 : 0, strat: S.rock === "strata" ? 1 : 0, p: S.style === "mesa" ? 5 : 4, taper: S.style === "mesa" ? 0.08 : 0.14, rough: 0.2, tone, skirt: S.style === "stack" ? 0.05 : 0.24 });
    }
    if (S.afloat) for (let i = 0; i < 30; i++) { const a = R() * 6.28, d = rr(260, 1300), y = rr(120, 330), h = rr(14, 60); slab(bag(Math.cos(a) * d, Math.sin(a) * d), { x: Math.cos(a) * d, z: Math.sin(a) * d, hx: rr(16, 62), hz: rr(14, 50), rot: R() * 6, h: y + h, lo: y }, R, { n: 9, m: 3, p: 2.4, lean: 0.2, tone: R(), cut: 0.35, tip: 0.1, slope: 0.35 }); } // 浮在天上的地壳
    await breathe(); if (me !== job) return null; const g = new THREE.Group(), rocks = [...BG.values()].map((B) => { const q = new THREE.Mesh(B.build(), rockM); q.geometry.computeBoundingSphere(); q.receiveShadow = true; g.add(q); return q; });
    // 散石：不参与碰撞，矮过脚踝
    { const q = new THREE.IcosahedronGeometry(1, low ? 0 : 1), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.72 + 0.5 * vn(x * 1.7 + 9, y * 1.7 + 9, z * 1.7 + 9); p.setXYZ(i, x * f, y * f * 0.8, z * f); } q.computeVertexNormals(); q.setAttribute("aux", new THREE.Float32BufferAttribute(new Float32Array(p.count * 4), 4)); const n = low ? 420 : 1100, im = new THREE.InstancedMesh(q, pebM, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(); for (let i = 0; i < n; i++) { const f = forms[Math.floor(R() * forms.length)], a = R() * 6.28, d = i % 3 ? f.r * rr(0.9, 1.35) : 0, s = rr(0.7, 3.2) * (R() < 0.1 ? 1.5 : 1), x = i % 3 ? f.x + Math.cos(a) * d : rr(-OUT, OUT), z = i % 3 ? f.z + Math.sin(a) * d : rr(-OUT, OUT); M.compose(new V(x, -s * 0.15, z), Q.setFromEuler(E.set(R() * 6, R() * 6, R() * 6)), new V(s * rr(0.8, 1.5), s * rr(0.6, 1), s)); im.setMatrixAt(i, M); } im.frustumCulled = false; im.receiveShadow = true; g.add(im); }
    const K = new Kit3(), extra = props(id, K, POI); for (const q of outs) extra.push(...buildOut(q, K, Kit3)); const body = kitMesh(K.P, K.C, propM), glow = kitMesh(K.g, K.gc, glowM); g.add(body, glow);
    let town = null; if (T) { await breathe(); if (me !== job) return null; const q = buildTown(id); townM ||= townMaterial(W, X, { SH, LN, N2, VSW, low }); town = new THREE.Mesh(q.geo, townM); town.receiveShadow = true; town.userData = q; g.add(town); extra.push(...q.cols); }
    let ground = null; if (S.floor !== "water") { const [amp, f] = S.hill, nr = 64, na = low ? 96 : 144, P = [], I = []; P.push(0, -0.12, 0); for (let i = 1; i <= nr; i++) { const r = i < 10 ? i * 52 : 520 + Math.pow((i - 10) / (nr - 10), 1.7) * 3700; for (let j = 0; j < na; j++) { const a = (j / na) * 6.2832, x = Math.cos(a) * r, z = Math.sin(a) * r, q = sm(OUT + 70, 1750, r), u = fbm(x * f + 31, S.seed, z * f + 17), rd = 1 - Math.abs(u * 2 - 1); P.push(x, -0.12 + q * amp * (S.floor === "sand" ? rd ** 2 * 1.5 : u ** 2 * 2.6) * (0.5 + 0.9 * sm(900, 3000, r)), z); } } for (let j = 0; j < na; j++) I.push(0, 1 + ((j + 1) % na), 1 + j); for (let i = 0; i < nr - 1; i++) for (let j = 0; j < na; j++) { const a = 1 + i * na + j, b = 1 + i * na + ((j + 1) % na), c = a + na, d = b + na; I.push(a, b, c, b, d, c); } const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); ground = new THREE.Mesh(q, (gm[S.floor] ||= groundMaterial(W, X, low, S.floor))); ground.frustumCulled = false; ground.receiveShadow = true; g.add(ground); }
    await breathe(); if (me !== job) return null;
    // 从这里到结尾一口气做完，画面不会看到半成品
    const old = live; X.tR.value = tr; X.tG.value = tg; S.rockC.forEach((c, i) => vec([X.uC1, X.uC2, X.uC3][i], c)); if (S.groundC) { vec(X.uG1, S.groundC[0]); vec(X.uG2, S.groundC[1]); } vec(X.uBnc, S.bounce); if (S.hot) vec(X.uHot, S.hot); if (S.cry) { vec(X.uCry, S.cry); vec(X.uCry2, S.cry2); } X.uTop.value = S.topK; X.uWetK.value = S.wet || 0; X.uIcy.value = S.icy || 0; X.uHotK.value = S.hot ? S.hotK || 1 : 0; X.uStrat.value = S.rock === "strata" ? 1 : 0; X.uBr.value = S.style === "shard" ? 1 : 0;
    { const x = aoC.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, AON, AON); const s = AON / 1880; for (const [e, al] of [[15, 0.13], [9, 0.18], [4.5, 0.25], [1.5, 0.4]]) { x.fillStyle = `rgba(255,255,255,${al})`; for (const b of list) { if (b.lo !== undefined) continue; x.save(); x.translate((b.x + 940) * s, (b.z + 940) * s); x.rotate(-b.rot); x.beginPath(); x.ellipse(0, 0, (b.hx * 1.12 + e) * s, (b.hz * 1.12 + e) * s, 0, 0, 7); x.fill(); x.restore(); } if (town) for (const [bx, bz, hx, hz, rot] of town.userData.foot) { x.save(); x.translate((bx + 940) * s, (bz + 940) * s); x.rotate(-rot); x.fillRect((-hx - e) * s, (-hz - e) * s, (hx + e) * 2 * s, (hz + e) * 2 * s); x.restore(); } } aoT.flipY = false; aoT.needsUpdate = true; }
    live = { key, id, S, g, cols: [...list.flatMap((b) => colsOf(b, S.style)), ...extra], sunDir: dir(S.sun), forms, outs, town: T }; if (town) townM.userData.set(town.userData.T, T); group.add(g); drop(old);
    const shade = () => { const o = live.sunDir; shC.position.copy(o).multiplyScalar(1800); shC.up.set(0, 1, 0); shC.lookAt(0, 0, 0); shC.updateMatrixWorld(true); shC.updateProjectionMatrix(); shM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(shC.projectionMatrix).multiply(shC.matrixWorldInverse); const s = new THREE.Scene(); s.overrideMaterial = shMat; for (const o of [...rocks, body, ...(town ? [town] : [])]) { const m = new THREE.Mesh(o.geometry); m.frustumCulled = false; s.add(m); } const rt = renderer.getRenderTarget(), au = renderer.shadowMap.needsUpdate; renderer.setRenderTarget(shT); renderer.clear(true, true, false); renderer.render(s, shC); renderer.setRenderTarget(rt); renderer.shadowMap.needsUpdate = au; }; shade(); live.shade = shade;
    return live;
  }
  /** 换上这颗星球的天空、太阳、海水 */
  function enter() { if (!live) return; cur = live.id; const S = live.S; setSky(S); SUN.copy(live.sunDir); W.uSun.value.copy(SUN); const wu = water.material.uniforms; water.visible = S.floor === "water"; if (S.water) { wu.uDp1.value.set(...S.water[0]); wu.uDp2.value.set(...S.water[1]); } wu.uFloe.value = S.floe || 0; }
  /** 回机库：门外是太空 */
  function space() { if (cur === "space") return; cur = "space"; setSky(SPACE); }
  /** 显卡画面被系统收走又还回来：天空和大地的影子是当场画的，得重画。画完停在太空 */
  function again() { if (live) live.shade(); cur = null; space(); }
  return { group, load, enter, space, again, pano, get live() { return live; }, get land() { return live && live.S.floor !== "water" ? live.S.dust : null; }, rockM, stats: () => live && { tris: live.g.children.reduce((a, m) => a + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1), 0), cols: live.cols.length } };
}
