/* 绛唇 · 材质：外壳（鎏金、大漆、珐琅、玉、青花、掐丝、螺钿、洒金）与膏体（哑光、缎光、亮泽、珠光、碎金） */
import * as THREE from "three";
import { uTime, tex } from "./stage.js";
import { motif, carve } from "./motif.js";
export const METALS = { gold: { n: "鎏金", c: "#F2CE86" }, rose: { n: "玫瑰金", c: "#EDB69C" }, silver: { n: "月银", c: "#E3E3E6" }, gun: { n: "乌金", c: "#7C777E" } };
/** 每种材质的可选颜色：[名字, 底色, 色块一, 色块二] */
export const MATS = {
  metal: { n: "金工", k: 0, d: "整面金属，纹样是刻进去的", t: [["鎏金", "#F2CE86"], ["玫瑰金", "#EDB69C"], ["月银", "#E3E3E6"], ["乌金", "#726D75"]] },
  lacquer: { n: "大漆", k: 1, d: "一层层髹漆，纹样描金", t: [["墨", "#0B090B"], ["朱", "#A5130F"], ["绀", "#0D1C46"], ["黛绿", "#0A2F28"], ["牙白", "#EFE4D2"], ["酒", "#4A0716"]] },
  enamel: { n: "珐琅", k: 2, d: "透明釉色下面透出金属刻纹", t: [["石榴", "#C8102E"], ["宝蓝", "#1238B8"], ["孔雀", "#00776E"], ["烟紫", "#6A3AA6"], ["樱", "#F08AA6"]] },
  nacre: { n: "螺钿", k: 6, d: "漆地嵌贝片，转动时会变色", t: [["墨地", "#0A090C"], ["绀地", "#0B1330"], ["酒地", "#35060F"]] },
  jade: { n: "玉", k: 3, d: "温润透光，纹样是浮雕", t: [["翡翠", "#2FA36B"], ["羊脂", "#EFEBDD"], ["紫罗兰", "#B49AD0"], ["墨玉", "#1C3A32"]] },
  porcelain: { n: "瓷", k: 4, d: "白瓷施釉，手绘纹样", t: [["青花", "#F6F5F1", "#17409A"], ["矾红", "#F8F2EA", "#B5341C"], ["墨彩", "#F5F3EE", "#26262C"]] },
  cloison: { n: "掐丝", k: 5, d: "金丝围出格子，再填釉料", t: [["孔雀蓝地", "#0B7F93"], ["朱地", "#A81B1B"], ["墨地", "#15131A"]] },
  dust: { n: "洒金", k: 7, d: "湿漆上撒金粉，从浓到淡", t: [["墨金", "#0B090B"], ["朱金", "#8E100E"], ["绛紫金", "#33102E"]] },
};
const NOISE = `float n21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } vec3 h3(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(n21(i), n21(i + vec2(1., 0.)), f.x), mix(n21(i + vec2(0., 1.)), n21(i + 1.), f.x), f.y); } float fbm(vec2 p){ return vn(p) * .5 + vn(p * 2.1 + 3.) * .3 + vn(p * 4.3 + 7.) * .2; }
vec3 rainbow(float t){ return .5 + .5 * cos(6.2832 * (t + vec3(0., .33, .62))); }
float flake(vec2 p, float d){ p = mat2(.8, -.6, .6, .8) * p; vec2 i = floor(p); vec3 r = h3(i); vec2 f = fract(p) - .5 - (r.xz - .5) * .55; return step(1. - d * d * .72, r.y) * smoothstep(.34, .22, length(f) * (1. + .5 * r.x)); }
vec3 spark(vec2 q, float n, vec3 v){ vec2 g = q * n, id = floor(g), f = fract(g) - .5; vec3 r = h3(id + n); float d = length(f - (r.xy - .5) * .5), a = .5 + .5 * sin(dot(r.xy * 2. - 1., v.xy * 24.) + r.z * 40.); return vec3(pow(a, 12.) * smoothstep(.45, .1, d), r.xy); }`;
const HEAD = `varying vec2 vP; varying float vS; varying vec3 vTx, vTy, vOV, vOP; uniform sampler2D uM, uTx, uWr; varying float vWY; vec4 wr; uniform float uMode, uHas, uTime, uGlow; uniform vec3 uA, uB, uC; vec4 mk; float lnk, plt, dU, dV, hgt;
${NOISE}
float hAt(vec2 p){ return texture2D(uM, p).b * vS; }
vec3 txt(vec2 p){ vec2 q = vec2((p.x - .5) / .30 + .5, (p.y - .695) / .546 + .5); if (uHas < .5 || q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return vec3(0.); return texture2D(uTx, q).rgb; }`;
/** 外壳材质：m.set(design) 立即生效 */
export function shellMat(an) {
  const u = { uWr: { value: tex("wear.webp", { srgb: false }) }, uM: { value: motif("none") }, uTx: { value: null }, uMode: { value: 0 }, uHas: { value: 0 }, uTime, uGlow: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() } };
  const m = new THREE.MeshPhysicalMaterial({ color: "#fff", metalness: 1, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.15 }); m.userData.u = u;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aS; varying float vWY; varying vec2 vP; varying float vS; varying vec3 vTx, vTy, vOV, vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = uv; vS = aS; vOP = position; vWY = (modelMatrix * vec4(position, 1.)).y; vec3 ta = normalize(cross(vec3(0., 1., 0.), vec3(normal.x, 0., normal.z) + vec3(1e-5))); vTx = normalize(normalMatrix * ta); vTy = normalize(normalMatrix * vec3(0., 1., 0.)); vOV = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz - position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + HEAD)
      .replace("#include <map_fragment>", `wr = texture2D(uWr, vP * vec2(.72, .8) + .13); vec3 tx = txt(vP) * vS; plt = tx.g; mk = texture2D(uM, vP) * vS; mk.rgb *= 1. - plt; lnk = mk.r; float ink = max(tx.r, tx.b); vec3 ov = normalize(vOV); vec2 q = vP * vec2(6.28, 6.9); float glow = 0.;
vec3 col = uA; float met = 1., rgh = .2, bmp = 0.; vec3 emi = vec3(0.);
if (uMode < .5) { float br = vn(vec2(q.x * 3., q.y * 160.)); rgh = .15 + .07 * br + lnk * .22 + ink * .3; col *= (1. - .62 * lnk) * (1. - .10 * mk.g) * (1. - .78 * ink); bmp = -1.; }
else if (uMode < 1.5) { float w = smoothstep(.5, .95, mk.g) * (.55 + .45 * vn(vP * vec2(420., 460.))), fx = max(max(lnk, ink), w * .62); met = fx; rgh = mix(.4, .24, max(lnk, ink)); col = mix(uA * (1. + mk.g * .4), uB * mix(.62, 1., max(lnk, ink)), fx); bmp = .5; }
else if (uMode < 2.5) { float fx = max(lnk, ink); float w = sin(q.x * 26. + sin(q.y * 7.) * 2.2) * .5 + .5; met = 1.; rgh = mix(.26, .2, fx); col = mix(mix(uA * uA, uA, .45 + .55 * w) * (1.25 - .5 * mk.g), uB, fx); glow = w; bmp = .6; }
else if (uMode < 3.5) { float n = fbm(vOP.xy * vec2(1.1, .8) + vOP.z + fbm(vOP.zy * 1.7) * 2.); met = ink; rgh = mix(.30, .24, ink); col = mix(mix(uA * .62, mix(uA, vec3(1.), .30), smoothstep(.25, .8, n)), uB, ink); col *= 1. - .30 * (1. - smoothstep(0., .5, mk.g)) * step(.001, texture2D(uM, vP).b + .5) * (1. - plt) * .6; float fr = 1. - clamp(ov.z * 0. + abs(dot(normalize(vNormal), normalize(vViewPosition))), 0., 1.); emi = col * (.10 + .34 * fr) * (1. - ink); bmp = 1.7; }
else if (uMode < 4.5) { float wash = smoothstep(.1, 1., mk.g) * (.50 + .42 * vn(vP * vec2(120., 130.))); float a = clamp(max(smoothstep(.05, .55, lnk), wash * .9), 0., 1.); met = ink * .0; rgh = .12; col = mix(uA, uC * (1.15 - .55 * lnk), a); col = mix(col, uC, ink); bmp = .12; }
else if (uMode < 5.5) { float fx = max(lnk, ink); float g = mk.g; vec3 pal = g < .06 ? uA : g < .3 ? mix(vec3(.02, .36, .18), vec3(.10, .55, .24), vn(vP * 60.)) : g < .48 ? vec3(.88, .62, .10) : g < .7 ? vec3(.82, .11, .14) : g < .8 ? vec3(.93, .36, .42) : g < .92 ? vec3(.97, .86, .82) : vec3(.95, .72, .18); pal *= .86 + .28 * vn(vP * vec2(300., 330.)); met = fx; rgh = mix(.34, .2, fx); col = mix(mix(pal, uA, plt), uB, fx); bmp = .8; }
else if (uMode < 6.5) { vec2 cid = floor(vP * vec2(46., 50.) + vn(vP * 90.) * 1.2); vec3 r = h3(cid + floor(mk.g * 20.)); float f = dot(ov, vec3(.8, .5, .2)) * 1.3 + r.x * .55 + mk.g * .8 + vn(vP * 22.) * .5; vec3 nac = mix(vec3(.84, .88, .86), rainbow(f), .40); float a = smoothstep(.12, .16, mk.g); met = max(ink, max(lnk * .9, a * .35)); rgh = mix(.36, .2, met); col = mix(uA, nac * (.55 + .45 * r.y), a); col = mix(col, uB, max(lnk * .85, ink)); emi = nac * a * (1. - lnk) * .16; bmp = .25; }
else { float d = smoothstep(.02, .95, 1. - abs(vP.y - .39) * 1.5 + (fbm(q * 1.1) - .5) * .9); vec3 a = spark(q, 17., ov), b = spark(q + 3., 31., ov); float g = flake(q * 21., d) + flake(q * 37. + 9.3, d) + flake(q * 63. + 4.1, d * .9); g = min(g, 1.); float fx = max(max(lnk, ink), g * (1. - plt)); met = fx; rgh = mix(.38, .3, fx); col = mix(uA, uB, fx); emi = uB * (a.x + b.x) * d * 1.1 * (1. - plt) * vS; bmp = .5; }
hgt = bmp; diffuseColor.rgb = col; dU = ink;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(rgh + wr.r * .10 + wr.g * .05, .05, 1.);").replace("#include <metalnessmap_fragment>", "float metalnessFactor = met;")
      .replace("#include <normal_fragment_maps>", `{ vec2 e = vec2(1.9 / 1024., 1.9 / 1120.); float hx = (hAt(vP + vec2(e.x, 0.)) - hAt(vP - vec2(e.x, 0.))) * (1. - plt), hy = (hAt(vP + vec2(0., e.y)) - hAt(vP - vec2(0., e.y))) * (1. - plt); if (uHas > .5) { vec3 a = txt(vP + vec2(e.x, 0.)), b = txt(vP - vec2(e.x, 0.)), c = txt(vP + vec2(0., e.y)), d = txt(vP - vec2(0., e.y)); hx += (max(a.r, a.b) - max(b.r, b.b)) * .6 * vS; hy += (max(c.r, c.b) - max(d.r, d.b)) * .6 * vS; }
if (uMode > 1.5 && uMode < 2.5) { hx += cos(vP.x * 6.28 * 26. + sin(vP.y * 6.9 * 7.) * 2.2) * .22 * (1. - max(lnk, dU)) * vS; } vec3 n0 = normal; normal = normalize(normal - hgt * 1.15 * (hx * normalize(vTx) + hy * normalize(vTy))); }`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += emi + uB * uGlow * dU;")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoatRoughness = clamp(material.clearcoatRoughness + wr.r * .11 + wr.g * .05, .02, 1.);\n#endif")
      .replace("#include <aomap_fragment>", "float ga = mix(.35, 1., smoothstep(-.05, .9, vWY)); reflectedLight.indirectDiffuse *= ga; reflectedLight.indirectSpecular *= mix(.55, 1., smoothstep(-.05, .5, vWY)); reflectedLight.indirectDiffuse += vec3(.012) * wr.b;"); };
  m.customProgramCacheKey = () => "shell";
  m.set = (d, tex) => { const M = MATS[d.mat] || MATS.metal, t = M.t[d.tint] || M.t[0]; u.uMode.value = M.k; u.uA.value.set(t[1]); u.uB.value.set(METALS[d.metal].c); if (M.k === 0) u.uB.value.set(t[1]); u.uC.value.set(t[2] || "#17409A"); u.uM.value = motif(d.pat, an); if (tex !== undefined) { u.uTx.value = tex; u.uHas.value = tex ? 1 : 0; } const cc = [0.02, 1, 1, 0.85, 1, 0.75, 1, 1][M.k]; m.clearcoat = cc; m.clearcoatRoughness = M.k === 3 ? 0.12 : 0.03; m.envMapIntensity = M.k === 0 ? 1.25 : M.k === 4 ? 0.8 : 1.05; };
  return m;
}
export const metalMat = (id = "gold", r = 0.17) => { const m = new THREE.MeshStandardMaterial({ color: METALS[id].c, metalness: 1, roughness: r, envMapIntensity: 1.25 }); return m; };
/* ---------- 膏体 ---------- */
export const FINS = { satin: { n: "缎光", d: "柔柔一层光" }, matte: { n: "哑光", d: "丝绒一样，不反光" }, gloss: { n: "亮泽", d: "水润，高光很亮" }, pearl: { n: "珠光", d: "细闪，会变色" }, fleck: { n: "碎金", d: "膏体里揉进金箔" } };
const FP = { satin: [0.44, 0.22, 0.34, 0, 0.1], matte: [0.8, 0, 0.5, 0, 0.35], gloss: [0.26, 0.85, 0.07, 0, 0], pearl: [0.36, 0.55, 0.2, 1, 0], fleck: [0.36, 0.7, 0.12, 2, 0] };
export function waxMat(an) {
  const u = { uCv: { value: carve("none") }, uFx: { value: 0 }, uV: { value: 0 }, uH: { value: 2.3 }, uSweep: { value: -1 }, uHot: { value: 0 }, uTime, uWr: { value: tex("wear.webp", { srgb: false }) }, uWet: { value: 0 }, uRaw: { value: 0 }, uB: { value: new Float32Array(16) } };
  const m = new THREE.MeshPhysicalMaterial({ color: "#9D2933", metalness: 0, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3, sheen: 0.01, envMapIntensity: 0.9 }); m.userData.u = u;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP, vON, vOV, vXx, vXy;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position; vON = normal; vXx = normalMatrix * vec3(1., 0., 0.); vXy = normalMatrix * vec3(0., 1., 0.); vOV = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz - position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vOP, vON, vOV, vXx, vXy; uniform sampler2D uCv; uniform float uFx, uV, uH, uSweep, uHot, uTime, uWet, uRaw, uB[16]; uniform sampler2D uWr; float wet, raw; float cH, cE; vec4 ww;
${NOISE}
vec2 cuv(vec3 p){ return vec2(p.x / 1.24 + .5, 1. - (uH + .06 - p.y) / 2.17); } float ch(vec2 p){ return texture2D(uCv, p).b; }`)
      .replace("#include <map_fragment>", `ww = texture2D(uWr, vec2(atan(vOP.x, vOP.z) * .14, vOP.y * .23) + vOP.zx * .12 * smoothstep(.5, .9, abs(vON.y))); float front = smoothstep(.02, .35, vON.z); vec2 cu = cuv(vOP); cH = ch(cu) * front; diffuseColor.rgb *= 1. - cH * .22; vec3 ov = normalize(vOV); float ndv = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.); float seam = smoothstep(.012, .004, abs(vOP.z + .002 * sin(vOP.y * 9.))) * smoothstep(.55, .59, abs(vOP.x)); vec3 emi = diffuseColor.rgb * (.03 + .10 * pow(1. - ndv, 2.5) + .07 * smoothstep(uH - .75, uH, vOP.y)); diffuseColor.rgb *= 1. - .10 * ww.r * step(uFx, .5) + .05 * ww.b; float gm = 0.;
{ float b = clamp(vOP.y / uH, 0., 1.) * 15. + (vn(vOP.xz * 5. + vOP.y * 3.) - .5) * 1.6; int i = int(clamp(floor(b), 0., 14.)); float hb = mix(uB[i], uB[i + 1], clamp(b - float(i), 0., 1.)); wet = max(uWet, smoothstep(.25, .85, hb * (.82 + .30 * vON.x))); raw = uRaw * (1. - wet); }
vec2 rq = abs(vON.y) > .3 ? vOP.xz + 3.1 : vec2(atan(vOP.x, vOP.z) * .62, vOP.y); float pit = smoothstep(.80, .93, vn(rq * 38. + 9.)) * smoothstep(.45, .7, vn(rq * 4.3 + 2.)), drag = smoothstep(.62, .95, vn(vec2(rq.x * 1.7 + 3., rq.y * 44.))); { float bl = .42 + .58 * fbm(rq * 3.2 + 6.); vec3 frost = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .5, .2))) * .5 + vec3(.34, .30, .29), .30); diffuseColor.rgb = mix(diffuseColor.rgb, frost, raw * clamp(bl + ww.b * .4 - pit * .5, 0., 1.)); diffuseColor.rgb *= 1. - raw * (pit * .16 + drag * .05); diffuseColor.rgb *= 1. - .06 * wet; }
vec2 sq = abs(vON.y) > .42 ? vOP.xz + 7.3 : vec2(atan(vOP.x, vOP.z) * .6, vOP.y); if (uFx > .5 && uFx < 1.5) { vec3 a = spark(sq, 58., ov), b = spark(sq + 5., 96., ov); vec3 ir = rainbow(a.y + ov.x * .6); emi += (mix(vec3(1.), ir, .55) * a.x * .30 + mix(vec3(1., .92, .9), rainbow(b.z), .4) * b.x * .22); emi += mix(diffuseColor.rgb, vec3(1., .8, .85), .4) * pow(1. - ndv, 2.) * .35; }
if (uFx > 1.5) { vec2 g = sq * 7.; vec2 id = floor(g); vec3 r = h3(id); vec2 f = fract(g) - .5 - (r.xy - .5) * .5; float an = r.z * 6.28; f = mat2(cos(an), -sin(an), sin(an), cos(an)) * f; float w = vn(g * 5.) * .10; gm = step(.45, r.x) * smoothstep(.02, 0., abs(f.x) + abs(f.y) * (1. + r.y * 1.4) - .12 - .16 * r.y + w); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .68, .28), gm); }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(clamp(roughness + ww.r * .10 - ww.g * .08, .1, 1.), .2, wet), .28, gm); roughnessFactor = mix(roughnessFactor, .82, raw * .85);")
      .replace("#include <clearcoat_normal_fragment_begin>", "#ifdef USE_CLEARCOAT\n vec3 clearcoatNormal = normalize(mix(nonPerturbedNormal, normal, .8));\n#endif")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n material.clearcoat = mix(material.clearcoat, 1., wet) * (1. - raw * .95); material.clearcoatRoughness = mix(material.clearcoatRoughness, .11, wet);").replace("#include <metalnessmap_fragment>", "float metalnessFactor = gm;")
      .replace("#include <normal_fragment_maps>", "{ vec2 e = vec2(1.6 / 512., 1.6 / 896.); float hx = (ch(cu + vec2(e.x, 0.)) - ch(cu - vec2(e.x, 0.))) * front, hy = (ch(cu + vec2(0., e.y)) - ch(cu - vec2(0., e.y))) * front; normal = normalize(normal + 1.5 * (hx * vXx + hy * vXy)); if (gm > .3) normal = normalize(normal + (h3(floor(sq * 7.)) - .5) * .7); normal = normalize(normal + (vn(rq * 38. + 9.4) - vn(rq * 38. + 8.6)) * pit * raw * .9 * vXx + drag * raw * .10 * vXy + (vn(rq * 5. + 1.) - .5) * wet * .035 * vXx + (vn(rq * 4. + 8.) - .5) * wet * .035 * vXy + seam * (.5 + 1.1 * raw - .35 * wet) * sign(vOP.z) * normalize(cross(vXx, vXy)) + (vn(sq * 34.) - .5) * .035 * vXx + (vn(sq * 21. + 4.) - .5) * .035 * vXy - ww.g * .05 * vXy); if (!gl_FrontFacing) normal = normalize(vXy); if (uFx < .01 && roughness > .7) normal = normalize(normal + (vn(sq * 90.) - .5) * .05 * vXx); }")
      .replace("#include <emissivemap_fragment>", "float sw = exp(-pow((vOP.y + vOP.x * .5 - uSweep * 4.5 + .8) * 2.6, 2.)); totalEmissiveRadiance += emi + (diffuseColor.rgb * .8 + .12) * sw * step(0., uSweep) + mix(diffuseColor.rgb, vec3(1., .35, .1), .35) * uHot * .55;"); };
  m.customProgramCacheKey = () => "wax";
  m.set = (hex, fin, cv, txt, H) => { const f = FP[fin] || FP.satin; m.color.set(hex); m.roughness = f[0]; m.clearcoat = Math.max(0.02, f[1]); m.clearcoatRoughness = f[2]; u.uFx.value = f[3]; m.sheen = Math.max(0.01, f[4]); m.sheenRoughness = 0.45; m.sheenColor.set(hex).lerp(new THREE.Color("#fff"), 0.25).multiplyScalar(0.5); u.uCv.value = carve(cv, txt, an); if (H) u.uH.value = H; };
  return m;
}
/* ---------- 宝石 ---------- */
export const GEMC = [["白钻", "#FFFFFF"], ["香槟", "#FFD9A0"], ["粉钻", "#FF9DBB"], ["红宝", "#E0142F"], ["蓝宝", "#2C5CFF"], ["祖母绿", "#0FA968"]];
export const gemMat = (env, c) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.95, roughness: 0.02, envMap: env, envMapIntensity: 0.95, flatShading: true, clearcoat: 1, clearcoatRoughness: 0 });
export const pearlMat = (c = "#FFF3EA") => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.8, iridescenceIOR: 1.5, envMapIntensity: 0.9 });
