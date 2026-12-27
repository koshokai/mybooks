// 珊瑚、海葵、活石：程序化生长的形体 + 带水流摆动、焦散、蓝光荧光的材质
import * as THREE from "three";
import { U, Geo, CAUST, rng, noise3, fbm3, icosphere, clamp, lerp, smooth, col, mix } from "./gfx.js";

export const F = { uFluo: { value: 0 }, uDay: { value: 1 }, uSway: { value: 1 } }; // 蓝光荧光、白光强度、水流
/** aA = 摆动权重，aB = 荧光强度；bump：表面细小珊瑚杯 */
export function sea(mat, { key = "s", bump = 0, bscale = 26, trans = 0, pale = null, wet = 0, cupc = 0.5, tri = null, crust = 0, moss = 0, poly = 0, wear = 0 } = {}) {
  const pu = pale || { value: 0 };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, F, { uPale: pu }); if (tri) Object.assign(sh.uniforms, { tTC: { value: tri.c }, tTN: { value: tri.n } });
    sh.vertexShader = "attribute float aA; attribute float aB; uniform float uTime, uSway; varying vec3 vCW; varying float vCNy; varying float vB; varying vec3 vOP;\n" + sh.vertexShader
      .replace("#include <begin_vertex>", `#include <begin_vertex>
      vOP = position; vB = aB;
      vec3 o0 = (modelMatrix * vec4(position, 1.0)).xyz; float ph = uTime * 0.9 + o0.x * 0.9 + o0.z * 1.1 + o0.y * 0.5;
      { vec3 sw = vec3(sin(ph) + 0.4 * sin(ph * 2.3 + position.y * 5.0), 0.25 * sin(ph * 1.7 + position.x * 9.0), 0.7 * cos(ph * 0.8 + position.x * 6.0) + 0.3 * sin(ph * 2.9 + position.z * 11.0)); transformed += sw * aA * 0.09 * uSway; }`)
      .replace("#include <project_vertex>", "#include <project_vertex>\n vec4 aqw = modelMatrix * vec4(transformed, 1.0); vCW = aqw.xyz; vCNy = normalize(mat3(modelMatrix) * objectNormal).y;");
    sh.fragmentShader = "uniform float uTime, uCaustK, uSurf, uFluo, uDay, uPale; uniform vec3 uCaustCol; varying vec3 vCW; varying float vCNy; varying float vB; varying vec3 vOP;\n" + CAUST + `
      float hh3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      vec3 ngrad(vec3 x){ vec3 i = floor(x), w = fract(x); vec3 u = w * w * (3.0 - 2.0 * w), du = 6.0 * w * (1.0 - w); float a = hh3(i), b = hh3(i + vec3(1, 0, 0)), c = hh3(i + vec3(0, 1, 0)), d = hh3(i + vec3(1, 1, 0)), e = hh3(i + vec3(0, 0, 1)), f = hh3(i + vec3(1, 0, 1)), g = hh3(i + vec3(0, 1, 1)), h = hh3(i + vec3(1, 1, 1)); float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = -a + b + c - d + e - f - g + h; return du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y); }
      float cell(vec3 x){ vec3 i = floor(x), f = fract(x); float d = 1.0; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) { vec3 g = vec3(float(a), float(b), float(c)); vec3 r = g + 0.5 + 0.7 * (vec3(hh3(i + g), hh3(i + g + 7.1), hh3(i + g + 13.7)) - 0.5) - f; d = min(d, dot(r, r)); } return sqrt(d); }
      float vn3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hh3(i), hh3(i + vec3(1, 0, 0)), f.x), mix(hh3(i + vec3(0, 1, 0)), hh3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hh3(i + vec3(0, 0, 1)), hh3(i + vec3(1, 0, 1)), f.x), mix(hh3(i + vec3(0, 1, 1)), hh3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float fb3(vec3 x){ return vn3(x) * 0.5 + vn3(x * 2.1 + 3.0) * 0.27 + vn3(x * 4.7 + 7.0) * 0.15 + vn3(x * 11.0) * 0.08; }
      ${tri ? "uniform sampler2D tTC, tTN; vec3 gTW; vec3 gTN;" : ""}
    ` + sh.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
      ${tri ? `{ gTN = normalize(cross(dFdx(vCW), dFdy(vCW))); gTW = pow(abs(gTN), vec3(4.0)); gTW /= gTW.x + gTW.y + gTW.z; vec3 q = vCW * ${tri.s.toFixed(3)}; vec2 w2 = vec2(vn3(vCW * 0.5), vn3(vCW * 0.5 + 9.0)) * 0.12; vec3 a = texture2D(tTC, q.zy).rgb * gTW.x + texture2D(tTC, q.xz + w2).rgb * gTW.y + texture2D(tTC, q.xy).rgb * gTW.z; vec3 b = texture2D(tTC, q.xz * 0.37 + 0.4).rgb; a *= mix(vec3(1.0), b / max(dot(b, vec3(0.333)), 0.05), 0.35) * (0.72 + 0.56 * fb3(vCW * 1.3)); ${tri.g ? `float ag = dot(a, vec3(0.333)); a = mix(a, vec3(${tri.g.join(",")}) * ag, ${(tri.gk ?? 0.8).toFixed(2)});` : ""} diffuseColor.rgb *= a * ${(tri.k || 1).toFixed(2)}; }` : ""}
      ${poly ? `float pc = cell(vOP * ${poly.toFixed(1)}); float pd = smoothstep(0.42, 0.12, pc); { float tv = fb3(vOP * 5.0); diffuseColor.rgb *= (0.62 + 0.5 * pd) * (0.62 + 0.76 * tv); float l = dot(diffuseColor.rgb, vec3(0.333)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.15, 1.0, 0.72), 0.45 * smoothstep(0.45, 0.65, fb3(vOP * 3.0 + 5.0))); diffuseColor.rgb *= 0.45 + 0.55 * smoothstep(-0.05, 0.2, vOP.y); }` : ""}
      ${wear ? `{ vec3 q = vOP * ${wear.toFixed(1)}; float f1 = fb3(q), f2 = fb3(q * 2.7 + 11.0), f3 = fb3(q * 13.0); diffuseColor.rgb *= 0.6 + 0.8 * f3; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.39, 0.34) * (0.6 + 0.8 * f3), smoothstep(0.52, 0.66, f1 + (f3 - 0.5) * 0.4) * 0.75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.10, 0.045) * (0.5 + f3), smoothstep(0.5, 0.64, f2 + (f3 - 0.5) * 0.45) * 0.7 * smoothstep(-0.5, 0.5, vCNy)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.025, 0.02), smoothstep(0.66, 0.74, vn3(q * 9.0)) * 0.7); }` : ""}
      ${crust ? `{ float l = dot(diffuseColor.rgb, vec3(0.333)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.02, 0.98, 0.92), 0.45); float f1 = fb3(vCW * 1.9 + 3.0), f2 = fb3(vCW * 3.1 + 21.0), f3 = fb3(vCW * 13.0);
        float m1 = smoothstep(0.50, 0.58, f1 + (f3 - 0.5) * 0.28), m2 = smoothstep(0.54, 0.62, f2 + (f3 - 0.5) * 0.3), m3 = smoothstep(0.60, 0.68, fb3(vCW * 4.0 + 40.0) + (f3 - 0.5) * 0.3);
        float s = 0.55 + 0.9 * f3; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.085, 0.125) * s * (0.6 + 3.0 * l), m1 * ${(0.8 * crust).toFixed(2)}); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.10, 0.045) * s * (0.6 + 3.0 * l), m2 * ${(0.75 * crust).toFixed(2)} * clamp(vCNy + 0.5, 0.0, 1.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.20, 0.24) * s, m3 * m1 * 0.6); }` : ""}
      ${moss ? `{ float f1 = fb3(vCW * 2.6), f3 = fb3(vCW * 17.0), k = smoothstep(0.47, 0.58, f1 + (f3 - 0.5) * 0.35) * smoothstep(-0.2, 0.5, vCNy) * smoothstep(${moss.toFixed(2)} + 0.7, ${moss.toFixed(2)}, vCW.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.10, 0.022) * (0.4 + 1.3 * f3), k * 0.85); }` : ""}
      ${bump ? `float cc = cell(vOP * ${bscale.toFixed(1)}); float cup = smoothstep(0.5, 0.15, cc); diffuseColor.rgb *= ${(1 - cupc * 0.56).toFixed(3)} + ${cupc.toFixed(3)} * cup; ` : "float cup = 0.0;"}
      ${wet ? "diffuseColor.rgb *= 1.0 - 0.42 * smoothstep(uSurf + 0.42, uSurf + 0.12, vCW.y);" : ""}
      { float g = dot(diffuseColor.rgb, vec3(0.33)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.84, 0.8) * (0.55 + g), uPale * 0.85); }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      ${tri ? `{ vec3 q = vCW * ${tri.s.toFixed(3)}; vec2 w2 = vec2(vn3(vCW * 0.5), vn3(vCW * 0.5 + 9.0)) * 0.12; vec2 nx = texture2D(tTN, q.zy).xy * 2.0 - 1.0, ny = texture2D(tTN, q.xz + w2).xy * 2.0 - 1.0, nz = texture2D(tTN, q.xy).xy * 2.0 - 1.0; vec3 dn = vec3(0.0, nx.y, nx.x) * gTW.x + vec3(ny.x, 0.0, ny.y) * gTW.y + vec3(nz.x, nz.y, 0.0) * gTW.z; normal = normalize(normal + (viewMatrix * vec4(dn, 0.0)).xyz * ${(tri.b ?? 1).toFixed(2)}); }` : ""}
      ${poly ? `{ vec3 gq = vOP * ${(poly * 1.0).toFixed(1)}; float fw = length(fwidth(gq)); vec3 gv = (viewMatrix * vec4(ngrad(gq) + 0.5 * ngrad(gq * 2.7), 0.0)).xyz * 0.55 * clamp(1.6 - fw, 0.0, 1.0); normal = normalize(normal - (gv - dot(gv, normal) * normal)); }` : ""}
      ${wear ? `{ vec3 gq = vOP * ${(wear * 7).toFixed(1)}; float fw = length(fwidth(gq)); vec3 gv = (viewMatrix * vec4(ngrad(gq) + 0.6 * ngrad(gq * 2.9), 0.0)).xyz * 0.4 * clamp(1.6 - fw, 0.0, 1.0); normal = normalize(normal - (gv - dot(gv, normal) * normal)); }` : ""}
      ${bump ? `{ vec3 gq = vOP * ${(bscale * 0.9).toFixed(1)}; float fw = length(fwidth(gq)); vec3 gr = ngrad(gq) + 0.6 * ngrad(gq * 2.3 + 5.0); gr *= ${(bump * bscale * 1.5).toFixed(3)} * clamp(1.5 - fw, 0.0, 1.0); vec3 gv = (viewMatrix * vec4(gr, 0.0)).xyz; normal = normalize(normal - (gv - dot(gv, normal) * normal)); }` : ""}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      { float up = clamp(vCNy * 0.8 + 0.35, 0.0, 1.0); float ca = aqCaust(vCW.xz * 0.85 + vCW.y * vec2(0.42, 0.55), uTime * 0.45);
        totalEmissiveRadiance += uCaustCol * diffuseColor.rgb * ca * up * uCaustK * 0.5 * uDay * step(vCW.y, uSurf);
        float fr = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
        diffuseColor.rgb = max(diffuseColor.rgb, 0.0); vec3 fc = pow(diffuseColor.rgb, vec3(0.75)) * vec3(1.05, 1.15, 1.0);
        totalEmissiveRadiance += fc * vB * (uFluo * 1.25 * (0.55 + 0.6 * fr + 0.5 * cup)) * (1.0 - uPale * 0.9);
        totalEmissiveRadiance += diffuseColor.rgb * ${trans.toFixed(2)} * (0.3 + 0.7 * fr) * uDay; }`);
  };
  mat.customProgramCacheKey = () => "sea-" + key + (tri ? "T" + tri.s + (tri.k || 1) + (tri.b ?? 1) + (tri.g || "") : "") + "p" + poly + "w" + wear + "c" + crust + "m" + moss + "_" + wet + cupc + bump + "_" + bscale + "_" + trans; return mat;
}

/* ---------------- 造型工具 ---------------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z), _x = V(), _y = V(), _d = V();
/** 沿折线放样一根管子。r(s)、c(s,k)、A(s)、B(s) */
export function tube(g, pts, r, c, { sides = 7, A = () => 0, B = () => 0, cap = true, bump = 0, seed = 1 } = {}) {
  const n = pts.length - 1; let nx = null, prev = null; const rings = [];
  for (let i = 0; i <= n; i++) {
    _d.copy(pts[Math.min(n, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
    if (!nx) { nx = Math.abs(_d.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0); } nx = nx.clone().addScaledVector(_d, -nx.dot(_d)).normalize(); _y.crossVectors(_d, nx);
    const s = i / n, R = r(s), ring = [];
    for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); const px = nx.x * ca + _y.x * sa, py = nx.y * ca + _y.y * sa, pz = nx.z * ca + _y.z * sa; const p = pts[i]; const q = R * (1 + (bump ? bump * noise3((p.x + px * R) * 14, (p.y + py * R) * 14, (p.z + pz * R) * 14, seed) : 0)); ring.push(g.v(p.x + px * q, p.y + py * q, p.z + pz * q, c(s, k), 1, A(s), B(s), s, k / sides)); }
    if (prev) for (let k = 0; k < sides; k++) { const k2 = (k + 1) % sides; g.q(prev[k], prev[k2], ring[k2], ring[k]); } prev = ring; rings.push(ring);
  }
  if (cap) { const e = pts[n], R = r(1); _d.copy(pts[n]).sub(pts[n - 1]).normalize(); const t = g.v(e.x + _d.x * R * 0.7, e.y + _d.y * R * 0.7, e.z + _d.z * R * 0.7, c(1, 0), 1, A(1), B(1), 1, 0); for (let k = 0; k < sides; k++) g.t(prev[k], prev[(k + 1) % sides], t); }
  return rings;
}
const L3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* ---------------- 各种珊瑚 ---------------- */
export const CORALS = {
  /** 鹿角珊瑚：向上反复分叉 */
  staghorn(seed, o = {}) {
    const R = rng(seed), g = new Geo(), c0 = col(o.c || "#7a5cff"), c1 = col(o.t || "#e8d8ff"), base = L3(c0, [0.1, 0.08, 0.06], 0.45);
    const grow = (p, d, len, r, lv) => { const pts = [p.clone()], q = p.clone(), dd = d.clone(), n = 5; for (let i = 0; i < n; i++) { dd.x += (R() - 0.5) * 0.24; dd.z += (R() - 0.5) * 0.24; dd.y += 0.09; dd.normalize(); q.addScaledVector(dd, len / n); pts.push(q.clone()); }
      const tip = lv === 0; tube(g, pts, (s) => r * (1 - s * (tip ? 0.5 : 0.25)), (s) => { const k = clamp((4 - lv - 1 + s) / 4, 0, 1); let c = L3(base, c0, k); if (tip) c = L3(c, c1, smooth(0.5, 1, s)); return c; }, { sides: 7, bump: 0.35, seed, B: (s) => (tip ? 0.45 + 0.55 * s : 0.4) });
      if (lv > 0) { const n2 = lv > 1 ? 3 : 2 + (R() < 0.5 ? 1 : 0), a0 = R() * 6.28; for (let i = 0; i < n2; i++) { const a = a0 + (i / n2) * 6.28 + R() * 0.7, sp = 0.5 + R() * 0.45, nd = V(dd.x + Math.cos(a) * sp, dd.y * 0.75 + 0.18, dd.z + Math.sin(a) * sp).normalize(); grow(pts[lv > 1 ? 5 : 3 + Math.floor(R() * 3)], nd, len * (0.72 + R() * 0.2), r * 0.74, lv - 1); } } };
    const n = o.n || 4; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + R(), k = 0.35 + R() * 0.35; grow(V(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05), V(Math.cos(a) * k, 1, Math.sin(a) * k).normalize(), 0.3, 0.05, 3 - (n > 5 ? 1 : 0)); }
    return g.build();
  },
  /** 桌面轴孔珊瑚：平展如伞，密布短枝 */
  table(seed, o = {}) {
    const R = rng(seed), g = new Geo(), c0 = col(o.c || "#2f8f7a"), c1 = col(o.t || "#c8ffe0"), b = L3(c0, [0.09, 0.08, 0.06], 0.5);
    tube(g, [V(0, 0, 0), V(0.02, 0.16, 0), V(0, 0.3, 0.02), V(0, 0.36, 0)], (s) => 0.09 + 0.16 * s * s, () => b, { sides: 12, bump: 0.2, seed });
    for (let i = 0; i < 260; i++) { const r = Math.sqrt((i + 0.5) / 260) * 0.72, a = i * 2.39996, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.85, y = 0.36 + r * r * 0.12 + noise3(x * 4, 0, z * 4, seed) * 0.03, h = 0.075 + R() * 0.06 + (r > 0.62 ? 0.03 : 0), ox = (x / 0.72) * 0.07 * (r > 0.6 ? 1.8 : 1), oz = (z / 0.72) * 0.07 * (r > 0.6 ? 1.8 : 1);
      tube(g, [V(x * 0.96, y - 0.05, z * 0.96), V(x + ox * 0.5, y + h * 0.5, z + oz * 0.5), V(x + ox, y + h, z + oz)], (s) => 0.026 * (1 - s * 0.35), (s) => L3(L3(b, c0, 0.4 + 0.6 * s), c1, smooth(0.6, 1, s) * 0.8), { sides: 5, B: (s) => 0.3 + s * 0.6 }); }
    g.grid(6, 36, (u, v) => { const r = 0.05 + u * 0.68, a = v * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.85; return { p: [x, 0.33 + r * r * 0.12 + 0.02 * Math.sin(a * 9) * u, z], c: b, B: 0.15 }; });
    return g.build();
  },
  /** 脑珊瑚：迷宫一样的沟回 */
  brain(seed, o = {}) {
    const { v, f } = icosphere(5), g = new Geo(), c0 = col(o.c || "#8a5a2a"), c1 = col(o.t || "#5cff9a");
    for (const p of v) { const w = fbm3(p[0] * 1.6, p[1] * 1.6, p[2] * 1.6, 3, seed), w2 = fbm3(p[0] * 2.3 + 5, p[1] * 2.3, p[2] * 2.3, 2, seed + 9); const s = Math.sin((w * 5.5 + w2 * 2) * 6.28), ridge = smooth(-0.35, 0.55, s); const y = Math.max(p[1], -0.25), r = 0.42 * (1 + 0.1 * fbm3(p[0], p[1], p[2], 2, seed + 3)) + ridge * 0.03; g.v(p[0] * r, y * r * 0.82 + 0.05, p[2] * r, L3(c1, c0, smooth(0.15, 0.6, ridge)), 1, 0, (1 - ridge) * 1.0 + 0.12); }
    for (const t of f) g.t(...t); return g.build();
  },
  /** 火炬珊瑚：荧光触手 */
  torch(seed, o = {}) {
    const R = rng(seed), g = new Geo(), c0 = col(o.c || "#2a6a3a"), c1 = col(o.t || "#d8ff6a"), st = [0.16, 0.13, 0.10];
    for (let h = 0; h < (o.heads || 3); h++) { const a = h * 2.2 + R(), r = h ? 0.19 : 0, bx = Math.cos(a) * r, bz = Math.sin(a) * r, by = 0.22 + R() * 0.1;
      tube(g, [V(bx * 0.4, 0, bz * 0.4), V(bx * 0.8, by * 0.5, bz * 0.8), V(bx, by, bz)], (s) => 0.05 + s * 0.05, () => st, { sides: 9, bump: 0.3, seed });
      for (let i = 0; i < 46; i++) { const q = Math.sqrt((i + 0.5) / 46), b = i * 2.4, dx = Math.cos(b) * q, dz = Math.sin(b) * q, L = 0.24 + R() * 0.16, r0 = 0.09; const p0 = V(bx + dx * r0, by, bz + dz * r0), d = V(dx * 1.1, 1 - q * 0.45, dz * 1.1).normalize(); const pts = []; for (let k = 0; k <= 5; k++) { const s = k / 5; pts.push(V(p0.x + d.x * L * s, p0.y + d.y * L * s - q * s * s * 0.06, p0.z + d.z * L * s)); }
        tube(g, pts, (s) => (s > 0.86 ? 0.026 : 0.016 + 0.003 * s), (s) => L3(c0, c1, smooth(0.72, 0.9, s)), { sides: 5, A: (s) => s * s * 0.9, B: (s) => 0.2 + smooth(0.6, 0.9, s) * 1.1 }); } }
    return g.build();
  },
  /** 纽扣珊瑚群 */
  zoa(seed, o = {}) {
    const R = rng(seed), g = new Geo(), pals = (o.pal || [["#a8623a", "#6a5a34", "#7d9a62"], ["#8a5a4a", "#5c4a3c", "#8fa07a"], ["#b08a4a", "#54502f", "#6f8f5e"]]).map((p) => p.map(col));
    for (let i = 0; i < 58; i++) { const r = Math.sqrt((i + 0.5) / 58) * 0.42, a = i * 2.39996 + R() * 0.2, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8, y = 0.06 + (0.42 * 0.42 - r * r) * 0.55, P = pals[(i * 7 + (seed % 5)) % pals.length], rr = 0.034 + R() * 0.014, tilt = 0.7;
      const nx = x / 0.42 * tilt, nz = z / 0.42 * tilt + 0.25, nl = Math.hypot(nx, 1, nz), n = V(nx / nl, 1 / nl, nz / nl), t1 = V(1, 0, 0).addScaledVector(n, -n.x).normalize(), t2 = V().crossVectors(n, t1); const C = V(x, y, z).addScaledVector(n, 0.05);
      tube(g, [V(x * 0.95, y - 0.05, z * 0.95), C], () => rr * 0.55, () => L3(P[1], [0.08, 0.06, 0.05], 0.6), { sides: 6, cap: false });
      const s0 = g.v(C.x, C.y + 0.002, C.z, L3(P[0], [0, 0, 0], 0.3), 1, 0.05, 0.4), RN = [[0.35, P[0], 0.9, 0.004], [0.62, P[1], 0.8, 0.006], [0.8, P[2], 1, 0.0]], M = 18; let prev = null;
      for (const [k, c, b, h] of RN) { const ring = []; for (let m = 0; m < M; m++) { const q = (m / M) * 6.283; const p = C.clone().addScaledVector(t1, Math.cos(q) * rr * k).addScaledVector(t2, Math.sin(q) * rr * k).addScaledVector(n, h); ring.push(g.v(p.x, p.y, p.z, c, 1, 0.05, b)); } for (let m = 0; m < M; m++) { const m2 = (m + 1) % M; if (prev) g.q(prev[m], ring[m], ring[m2], prev[m2]); else g.t(s0, ring[m2], ring[m]); } prev = ring; }
      for (let m = 0; m < M; m++) { const q = (m / M) * 6.283, L = rr * (m % 2 ? 1.75 : 1.5), w = 0.08; const e = C.clone().addScaledVector(t1, Math.cos(q) * L).addScaledVector(t2, Math.sin(q) * L).addScaledVector(n, 0.016), a1 = C.clone().addScaledVector(t1, Math.cos(q - w) * rr * 0.8).addScaledVector(t2, Math.sin(q - w) * rr * 0.8), a2 = C.clone().addScaledVector(t1, Math.cos(q + w) * rr * 0.8).addScaledVector(t2, Math.sin(q + w) * rr * 0.8); const i1 = g.v(a1.x, a1.y, a1.z, P[2], 1, 0.1, 0.9), i2 = g.v(a2.x, a2.y, a2.z, P[2], 1, 0.1, 0.9), i3 = g.v(e.x, e.y, e.z, P[2], 1, 0.35, 1); g.t(i1, i3, i2); } }
    return g.build();
  },
  /** 海扇 */
  fan(seed, o = {}) {
    const R = rng(seed), g = new Geo(), c0 = col(o.c || "#d8357a"), c1 = col(o.t || "#ffd0a0");
    const grow = (x, y, a, len, r, lv) => { const pts = [V(x, y, (R() - 0.5) * 0.02)]; let aa = a, n = 4; for (let i = 0; i < n; i++) { aa += (R() - 0.5) * 0.22; x += Math.sin(aa) * len / n; y += Math.cos(aa) * len / n; pts.push(V(x, y, Math.sin(x * 3) * 0.05 + (R() - 0.5) * 0.015)); }
      tube(g, pts, (s) => Math.max(0.0055, r * (1 - s * 0.25)), (s) => L3(c0, c1, lv === 0 ? s * 0.6 : 0), { sides: 5, A: () => clamp(y * 0.32, 0, 0.5), B: () => 0.45, cap: lv === 0 });
      if (lv > 0) { grow(x, y, aa + 0.24 + R() * 0.2, len * 0.86, r * 0.76, lv - 1); grow(x, y, aa - 0.24 - R() * 0.2, len * 0.86, r * 0.76, lv - 1); if (R() < 0.35) grow(pts[2].x, pts[2].y, aa + (R() < 0.5 ? 0.7 : -0.7), len * 0.7, r * 0.6, lv - 1); } };
    grow(0, 0, 0, 0.2, 0.03, 6); return g.build();
  },
  /** 皮革 / 蘑菇状软珊瑚：波浪边的伞盖，绒毛状珊瑚虫 */
  leather(seed, o = {}) {
    const R = rng(seed), g = new Geo(), c0 = col(o.c || "#c98a5a"), c1 = col(o.t || "#fff0c8");
    tube(g, [V(0, 0, 0), V(0.01, 0.14, 0), V(0, 0.28, 0), V(0, 0.36, 0)], (s) => 0.13 - 0.05 * Math.sin(s * 3) + s * s * 0.1, () => L3(c0, [0.3, 0.2, 0.14], 0.4), { sides: 14, A: (s) => s * 0.12, B: () => 0.2 });
    const H = (r, a) => 0.36 + 0.1 * r - r * r * 0.02 + 0.1 * Math.sin(a * 5 + seed) * r * r * r;
    g.grid(16, 72, (u, v) => { const a = v * Math.PI * 2, r = u * (0.46 + 0.05 * Math.sin(a * 3 + seed)); return { p: [Math.cos(a) * r, H(u, a), Math.sin(a) * r], c: L3(c0, c1, 0.15 + 0.2 * u), A: 0.12 + u * 0.12, B: 0.3 }; });
    g.grid(6, 72, (u, v) => { const a = v * Math.PI * 2, r = (0.1 + u * 0.9) * (0.46 + 0.05 * Math.sin(a * 3 + seed)); return { p: [Math.cos(a) * r, H(0.1 + u * 0.9, a) - 0.05 * (1 - u) - 0.012, Math.sin(a) * r], c: L3(c0, [0.2, 0.12, 0.1], 0.5), A: 0.12 + u * 0.12, B: 0.15 }; });
    for (let i = 0; i < 420; i++) { const u = Math.sqrt((i + 0.5) / 420) * 0.97, a = i * 2.39996, r = u * (0.46 + 0.05 * Math.sin(a * 3 + seed)), x = Math.cos(a) * r, z = Math.sin(a) * r, y = H(u, a), h = 0.045 + R() * 0.03; const b = (k, w) => g.v(x + k[0], y + k[1], z + k[2], w ? c1 : c0, 1, w ? 0.5 : 0.15 + u * 0.12, w ? 0.9 : 0.3); const p1 = b([-0.006, 0, 0]), p2 = b([0.006, 0, 0.003]), p3 = b([0.001 + x * 0.05, h, z * 0.05 + 0.01], 1); g.t(p1, p2, p3); g.t(p2, p1, p3); }
    return g.build();
  },
  /** 蔷薇珊瑚：层层叠叠的薄盘 */
  plate(seed, o = {}) {
    const R = rng(seed), g = new Geo(), c0 = col(o.c || "#b8452a"), c1 = col(o.t || "#ffb46a");
    for (let l = 0; l < 4; l++) { const y0 = 0.05 + l * 0.12, sz = 0.52 - l * 0.09, a0 = R() * 6, cx = (R() - 0.5) * 0.12, cz = (R() - 0.5) * 0.1, sd = seed + l * 7;
      const fn = (u, v, dn) => { const a = a0 + v * 5.4, r = (0.04 + u) * sz * (1 + 0.12 * Math.sin(a * 4 + sd) * u), y = y0 + u * u * 0.13 + 0.03 * Math.sin(a * 7 + sd) * u * u - dn; return { p: [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r], c: dn ? L3(c0, [0.08, 0.05, 0.05], 0.6) : L3(L3(c0, c1, 0.12 + 0.12 * Math.sin(u * 40)), c1, smooth(0.88, 1, u)), B: dn ? 0.1 : 0.35 + smooth(0.85, 1, u) * 0.7 }; };
      g.grid(12, 54, (u, v) => fn(u, v, 0)); g.grid(12, 54, (u, v) => fn(1 - u, v, 0.022 * (1 - (1 - u) * 0.6))); }
    return g.build();
  },
  /** 奶嘴海葵：小丑鱼的家 */
  anemone(seed, o = {}) {
    const R = rng(seed), g = new Geo(), c0 = col(o.c || "#6e5844"), c1 = col(o.t || "#b79a86"), cb = col(o.b || "#7a4a44");
    tube(g, [V(0, -0.08, 0), V(0, 0.08, 0), V(0, 0.18, 0)], (s) => 0.2 + s * 0.12, () => cb, { sides: 18, B: () => 0.2 });
    g.grid(5, 40, (u, v) => { const a = v * 6.2832, r = u * 0.36; return { p: [Math.cos(a) * r, 0.2 - 0.05 * (1 - u) + 0.02 * Math.sin(a * 6) * u, Math.sin(a) * r], c: L3(c0, cb, 0.3), A: 0.05, B: 0.2 }; });
    const N = 150; for (let i = 0; i < N; i++) { const q = Math.sqrt((i + 6) / (N + 6)), a = i * 2.39996, L = 0.3 + 0.24 * q + R() * 0.12, r0 = q * 0.35, dx = Math.cos(a), dz = Math.sin(a), out = 0.25 + q * 1.15, cu = (R() - 0.5) * 2.4, cu2 = (R() - 0.5) * 0.22; const pts = []; for (let k = 0; k <= 8; k++) { const s = k / 8, e = L * s; pts.push(V(dx * (r0 + e * out * 0.62) - dz * cu * s * s * 0.25, 0.2 + e * (1.05 - q * 0.55) - q * q * s * s * 0.1 + cu2 * s * s, dz * (r0 + e * out * 0.62) + dx * cu * s * s * 0.25)); }
      tube(g, pts, (s) => 0.022 - 0.006 * s + 0.015 * Math.exp(-Math.pow((s - 0.84) / 0.09, 2)), (s) => L3(L3(c0, c1, s * 0.4), c1, smooth(0.7, 0.92, s)), { sides: 6, A: (s) => 0.05 + s * s * 1.25, B: (s) => 0.2 + smooth(0.55, 0.95, s) * 0.9 }); }
    return g.build();
  },
};

/** 活石：带孔洞与珊瑚藻的岩块 */
export function liveRock(seed, detail = 5) {
  const { v, f } = icosphere(detail), g = new Geo(), R = rng(seed), sx = 1 + R() * 0.3, sy = 0.75 + R() * 0.2, sz = 0.85 + R() * 0.2;
  const dk = col("#3a3430"), md = col("#7a6a5c"), pk = col("#a8527e"), pu = col("#6a4a8a"), gn = col("#4a6a3a");
  for (const p of v) { const n = fbm3(p[0] * 1.5, p[1] * 1.5, p[2] * 1.5, 4, seed), n2 = Math.abs(fbm3(p[0] * 3.4, p[1] * 3.4, p[2] * 3.4, 3, seed + 5)), hole = smooth(0.34, 0.52, noise3(p[0] * 3.1, p[1] * 3.1, p[2] * 3.1, seed + 11)); const r = 1 + n * 0.42 - n2 * 0.28 - hole * 0.26; const k = fbm3(p[0] * 2.7 + 4, p[1] * 2.7, p[2] * 2.7, 3, seed + 21);
    let c = L3(dk, md, clamp(0.5 + n * 0.9 - n2 * 0.6, 0, 1)); c = L3(c, pk, smooth(0.08, 0.3, k) * 0.75); c = L3(c, pu, smooth(0.1, 0.35, -k) * 0.6); c = L3(c, gn, smooth(0.25, 0.45, noise3(p[0] * 4, p[1] * 4, p[2] * 4, seed + 33)) * 0.5 * (p[1] > 0 ? 1 : 0.2)); c = c.map((q) => q * (1 - hole * 0.75) * (0.55 + 0.45 * smooth(-0.8, 0.4, p[1])));
    g.v(p[0] * r * sx, p[1] * r * sy, p[2] * r * sz, c, 1, 0, smooth(0.1, 0.3, k) * 0.12); }
  for (const t of f) g.t(...t); return g.build();
}
/** 潮间带的礁石：层理、藤壶带、低处的绿藻与褐藻 */
export function shoreRock(seed, detail = 4) {
  const { v, f } = icosphere(detail), g = new Geo(), R = rng(seed), sx = 1.15 + R() * 0.3, sy = 0.8 + R() * 0.25, a = col("#4a4640"), b = col("#9a8c78"), gr = col("#4f7a2a"), br = col("#5a4a1e"), ba = col("#d8d2c0");
  for (const p of v) { const n = fbm3(p[0] * 1.3, p[1] * 1.3, p[2] * 1.3, 4, seed), st = Math.sin((p[1] * 7 + n * 5 + p[0] * 1.5)) * 0.5 + 0.5, cr = Math.abs(fbm3(p[0] * 2.6, p[1] * 3.4, p[2] * 2.6, 3, seed + 3)); const r = 1 + n * 0.5 - cr * 0.3 + st * 0.05; const y = p[1] * r; let c = L3(a, b, clamp(0.45 + n * 0.8 + st * 0.25 - cr, 0, 1)); const k = noise3(p[0] * 5, p[1] * 5, p[2] * 5, seed + 9); c = L3(c, gr, smooth(0.0, 0.4, k + 0.25 - Math.abs(y + 0.05)) * 0.75); c = L3(c, br, smooth(0.1, 0.4, -k) * smooth(0.1, -0.5, y) * 0.8); c = L3(c, ba, smooth(0.35, 0.55, noise3(p[0] * 13, p[1] * 13, p[2] * 13, seed + 17)) * smooth(-0.1, 0.2, y) * smooth(0.75, 0.45, y) * 0.85); c = c.map((q) => q * (0.5 + 0.5 * smooth(-0.9, 0.3, p[1])) * (1 - 0.5 * cr)); g.v(p[0] * r * sx, y * sy, p[2] * r, c); }
  for (const t of f) g.t(...t); return g.build();
}
export const coralMat = (o = {}) => sea(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: o.rough ?? 0.55, clearcoat: o.coat ?? 0.25, clearcoatRoughness: 0.35, side: o.ds ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: 0.5 }), o);
export const C_INFO = {
  staghorn: { bump: 0.012, bscale: 44, poly: 46, rough: 0.8, coat: 0 }, table: { poly: 60, rough: 0.8, coat: 0 }, brain: { bump: 0.006, bscale: 30, poly: 34, rough: 0.6, coat: 0.25 }, torch: { trans: 0.22, coat: 0.35, poly: 14 }, zoa: { trans: 0.1, ds: 1, poly: 22 }, fan: { poly: 60, rough: 0.85, coat: 0 }, leather: { trans: 0.08, ds: 1, poly: 40, rough: 0.8, coat: 0 }, plate: { bump: 0.006, bscale: 50, ds: 0, poly: 44, rough: 0.8, coat: 0 }, anemone: { trans: 0.26, coat: 0.45, poly: 9 },
};
const GC = {};
export const coralGeo = (kind, seed, o = {}) => (GC[kind + seed + (o.c || "")] ||= CORALS[kind](seed, o));
export function makeCoral(kind, seed, o = {}) { const inf = C_INFO[kind], pale = { value: 0 }; const m = new THREE.Mesh(coralGeo(kind, seed, o), coralMat({ ...inf, key: kind, pale })); m.castShadow = m.receiveShadow = true; m.userData = { kind, seed, pale }; return m; }
void lerp; void mix; void _x;
