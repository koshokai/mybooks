/* 展厅搭建工具：几何体、线脚、材质。所有几何体直接用世界坐标，按材质合并，减少绘制次数 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const TL = new THREE.TextureLoader(), cache = new Map();
export const tex = (name, { srgb = true, rep = true, aniso = 8 } = {}) => { const k = name + srgb; if (cache.has(k)) return cache.get(k); const t = TL.load(new URL(`../../tex/${name}.webp`, import.meta.url).href); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.userData.keep = true; cache.set(k, t); return t; };
export const texturesReady = () => new Promise((r) => { const t0 = performance.now(), f = () => ([...cache.values()].every((t) => t.image && t.image.complete !== false) || performance.now() - t0 > 6000 ? r() : setTimeout(f, 40)); f(); });
export const canvasTex = (w, h, draw, srgb = true) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/* ---------- 几何体 ---------- */
export function geo(pos, nor, uv, idx, color) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); if (color) g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3)); g.setIndex(idx); return g; }
/** 四边形：o 左下角，a、b 两条边；su、sv 细分；uv 以米为单位 */
export function quad(o, a, b, { su = 1, sv = 1, uvs = 1, n = null, uv01 = false } = {}) {
  const P = [], N = [], U = [], I = [], la = Math.hypot(...a), lb = Math.hypot(...b); n ||= (() => { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c); return c.map((v) => v / l); })();
  for (let j = 0; j <= sv; j++) for (let i = 0; i <= su; i++) { const s = i / su, t = j / sv; P.push(o[0] + a[0] * s + b[0] * t, o[1] + a[1] * s + b[1] * t, o[2] + a[2] * s + b[2] * t); N.push(...n); U.push(uv01 ? s : s * la * uvs, uv01 ? t : t * lb * uvs); }
  const flip = (() => { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; return c[0] * n[0] + c[1] * n[1] + c[2] * n[2] < 0; })();
  for (let j = 0; j < sv; j++) for (let i = 0; i < su; i++) { const k = j * (su + 1) + i, l = k + su + 1; flip ? I.push(k, l, k + 1, k + 1, l, l + 1) : I.push(k, k + 1, l, k + 1, l + 1, l); }
  return geo(P, N, U, I);
}
const TMP = new THREE.Matrix4();
/** 任意朝向的盒子：c 中心，s 尺寸，rot 绕 y 轴角度，bev 倒角 */
export function box(c, s, rot = 0, div = 0.6, bev = 0) {
  const g = []; const [w, h, d] = s, D = (v) => Math.max(1, Math.min(24, Math.round(v / div)));
  if (bev) { const b = bev, sh = new THREE.Shape(); sh.moveTo(-w / 2 + b, -h / 2 + b); sh.lineTo(w / 2 - b, -h / 2 + b); sh.lineTo(w / 2 - b, h / 2 - b); sh.lineTo(-w / 2 + b, h / 2 - b); sh.closePath(); const e = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, steps: 1 }); e.translate(0, 0, -d / 2 + b); const q = toIndexed(e); q.applyMatrix4(TMP.makeRotationY(rot).setPosition(...c)); return q; }
  const x = w / 2, y = h / 2, z = d / 2;
  // 木纹永远顺着长边
  const face = (o, a, b, q) => { const f = quad(o, a, b, q), la = Math.hypot(...a), lb = Math.hypot(...b); if (lb > la) { const t = f.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getY(i), t.getX(i)); } return f; };
  g.push(face([-x, -y, z], [w, 0, 0], [0, h, 0], { su: D(w), sv: D(h) }), face([x, -y, -z], [-w, 0, 0], [0, h, 0], { su: D(w), sv: D(h) }), face([x, -y, z], [0, 0, -d], [0, h, 0], { su: D(d), sv: D(h) }), face([-x, -y, -z], [0, 0, d], [0, h, 0], { su: D(d), sv: D(h) }), face([-x, y, z], [w, 0, 0], [0, 0, -d], { su: D(w), sv: D(d) }), face([-x, -y, -z], [w, 0, 0], [0, 0, d], { su: D(w), sv: D(d) }));
  const m = mergeGeometries(g); m.applyMatrix4(TMP.makeRotationY(rot).setPosition(...c)); return m;
}
export function toIndexed(g) { const q = g.index ? g : (() => { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); return g; })(); for (const k of Object.keys(q.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) q.deleteAttribute(k); q.clearGroups?.(); return q; }
export const put = (g, x = 0, y = 0, z = 0, ry = 0, s = 1) => toIndexed(g).applyMatrix4(TMP.makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z));
/** 旋转体：pts [[半径, 高], ...]，flute 竖向凹槽数 */
export function lathe(pts, x, y, z, seg = 28, flute = 0, dep = 0.05) {
  const g = toIndexed(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg)); if (flute) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), r = Math.hypot(X, Z), a = Math.atan2(X, Z), k = 1 - dep * Math.pow(Math.abs(Math.sin((a * flute) / 2)), 0.7) * (p.getY(i) > pts[0][1] + 0.42 && p.getY(i) < pts[pts.length - 1][1] - 0.45 ? 1 : 0); p.setX(i, X * k); p.setZ(i, Z * k); } g.computeVertexNormals(); }
  g.translate(x, y, z); return g;
}
/** 平滑/折角混合的截面法线：pts [[a, b], ...]，返回每段两端的法线 */
function segNormals(pts, crease = 0.75) {
  const S = []; for (let i = 0; i < pts.length - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy) || 1; S.push([-dy / l, dx / l]); }
  return S.map((n, i) => { const f = (m) => { if (!m || n[0] * m[0] + n[1] * m[1] < crease) return n; const x = n[0] + m[0], y = n[1] + m[1], l = Math.hypot(x, y); return [x / l, y / l]; }; return [f(S[i - 1]), f(S[i + 1])]; });
}
/** 沿一段墙的线脚。w: 墙 {a, u, n, L}；prof: [[离墙距离, 高度], ...] 从下到上；c0/c1 两端斜接系数（1/tan(半角)，0 为平头） */
export function strip(w, s0, s1, prof, c0 = 0, c1 = 0, { div = 0.5, uvs = 1, vN = false } = {}) {
  const P = [], N = [], U = [], I = [], n = Math.max(1, Math.round((s1 - s0) / div)), sn = segNormals(prof); let acc = 0, tot = 0; for (let k = 0; k < prof.length - 1; k++) tot += Math.hypot(prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]);
  for (let k = 0; k < prof.length - 1; k++) { const p = prof[k], q = prof[k + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1]), base = P.length / 3;
    for (let i = 0; i <= n; i++) for (let e = 0; e < 2; e++) { const [d, y] = e ? q : p, nn = sn[k][e], a = s0 + d * c0, b = s1 - d * c1, s = a + ((b - a) * i) / n; P.push(w.a[0] + w.u[0] * s + w.n[0] * d, y, w.a[1] + w.u[1] * s + w.n[1] * d); N.push(-w.n[0] * nn[0], -nn[1], -w.n[1] * nn[0]); const V = acc + (e ? len : 0); U.push(s * uvs, vN ? V / tot : V * uvs); }
    for (let i = 0; i < n; i++) { const j = base + i * 2; I.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); } acc += len; }
  // 统一让法线朝房间内侧
  const g = geo(P, N, U, I); fixWinding(g); return g;
}
function fixWinding(g) { const p = g.attributes.position.array, n = g.attributes.normal.array, I = g.index.array; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], d = (uy * vz - uz * vy) * (n[a] + n[b] + n[c]) + (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2]); if (d < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } } }
/** 矩形边框（画框、护墙板线条、门套）：在局部 xy 平面，中心在原点，w、h 为内口尺寸；prof [[向外距离, 高出距离], ...]；sides 可只做部分边 */
export function rectFrame(w, h, prof, { tile = 0.5, sides = [0, 1, 2, 3], div = 9, vN = true, color = null } = {}) {
  const P = [], N = [], U = [], I = [], C = [], sn = segNormals(prof); let tot = 0; for (let k = 0; k < prof.length - 1; k++) tot += Math.hypot(prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]);
  for (const sd of sides) { const hor = sd % 2 === 0, len = hor ? w : h, oth = hor ? h : w, reps = Math.max(1, Math.round(len / tile)), us = reps / len, sg = sd < 2 ? 1 : -1; let acc = 0; const nn = Math.max(1, Math.round(len / div));
    for (let k = 0; k < prof.length - 1; k++) { const l = Math.hypot(prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]), base = P.length / 3;
      for (let i = 0; i <= nn; i++) for (let e = 0; e < 2; e++) { const [o, z] = prof[k + e], m = sn[k][e], s = (i / nn - 0.5) * (len + 2 * o), t = (oth / 2 + o) * sg; hor ? P.push(s, t, z) : P.push(t, s, z); hor ? N.push(0, m[0] * sg, m[1]) : N.push(m[0] * sg, 0, m[1]); U.push(s * us + 0.5 * reps, vN ? (acc + (e ? l : 0)) / tot : acc + (e ? l : 0)); if (color) C.push(...color); }
      for (let i = 0; i < nn; i++) { const j = base + i * 2; I.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); } acc += l; } }
  const g = geo(P, N, U, I, color ? C : null);
  fixWinding(g); return g;
}
/** 把局部几何体贴到墙上：c 中心（世界坐标），u 墙的右方向，n 墙法线 */
export function onWall(g, c, u, n) { return g.applyMatrix4(TMP.set(u[0], 0, n[0], c[0], 0, 1, 0, c[1], u[1], 0, n[1], c[2], 0, 0, 0, 1)); }

/* ---------- 合批 ---------- */
export class Batch {
  constructor() { this.m = new Map(); }
  add(key, ...gs) { let a = this.m.get(key); if (!a) this.m.set(key, (a = [])); for (const g of gs.flat()) if (g) a.push(g); return this; }
  build(group, mats, lights) {
    for (const [k, gs] of this.m) { const m = mats[k]; if (!m) { console.warn("缺材质", k); continue; } const col = m.vertexColors; for (const g of gs) { if (col && !g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); if (!col && g.attributes.color) g.deleteAttribute("color"); if (g.attributes.aW && !m.userData.lamp) g.deleteAttribute("aW"); if (!g.attributes.aW && m.userData.lamp) g.setAttribute("aW", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); }
      const g = mergeGeometries(gs); if (!g) { console.warn("合并失败", k); continue; } if (m.userData.lit && !(lights.bake && lights.bake(g, k))) lights.paint(g, m.userData.gain || 1); if (lights.dump) lights.dump(g, k, m); gs.forEach((q) => q.dispose()); const o = new THREE.Mesh(g, m); o.name = k; o.matrixAutoUpdate = false; group.add(o); } }
}

/* ---------- 材质 ---------- */
/** 用顶点亮度 aL 照明的标准材质；lamp: 额外的画框射灯高光（顶点属性 aW = 所在墙的法线） */
export function lit(p, { lamp = 0, gain = 1, age = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial(p); m.userData = { lit: true, lamp: !!lamp, gain };
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute vec3 aL; varying vec3 vL;${lamp ? "attribute vec3 aW; varying vec3 vW;" : ""}`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvL = aL;${lamp ? "vW = normalize((viewMatrix * vec4(aW * 0.8 + vec3(0.0, 1.0, 0.0), 0.0)).xyz);" : ""}`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vL;${lamp ? "varying vec3 vW;" : ""}`).replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\nirradiance += vL * PI;")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${lamp ? `{ vec3 lc = vL * ${lamp.toFixed(2)}; float nl = saturate(dot(normal, vW)); vec3 hv = normalize(vW + geometryViewDir); float al = pow(max(material.roughness, .12), 4.0), nh = saturate(dot(normal, hv)), dn = nh * nh * (al - 1.0) + 1.0; reflectedLight.directSpecular += lc * nl * material.specularColor * min(al / (dn * dn), 14.0) * .5; reflectedLight.directDiffuse += lc * nl * material.diffuseColor * .5; }` : ""} reflectedLight.indirectSpecular *= clamp(dot(vL, vec3(.45)) + .5, 0.0, 1.8);`);
    // 旧木料：深浅不匀，常碰到的地方磨得发亮，缝里积灰
    if (age) { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vQ;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvQ = position;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vQ; float gW;\n" + NOISE).replace("#include <map_fragment>", `#include <map_fragment>\n{ vec2 q = vec2(vQ.x + vQ.z, vQ.y); float a = vn(vQ.xz * 1.3 + vQ.y * .8), b = vn(q * vec2(5., 3.5) + 4.), f = vn(q * 46.); gW = smoothstep(.46, .86, b * .75 + f * .3); diffuseColor.rgb *= .66 + .62 * a; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + vec3(.020, .017, .013), gW * ${age.toFixed(2)}); }`).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (.5 - dot(diffuseColor.rgb, vec3(2.4))) * .5 - gW * .16 + (vn(vQ.xz * 6. + vQ.y * 5.) - .5) * .28, .2, .95);"); }
  };
  m.customProgramCacheKey = () => "lit" + lamp + (age ? "a" + age : ""); return m;
}
/** 墙面：光照图 + 花纹（damask 时花纹更亮更滑） */
const NOISE = `float n21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(n21(i), n21(i + vec2(1, 0)), f.x), mix(n21(i + vec2(0, 1)), n21(i + vec2(1, 1)), f.x), f.y); }`;
export function wallMat({ color, map = null, scale = 1, pattern = 0, patColor = "#fff", rough = 0.9, env = 0.35, det = null, detS = 1, detK = 0.5, u = [1, 0] }) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, envMapIntensity: env, lightMapIntensity: Math.PI, dithering: true }); if (map && !pattern) { m.map = map; }
  m.userData = { wall: true }; const U = { uPat: { value: pattern ? map : null }, uPS: { value: scale }, uPC: { value: new THREE.Color(patColor) }, uDet: { value: det }, uDS: { value: detS }, uDK: { value: detK }, uTx: { value: new THREE.Vector3(u[0], 0, u[1]) } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vM;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvM = uv;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vM; uniform sampler2D uPat, uDet; uniform float uPS, uDS, uDK; uniform vec3 uPC, uTx; vec3 gDt;\n" + NOISE).replace("#include <map_fragment>", `#include <map_fragment>\ngDt = texture2D(uDet, vM / uDS).rgb; float age = vn(vM * .7) * .6 + vn(vM * 2.3 + 9.) * .4; diffuseColor.rgb *= .95 + .10 * age; diffuseColor.rgb *= 1. - .06 * smoothstep(.35, .0, vM.y) * vn(vM * vec2(3., 9.));`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n{ vec2 nx = (gDt.xy - .5) * 2.; normal = normalize(normal + (viewMatrix * vec4(uTx * nx.x + vec3(0., 1., 0.) * nx.y, 0.)).xyz * uDK); }`);
    if (pattern) s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\nfloat pt = texture2D(uPat, vM / vec2(uPS, uPS * 1.333)).g; diffuseColor.rgb = mix(diffuseColor.rgb, uPC, pt * (.82 + .3 * vn(vM * 40.)));").replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, " + pattern.toFixed(2) + ", pt);"); };
  m.customProgramCacheKey = () => "wall2" + (pattern ? pattern : "") + !!map; return m;
}
/** 抛光地面：倒影（逐级模糊）+ 两种石材拼花 / 地砖缝 */
export function floorMat({ map, det = null, detK = 0.5, mapB = null, color = "#fff", colorB = "#fff", tile = 0, scale = 1, gloss = 0.5, blur = 2.2, grout = 0.012, mode = 0, refl, env = 0.4, tint = 1 }) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0, envMapIntensity: env, lightMapIntensity: Math.PI, dithering: true });
  const U = (m.userData.U = { uA: { value: map }, uB: { value: mapB || map }, uCB: { value: new THREE.Color(colorB) }, uT: { value: tile }, uS: { value: scale }, uG: { value: gloss }, uBl: { value: blur }, uGr: { value: grout }, tR: { value: refl.texture }, uRM: { value: refl.matrix }, uOn: refl.on, uMode: { value: mode }, uDet: { value: det }, uDK: { value: det ? detK : 0 } });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vM; varying vec4 vR; varying vec3 vWP; uniform mat4 uRM;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvM = uv; vWP = position; vR = uRM * vec4(position, 1.0);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec2 vM; varying vec4 vR; varying vec3 vWP; uniform sampler2D uA, uB, tR, uDet; uniform float uDK; vec3 gD = vec3(.5, .5, .5); vec2 gN = vec2(0.); uniform vec3 uCB; uniform float uT, uS, uG, uBl, uGr, uOn, uMode; float gGr, gRg;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
${NOISE}`)
      .replace("#include <map_fragment>", `vec2 q = vM; gGr = 1.0; vec3 al;
if (uT > 0.0) { vec2 g = q / uT; if (uMode > 1.5) { float row = floor(g.y); g.x = g.x * .5 + .5 * mod(row, 2.0); } vec2 id = floor(g), f = fract(g); float ch = mod(id.x + id.y, 2.0), rr = h21(id); vec2 e = min(f, 1.0 - f) * uT * (uMode > 1.5 ? vec2(2.0, 1.0) : vec2(1.0)); float aa = max(fwidth(q.x), fwidth(q.y)); gGr = smoothstep(uGr * .5 - aa, uGr * .5 + aa, min(e.x, e.y)); gGr = mix(1.0, gGr, clamp(uGr * 2.0 / aa, 0.0, 1.0));
  vec2 qq = q / uS + vec2(rr * 7.3, rr * 3.1); if (rr > .5) qq = qq.yx; vec3 a = texture2D(uA, qq).rgb * diffuse, b = texture2D(uB, qq).rgb * uCB; al = uMode < .5 ? mix(a, b, ch) : a * (.86 + .28 * rr);
  if (uMode > .5 && uMode < 1.5) { vec2 d = abs(fract(q / uT + .5) - .5) * uT; float dm = d.x + d.y; al = mix(b, al, smoothstep(uT * .16 - aa, uT * .16 + aa, dm)); }
  al *= mix(.45, 1.0, gGr); if (uDK > 0.) gD = texture2D(uDet, qq).rgb; } else { al = texture2D(uA, q / uS).rgb * diffuse; if (uDK > 0.) gD = texture2D(uDet, q / uS).rgb; }
gN = (gD.xy - .5) * 2. * uDK; { float age = vn(q * .55) * .55 + vn(q * 1.7 + 3.) * .3 + vn(q * 6. + 7.) * .15; al *= .88 + .24 * age; gD.z = clamp(gD.z + (vn(q * 2.6 + 21.) - .5) * .22, 0., 1.); }
diffuseColor.rgb = al; gRg = dot(al, vec3(.33));`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(gN.x, 0., -gN.y, 0.)).xyz);`)
      .replace("#include <opaque_fragment>", `{ float fr = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 4.0); vec2 ru = vR.xy / vR.w; ru += gN * vec2(.035, .06); float wear = mix(1.25, .55, smoothstep(.2, .85, gD.z)); ru += (vec2(h21(floor(vM * 90.0)), h21(floor(vM * 90.0 + 7.0))) - .5) * .0012;
vec3 rc = vec3(0.0); if (uOn > .5) { float l = uBl + (gD.z - .5) * 1.6; rc = (textureLod(tR, ru, l).rgb * 2.0 + textureLod(tR, ru + vec2(.0, .006), l + .7).rgb + textureLod(tR, ru - vec2(.0, .006), l + .7).rgb) * .25; } else rc = vec3(.05); outgoingLight = outgoingLight * (1.0 - fr * uG * .5) + min(rc, vec3(3.0)) * (uG * (.16 + .84 * fr)) * gGr * wear; }
#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => "floor2"; return m;
}
export const glow = (color, k = 1) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: true }); return m; };

/** 磨砂玻璃：亮度略有深浅，不是一块死白。f 为明暗起伏的疏密 */
export const paperGlow = (color, k, f) => { const m = glow(color, k); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;\n" + NOISE).replace("#include <color_fragment>", `#include <color_fragment>\n{ vec2 q = vP.xz * 1.37 + vP.y * vec2(.9, 1.1); float a = vn(q * ${f.toFixed(2)}) * .7 + vn(q * ${(f * 2.7).toFixed(2)} + 5.) * .3; float fi = vn(vec2(q.x * 90., q.y * 14.)) * vn(vec2(q.y * 80., q.x * 12.) + 9.); diffuseColor.rgb *= (.80 + .28 * a) * (.95 + .10 * fi); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1., .96, .88), .5 * (1. - a)); }`); }; m.customProgramCacheKey = () => "paper" + f; return m; };
/** 和纸：真纸扫描的纤维 + 每张纸厚薄不同 + 背后光线不匀 */
const PAPER = `uniform sampler2D uPaper;
vec3 washi(vec3 p, float big, float lo){ vec3 n = abs(normalize(cross(dFdx(p), dFdy(p)))); vec2 q = n.y > .6 ? p.xz : vec2(p.x + p.z, p.y); float d = texture2D(uPaper, q / .46).r - .5, e = texture2D(uPaper, q.yx / 1.37 + .37).r - .5, a = vn(q * .62 + 3.) * .6 + vn(q * 2.1 + 7.) * .4; float sh = n21(floor(vec2(q.x / .95, q.y / 1.9) + 7.01)); a = mix(1., a, big); float k = (lo + (1.08 - lo) * a) * (1. - .10 * sh * big) * (1. + .42 * d + .26 * e); return k * mix(vec3(1., .93, .80), vec3(1.), clamp(a * .9 + d * .8 + .12, 0., 1.)); }`;
export const washiOn = (m, big = 1, lo = 0.62) => { m.onBeforeCompile = (s) => { s.uniforms.uPaper = { value: tex("paper", { srgb: false }) }; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = (modelMatrix * vec4(position, 1.)).xyz;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;\n" + NOISE + PAPER).replace("#include <color_fragment>", `#include <color_fragment>\ndiffuseColor.rgb *= washi(vP, ${big.toFixed(2)}, ${lo.toFixed(2)});`); }; m.customProgramCacheKey = () => "washi" + big + lo; return m; };
