// 共用：缸体尺寸、全局着色器参数、材质补丁（焦散 / 水草摇曳 / 鱼身摆动）、几何体构建器、噪声
import * as THREE from "three";

export const T = { W: 10, H: 6, D: 5, X0: -5, X1: 5, Z0: -2.5, Z1: 2.5, WATER: 5.55 };

const tCaus = new THREE.TextureLoader().load(new URL("../assets/caus.webp", import.meta.url).href); tCaus.wrapS = tCaus.wrapT = THREE.RepeatWrapping;
const scan = (n, srgb) => { const t = new THREE.TextureLoader().load(new URL(`../assets/${n}.webp`, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return { value: t }; };
export const U = {
  tSand: scan("sandc", 1), tRock: scan("reefc", 1),
  tCaus: { value: tCaus },
  uTime: { value: 0 },
  uCaustK: { value: 1 },
  uCaustCol: { value: new THREE.Color(1, 0.97, 0.88) },
  uSurf: { value: T.WATER },
  uFlow: { value: 1 },
  uAlgae: { value: 0 },
  uAbs: { value: new THREE.Color(0.05, 0.22, 0.28) },
  uAbsK: { value: 0.035 },
  uCaustCol2: { value: new THREE.Color(1, 0.97, 0.88) }, // 主题：第二种焦散颜色（霓虹 / 极光）
  uTrans: { value: new THREE.Color(0, 0, 0) },            // 叶片透光（光从背面穿过来的那部分亮度）
  uGlow: { value: 0 },                                   // 夜光强度 0–1
  uGlowCol: { value: new THREE.Color(0.37, 0.91, 1) },
};

/* ---------------- 随机与噪声 ---------------- */
/** 闭合的身体：轮廓边上只露出一丝背面时别把法线翻过来，否则腹线会冒一串亮点；cond 里的部位都不翻 */
export const solid = (fs, cond = "true") => fs.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing", `( gl_FrontFacing || ${cond} )`));
/** 让每一块连着的壳法线都朝外（按带符号的体积判断），aSol 标出鼓起来的壳（薄片不算），配合 solid 用 */
export function outward(g) {
  const p = g.attributes.position, n = g.attributes.normal, I = g.index, N = p.count, P = new Int32Array(N).map((_, i) => i), f = (i) => { while (P[i] !== i) i = P[i] = P[P[i]]; return i; }, C = new Float64Array(N * 4), W = new Float64Array(N), A = new Float64Array(N), S = new Float32Array(N); for (let i = 0; i < I.count; i += 3) { const a = f(I.getX(i)); P[f(I.getX(i + 1))] = a; P[f(I.getX(i + 2))] = a; }
  for (let i = 0; i < N; i++) { const r = f(i) * 4; C[r] += p.getX(i); C[r + 1] += p.getY(i); C[r + 2] += p.getZ(i); C[r + 3]++; }
  for (let i = 0; i < I.count; i += 3) { const r = f(I.getX(i)), k = C[r * 4 + 3], v = [0, 1, 2].map((j) => { const e = I.getX(i + j); return [p.getX(e) - C[r * 4] / k, p.getY(e) - C[r * 4 + 1] / k, p.getZ(e) - C[r * 4 + 2] / k]; }), [a, b, c] = v; W[r] += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); const d = b.map((x, j) => x - a[j]), e = c.map((x, j) => x - a[j]); A[r] += Math.hypot(d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]) / 2; }
  for (let i = 0; i < I.count; i += 3) if (W[f(I.getX(i))] < 0) { const t = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, t); } for (let i = 0; i < N; i++) if (W[f(i)] < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  for (let i = 0; i < N; i++) { const r = f(i); S[i] = Math.abs(W[r]) / 6 > 0.035 * Math.pow(A[r], 1.5) ? 1 : 0; } g.setAttribute("aSol", new THREE.BufferAttribute(S, 1)); return g;
}
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function h3(x, y, z, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const sm = (t) => t * t * (3 - 2 * t);
export function noise3(x, y, z, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
  const a = h3(xi, yi, zi, s), b = h3(xi, yi + 1, zi, s), c = h3(xi, yi, zi + 1, s), d = h3(xi, yi + 1, zi + 1, s);
  const p = a + (h3(xi + 1, yi, zi, s) - a) * xf, q = b + (h3(xi + 1, yi + 1, zi, s) - b) * xf, u = c + (h3(xi + 1, yi, zi + 1, s) - c) * xf, v = d + (h3(xi + 1, yi + 1, zi + 1, s) - d) * xf;
  const m = p + (q - p) * yf, n = u + (v - u) * yf; return (m + (n - m) * zf) * 2 - 1;
}
export function fbm3(x, y, z, o = 4, s = 0) {
  let a = 0.5, f = 1, v = 0;
  for (let i = 0; i < o; i++) { v += a * noise3(x * f, y * f, z * f, s + i * 17); f *= 2.03; a *= 0.5; }
  return v;
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const _c = new THREE.Color();
/** sRGB 十六进制 → 线性 [r,g,b] */
export function col(hex) { _c.set(hex); return [_c.r, _c.g, _c.b]; }
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

/* ---------------- 几何体构建 ---------------- */
export class Geo {
  constructor() { this.P = []; this.C = []; this.A = []; this.B = []; this.UV = []; this.I = []; this.n = 0; }
  v(x, y, z, c, a = 1, A = 0, B = 0, uu = 0, vv = 0) {
    this.P.push(x, y, z); this.C.push(c[0], c[1], c[2], a); this.A.push(A); this.B.push(B); this.UV.push(uu, vv);
    return this.n++;
  }
  t(a, b, c) { this.I.push(a, b, c); }
  q(a, b, c, d) { this.I.push(a, b, c, a, c, d); }
  /** 参数网格：fn(u,r) → {p:[x,y,z], c:[r,g,b], a, A, B} */
  grid(nu, nr, fn) {
    const s = this.n;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nr; j++) {
      const o = fn(i / nu, j / nr);
      this.v(o.p[0], o.p[1], o.p[2], o.c, o.a ?? 1, o.A ?? 0, o.B ?? 0, o.u ?? 0, o.w ?? 0);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nr; j++) {
      const a = s + i * (nr + 1) + j, b = a + nr + 1;
      this.q(a, b, b + 1, a + 1);
    }
    return s;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.C, 4));
    g.setAttribute("aA", new THREE.Float32BufferAttribute(this.A, 1));
    g.setAttribute("aB", new THREE.Float32BufferAttribute(this.B, 1));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.UV, 2));
    g.setIndex(this.I);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** 细分二十面体（带索引、无接缝），用于石头 */
export function icosphere(detail = 4) {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map((p) => { const l = Math.hypot(...p); return p.map((x) => x / l); });
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let d = 0; d < detail; d++) {
    const cache = new Map(), nf = [];
    const mid = (a, b) => {
      const k = a < b ? a + "_" + b : b + "_" + a;
      if (cache.has(k)) return cache.get(k);
      const p = [(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2];
      const l = Math.hypot(...p); v.push(p.map((x) => x / l));
      cache.set(k, v.length - 1); return v.length - 1;
    };
    for (const [a, b, c] of f) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    f = nf;
  }
  return { v, f };
}

/* ---------------- 材质补丁 ---------------- */
export const CAUST = /* glsl */ `
uniform sampler2D tCaus;
float aqCaust(vec2 p, float t){ // 两层真实折射光斑错开流动，取交叠处
  vec2 w = vec2(sin(p.y * 1.7 + t * 0.6), cos(p.x * 1.9 - t * 0.5)) * 0.05;
  float a = texture2D(tCaus, p * 0.42 + w + t * vec2(0.045, 0.03)).g, b = texture2D(tCaus, p.yx * vec2(-0.37, 0.37) + w - t * vec2(0.035, 0.05)).g;
  float c = min(a, b); return clamp(c * c * 5.2 - 0.18, 0.0, 2.2);
}
float aqH13(vec3 p);
float aqN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(aqH13(i), aqH13(i + vec3(1,0,0)), f.x), mix(aqH13(i + vec3(0,1,0)), aqH13(i + vec3(1,1,0)), f.x), f.y), mix(mix(aqH13(i + vec3(0,0,1)), aqH13(i + vec3(1,0,1)), f.x), mix(aqH13(i + vec3(0,1,1)), aqH13(i + vec3(1,1,1)), f.x), f.y), f.z); }
float aqH13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
`;

/**
 * kind: "static" 普通（焦散）| "sub" 底床（颗粒感）| "decor" 石木（焦散+藻色）| "plant" 水草摇曳 | "fish" 鱼身摆动 + 鳍飘动 + 发光
 */
export function patch(mat, kind, extra) {
  const defs = { static: "", sub: "#define AQ_GRAIN\n", decor: "#define AQ_ALGAE\n#define AQ_GRAIN2\n", plant: "#define AQ_PLANT\n", fish: "#define AQ_FISH\n", eye: "#define AQ_FISH\n#define AQ_EYE\n" }[kind];
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    if (extra) Object.assign(sh.uniforms, extra);
    sh.vertexShader = defs + /* glsl */ `
attribute float aA; attribute float aB;
uniform float uTime; uniform float uFlow;
varying vec3 vCW; varying float vCNy; varying float vB; varying float vA2;
#ifdef AQ_FISH
uniform float uPhase; uniform float uAmp; uniform float uWave; uniform float uTurn; uniform float uFlut; uniform float uFlutK; uniform float uBreath; uniform float uDroop;
#endif
` + sh.vertexShader
      .replace("#include <beginnormal_vertex>", /* glsl */ `#include <beginnormal_vertex>
#ifdef AQ_FISH
  float fs = clamp((0.5 - position.x), 0.0, 1.4);
  float fw = sin(uPhase - fs * uWave);
  float fa = uAmp * (0.035 + fs * fs * 0.95);
  float fd = -uWave * cos(uPhase - fs * uWave) * fa + fw * uAmp * 1.9 * fs + 2.0 * uTurn * fs;
  float fph = atan(fd);
  float fc = cos(fph), fsn = sin(fph);
  objectNormal = vec3(objectNormal.x * fc + objectNormal.z * fsn, objectNormal.y, -objectNormal.x * fsn + objectNormal.z * fc);
#endif`)
      .replace("#include <begin_vertex>", /* glsl */ `#include <begin_vertex>
#ifdef AQ_FISH
  // 鳃盖轻轻开合
  float gill = smoothstep(0.12, 0.17, fs) * smoothstep(0.30, 0.22, fs) * (1.0 - step(0.001, aA));
  transformed.z *= 1.0 + gill * 0.05 * sin(uTime * uBreath);
  transformed.z += fw * fa + uTurn * fs * fs;
  // 鳍：沿鳍条向外传播的波动 + 转弯时的拖曳（模拟弹簧链的二次运动）
  float fr = aB;
  transformed.z += aA * sin(uTime * uFlut - fr * 3.5 + fs * 4.0 + position.y * 7.0) * 0.03 * uFlutK;
  transformed.z += -uTurn * fr * fr * aA * 0.9;
  transformed.y += aA * cos(uTime * uFlut * 0.7 - fr * 3.0 + fs * 3.0) * 0.012 * uFlutK - aA * fr * fr * uDroop;
#endif
#ifdef AQ_PLANT
#ifdef USE_INSTANCING
  vec3 aqo = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#else
  vec3 aqo = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#endif
  float aqph = uTime * 0.8 + aqo.x * 0.7 + aqo.z * 0.5 + position.y * 0.9;
  float aqsw = aA * uFlow;
  transformed.x += (sin(aqph) + 0.35 * sin(aqph * 2.7 + 1.3)) * aqsw * 0.07;
  transformed.z += sin(aqph * 0.63 + 0.7) * aqsw * 0.05;
#endif
  vB = aB; vA2 = aA;`)
      .replace("#include <project_vertex>", /* glsl */ `#include <project_vertex>
  vec4 aqw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  aqw = instanceMatrix * aqw;
#endif
  aqw = modelMatrix * aqw; vCW = aqw.xyz;
  vCNy = normalize(mat3(modelMatrix) * objectNormal).y;`);
    sh.fragmentShader = defs + /* glsl */ `
uniform float uTime; uniform float uCaustK; uniform vec3 uCaustCol; uniform float uSurf; uniform float uAlgae; uniform vec3 uAbs; uniform float uAbsK; uniform vec3 uCaustCol2; uniform vec3 uTrans; uniform float uGlow; uniform vec3 uGlowCol; uniform sampler2D tSand, tRock; float aqDet = 0.3;
varying vec3 vCW; varying float vCNy; varying float vB; varying float vA2;
` + CAUST + sh.fragmentShader
      .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
#ifdef AQ_GRAIN
  { // 沙是扫描的沙；水草泥是一粒粒烧结的小圆球
    vec3 tn = pow(abs(normalize(cross(dFdx(vCW), dFdy(vCW)))), vec3(4.0)); tn /= tn.x + tn.y + tn.z;
    vec3 sd = texture2D(tSand, vCW.zy * 0.45).rgb * tn.x + texture2D(tSand, vCW.xz * 0.45).rgb * tn.y + texture2D(tSand, vCW.xy * 0.45).rgb * tn.z;
    vec2 gq = (tn.y > 0.5 ? vCW.xz : tn.x > tn.z ? vCW.zy : vCW.xy) * 17.0, gi = floor(gq); float gd = 1.0, gh = 0.0;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 c = gi + vec2(float(i), float(j)); float h = aqH13(vec3(c, 3.0)), h2 = aqH13(vec3(c, 7.0)); float d = length(gq - c - 0.2 - 0.6 * vec2(h, h2)) / (0.55 + 0.3 * h); if (d < gd) { gd = d; gh = h2; } }
    float isS = smoothstep(0.10, 0.34, diffuseColor.r), fd = smoothstep(0.85, 0.2, length(fwidth(gq)));
    vec3 soil = diffuseColor.rgb * mix(0.85, (1.35 - 1.15 * gd * gd) * (0.6 + 0.8 * gh), fd);
    diffuseColor.rgb = mix(soil, diffuseColor.rgb * sd * 2.6, isS);
  }
#endif
#ifdef AQ_GRAIN2
  { vec3 tn = pow(abs(normalize(cross(dFdx(vCW), dFdy(vCW)))), vec3(4.0)); tn /= tn.x + tn.y + tn.z;
    float a = dot(texture2D(tRock, vCW.zy * 0.8).rgb * tn.x + texture2D(tRock, vCW.xz * 0.8).rgb * tn.y + texture2D(tRock, vCW.xy * 0.8).rgb * tn.z, vec3(0.333)), b = dot(texture2D(tRock, vCW.zy * 2.3 + 0.3).rgb * tn.x + texture2D(tRock, vCW.xz * 2.3 + 0.3).rgb * tn.y + texture2D(tRock, vCW.xy * 2.3 + 0.3).rgb * tn.z, vec3(0.333));
    aqDet = a * 0.6 + b * 0.4; diffuseColor.rgb *= clamp(0.1 + aqDet * 3.4, 0.25, 1.7); }
#endif
#ifdef AQ_PLANT
  diffuseColor.rgb *= 0.45 + 0.55 * smoothstep(0.0, 0.22, vA2); // 根部互相遮挡，暗一些
  { float n1 = aqN(vCW * 3.1), n2 = aqN(vCW * vec3(17.0, 9.0, 17.0)), n3 = aqN(vCW * vec3(70.0, 34.0, 70.0));
    diffuseColor.rgb *= vec3(0.74, 0.70, 0.60) * (0.66 + 0.4 * n1 + 0.34 * n2 + 0.26 * n3); // 叶脉与新老叶的深浅
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.085, 0.03), smoothstep(0.74, 0.86, n2 * 0.6 + n3 * 0.4) * 0.6); }
#endif
#ifdef AQ_ALGAE
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.20, 0.05), uAlgae * smoothstep(0.25, 0.9, vCNy) * 0.75);
#endif`)
      .replace("#include <normal_fragment_maps>", /* glsl */ `#include <normal_fragment_maps>
#ifdef AQ_GRAIN2
  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1), hs = 0.05; vec3 gr = sign(dt) * (dFdx(aqDet) * hs * r1 + dFdy(aqDet) * hs * r2); normal = normalize(max(abs(dt), 1e-9) * normal - gr); }
#endif`)
      .replace("#include <emissivemap_fragment>", /* glsl */ `#include <emissivemap_fragment>
  {
#ifdef AQ_PLANT
    float aqn = abs(vCNy) * 0.65 + 0.35;
#else
    float aqn = clamp(vCNy * 1.1, 0.0, 1.0); aqn *= aqn;
#ifdef AQ_ALGAE
    aqn *= 0.55;
#endif
#endif
    float aqd = clamp((uSurf - vCW.y) / uSurf, 0.0, 1.0);
    float aqc = aqCaust(vCW.xz * 0.75 + vCW.y * vec2(0.34, 0.42), uTime * 0.5);
    vec3 aqcc = mix(uCaustCol, uCaustCol2, 0.5 + 0.5 * sin(vCW.x * 0.9 + vCW.z * 0.6 + uTime * 0.35));
    totalEmissiveRadiance += aqcc * diffuseColor.rgb * aqc * aqn * uCaustK * 0.42 * (1.0 - 0.5 * aqd) * step(vCW.y, uSurf);
#ifdef AQ_FISH
    {
      // 夜光：轮廓光 + 体色自发光 + 鳍缘微光
      float aqr = clamp(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
      totalEmissiveRadiance += (diffuseColor.rgb * 0.7 + uGlowCol * 0.3) * (aqr * aqr * 0.9 + 0.1 + smoothstep(0.55, 1.0, vB) * 0.45) * uGlow;
    }
#endif
#ifdef AQ_PLANT
    totalEmissiveRadiance += diffuseColor.rgb * uTrans * (0.55 + 0.45 * smoothstep(0.05, 0.6, vA2)); // 叶片透光
    {
      // 夜光：叶尖与上部叶片柔和发亮，像呼吸一样起伏
      float aqt = smoothstep(0.06, 0.5, vA2);
      float aqp = 0.6 + 0.4 * sin(uTime * 1.3 + vCW.x * 2.0 + vCW.z * 1.7);
      totalEmissiveRadiance += (uGlowCol * 0.16 * aqt * aqt + diffuseColor.rgb * (0.55 + 0.5 * uGlowCol)) * aqt * aqp * uGlow * 0.6;
    }
#endif
#ifdef AQ_EYE
    totalEmissiveRadiance += diffuseColor.rgb * vB * 2.5;
#endif
  }`)
      .replace("#include <fog_fragment>", /* glsl */ `#include <fog_fragment>
  // 水的吸收：越深越偏青蓝
  float aqab = clamp((uSurf - vCW.y) * uAbsK, 0.0, 0.35) * step(vCW.y, uSurf + 0.3);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uAbs, aqab);`);
  };
  mat.customProgramCacheKey = () => "aq-" + kind + "3";
  return mat;
}
