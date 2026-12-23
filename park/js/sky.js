/*
 * 天空与时间：跟着本地真实时间走（?t=21 可以指定小时，方便测试）
 * 白天 / 黄昏 / 夜晚的天色、雾、阳光（夜里是月光）、星星、月亮、远山与云。
 */
import * as THREE from "three";
import { DEG, lerp, clamp } from "./util.js";

const K = [
  { h: 0, top: "#070b26", hor: "#24285a", fog: "#1d2148", sun: "#9fb0ff", sunI: 0.55, hs: "#5866a8", hg: "#1b1a2a", hI: 0.75, night: 1, el: 38, az: 200, exp: 1.0 },
  { h: 4.7, top: "#070b26", hor: "#24285a", fog: "#1d2148", sun: "#9fb0ff", sunI: 0.55, hs: "#5866a8", hg: "#1b1a2a", hI: 0.75, night: 1, el: 38, az: 120, exp: 1.0 },
  { h: 6.0, top: "#40609e", hor: "#f4a27c", fog: "#d4a294", sun: "#ffb27a", sunI: 1.3, hs: "#a9b9e2", hg: "#5c4a40", hI: 0.8, night: 0.35, el: 5, az: 105, exp: 1.0 },
  { h: 7.6, top: "#3f86e0", hor: "#c9e4f8", fog: "#c8e0f0", sun: "#ffe9cc", sunI: 2.7, hs: "#c4dcff", hg: "#6d5c48", hI: 0.95, night: 0, el: 32, az: 125, exp: 1.0 },
  { h: 12.5, top: "#2f7de0", hor: "#cfe7fa", fog: "#cfe5f4", sun: "#ffefd9", sunI: 2.9, hs: "#c8e0ff", hg: "#6d5c48", hI: 1.0, night: 0, el: 55, az: 180, exp: 1.0 },
  { h: 16.2, top: "#3a82df", hor: "#d6e6f2", fog: "#d4e2ec", sun: "#ffe8c8", sunI: 2.6, hs: "#c4dcff", hg: "#6d5c48", hI: 0.95, night: 0, el: 30, az: 235, exp: 1.0 },
  { h: 17.6, top: "#5577c8", hor: "#ffc690", fog: "#efbf98", sun: "#ffb366", sunI: 2.1, hs: "#b8c4e8", hg: "#6a4c3c", hI: 0.85, night: 0.08, el: 11, az: 250, exp: 1.0 },
  { h: 18.6, top: "#353c88", hor: "#ff8f6a", fog: "#b97c84", sun: "#ff7a50", sunI: 1.1, hs: "#8f8fc8", hg: "#4a3440", hI: 0.75, night: 0.5, el: 3, az: 262, exp: 1.02 },
  { h: 19.6, top: "#111a4c", hor: "#4f4a8c", fog: "#363a6c", sun: "#a6b4ff", sunI: 0.55, hs: "#6070b4", hg: "#201c30", hI: 0.75, night: 0.92, el: 34, az: 210, exp: 1.0 },
  { h: 24, top: "#070b26", hor: "#24285a", fog: "#1d2148", sun: "#9fb0ff", sunI: 0.55, hs: "#5866a8", hg: "#1b1a2a", hI: 0.75, night: 1, el: 38, az: 200, exp: 1.0 },
];
const COLS = ["top", "hor", "fog", "sun", "hs", "hg"];
const NUMS = ["sunI", "hI", "night", "el", "az", "exp"];

export function hourNow() {
  const m = /[?&]t=(\d+(?:\.\d+)?)/.exec(location.search);
  if (m) return clamp(+m[1], 0, 23.99);
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
}

export function palette(h) {
  let i = 0;
  while (i < K.length - 2 && K[i + 1].h <= h) i++;
  const a = K[i], b = K[i + 1], t = clamp((h - a.h) / (b.h - a.h), 0, 1);
  const p = {};
  for (const k of COLS) p[k] = new THREE.Color(a[k]).lerp(new THREE.Color(b[k]), t);
  for (const k of NUMS) p[k] = lerp(a[k], b[k], t);
  p.bot = p.fog.clone().multiplyScalar(0.8);
  const el = p.el * DEG, az = p.az * DEG;
  // 方位角：0=北(-z)，90=东(+x)
  p.sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
  p.hour = h;
  return p;
}

const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const skyFrag = /* glsl */ `
uniform vec3 uTop, uHor, uBot, uSunDir, uSunCol;
uniform float uNight, uAlpha;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = h > 0.0 ? mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.5)) : mix(uHor, uBot, clamp(-h * 5.0, 0.0, 1.0));
  float sd = max(dot(d, uSunDir), 0.0);
  float day = 1.0 - uNight;
  col += uSunCol * (pow(sd, 900.0) * 6.0 * day + pow(sd, 10.0) * 0.28 * day + pow(sd, 3.0) * 0.06);
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(max(col, vec3(0.0)), uAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/* ---------- 照片天空：四张全景实拍（Poly Haven，CC0），按时间换 ----------
 * 图里存的是 sqrt(亮度/4)，上到天顶、下到地平线下 11°；sun：太阳在图里的横向位置；fog：地平线的颜色 */
const BASE = "park/assets/sky/";
export const SKIES = {
  day: { sun: 0.5951, gain: 1.15, fog: [0.5, 0.56, 0.68] },
  gold: { sun: 0.6119, gain: 1.05, fog: [0.52, 0.49, 0.48] },
  dusk: { sun: 0.6046, gain: 0.72, fog: [0.42, 0.3, 0.3] },
  night: { sun: 0.6007, gain: 0.3, fog: [0.105, 0.125, 0.15] },
};
export function skyKey(h) { return h < 5.4 || h >= 19 ? "night" : h < 6.5 || h >= 17.7 ? "dusk" : h < 8 || h >= 16 ? "gold" : "day"; }
const photoFrag = /* glsl */ `
uniform sampler2D uMap; uniform float uRot, uGain, uSat; uniform vec3 uFog; varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir); float el = asin(clamp(d.y, -1.0, 1.0));
  vec2 uv = vec2(fract(atan(d.z, d.x) / 6.28318530718 + 0.5 + uRot), clamp(1.0 - (1.57079632679 - el) / 3.14159265359 * 1.77777777, 0.004, 0.999));
  vec3 c = texture2D(uMap, uv).rgb; c = c * c * 4.0; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, uSat), vec3(0.0)) * uGain;
  c = mix(uFog, c, smoothstep(-0.015, 0.075, d.y)); c += (hash(gl_FragCoord.xy) - 0.5) / 200.0 * (0.2 + l * uGain);
  gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createSky(scene) {
  const group = new THREE.Group(); group.name = "sky";
  const u = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 }, uAlpha: { value: 1 } };
  // 照片还没到时先用渐变顶着
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({ uniforms: u, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false }));
  dome.renderOrder = -10; dome.frustumCulled = false; group.add(dome);
  const ph = { uMap: { value: null }, uRot: { value: 0 }, uGain: { value: 1 }, uSat: { value: 1.12 }, uFog: { value: new THREE.Color() } };
  const photo = new THREE.Mesh(new THREE.SphereGeometry(880, 48, 24), new THREE.ShaderMaterial({ uniforms: ph, vertexShader: skyVert, fragmentShader: photoFrag, side: THREE.BackSide, depthWrite: false, fog: false }));
  photo.renderOrder = -9; photo.frustumCulled = false; photo.visible = false; group.add(photo); scene.add(group);
  const tl = new THREE.TextureLoader(); let cur = "", want = "", job = null; const api = {
    group, u, ph, photo, onChange: null, ready: () => job || Promise.resolve(),
    fog: (h) => { const k = SKIES[skyKey(h)]; return new THREE.Color(k.fog[0], k.fog[1], k.fog[2]); },
    apply(p) {
      u.uTop.value.copy(p.top); u.uHor.value.copy(p.hor); u.uBot.value.copy(p.bot); u.uSunDir.value.copy(p.sunDir); u.uSunCol.value.copy(p.sun); u.uNight.value = p.night;
      const k = skyKey(p.hour), S = SKIES[k]; ph.uRot.value = S.sun - (Math.atan2(p.sunDir.z, p.sunDir.x) / (Math.PI * 2) + 0.5); ph.uGain.value = S.gain; ph.uFog.value.copy(p.fog);
      if (k !== want) { want = k; job = new Promise((res) => tl.load(BASE + k + ".webp", (t) => { if (want !== k) { t.dispose(); return res(); } t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; const old = ph.uMap.value; ph.uMap.value = t; cur = k; photo.visible = true; dome.visible = false; if (old) old.dispose(); api.onChange && api.onChange(); res(); }, undefined, () => res())); }
    },
    follow(cam) { group.position.copy(cam.position); },
  }; return api;
}

export function mergeSimple(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + g.attributes.position.count) * 3);
    o += g.attributes.position.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

/** 远山（一圈低多边形的山，雾会把它们融进天际） */
export function createHills(scene, mat) {
  // 三层起伏的山脊，一层比一层淡：颜色交给雾
  const nz = (x, k) => Math.sin(x * 3 + k) * 0.5 + Math.sin(x * 7 + k * 2.3) * 0.27 + Math.sin(x * 17 + k * 4.1) * 0.13 + Math.sin(x * 41 + k * 1.7) * 0.055 + Math.sin(x * 97 + k) * 0.022, pos = [], col = [], N = 420;
  for (const [r, h, base, k, c] of [[300, 15, 13, 1.3, [0.030, 0.045, 0.024]], [400, 30, 26, 4.2, [0.045, 0.062, 0.045]], [505, 52, 44, 7.7, [0.06, 0.078, 0.075]]]) {
    const pt = (i, y) => { const a = (i / N) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, H = (i) => { const a = (i % N) / N * Math.PI * 2; return base + h * nz(a, k); };
    for (let i = 0; i < N; i++) { const q = [pt(i, -4), pt(i + 1, -4), pt(i + 1, H(i + 1)), pt(i, H(i))]; for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(...q[j]); const l = 0.8 + 0.35 * Math.sin(i * 1.7) * Math.sin(i * 0.31 + k); col.push(c[0] * l, c[1] * l, c[2] * l); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.renderOrder = -5; scene.add(mesh); if (mat) mat.dispose(); return mesh;
}
