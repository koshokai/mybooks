// 缸体与环境：房间、灯具、玻璃（含藻类贴图）、水面涟漪、光柱、悬浮微粒、气泡、昼夜灯光
import * as THREE from "three";
import { T, U, CAUST, col, clamp, lerp, smooth } from "./gfx.js";
import { AG, algaeMult } from "./state.js";

/* ---------------- 昼夜关键帧 ---------------- */
const K = {
  night: { sun: 0.16, sunC: "#aebcd6", sky: "#2c3a4c", gnd: "#0c0d10", hemi: 0.5, top: "#0a121a", bot: "#24384a", fog: "#101c26", ck: 0.05, cc: "#a9b8d0", rays: 0.0, exp: 1.0, rim: 0.35, lamp: "#3a4660", lampK: 0.5, n: 1, pc: "#7c8698" },
  dawn: { sun: 1.5, sunC: "#ffb48c", sky: "#ffc7a6", gnd: "#2a2018", hemi: 0.62, top: "#14304c", bot: "#f0c0a0", fog: "#24394a", ck: 0.5, cc: "#ffd2a4", rays: 0.32, exp: 1.0, rim: 0.5, lamp: "#ffc79a", lampK: 1.6, n: 0.35, pc: "#ffd8b8" },
  day: { sun: 3.3, sunC: "#fff7ea", sky: "#dfeaec", gnd: "#3a3122", hemi: 0.8, top: "#4d6a70", bot: "#b9cbc6", fog: "#5a7674", ck: 1.15, cc: "#fff3da", rays: 0.35, exp: 1.05, rim: 0.7, lamp: "#fffaf0", lampK: 1.7, n: 0, pc: "#ffffff" },
  dusk: { sun: 1.5, sunC: "#ff9c6c", sky: "#ffb28f", gnd: "#2a1c18", hemi: 0.58, top: "#1c2448", bot: "#e8a078", fog: "#2a2c42", ck: 0.48, cc: "#ffb68a", rays: 0.3, exp: 1.0, rim: 0.5, lamp: "#ffb27a", lampK: 1.5, n: 0.35, pc: "#ffc8a8" },
};
const KEYS = [[0, "night"], [5.5, "night"], [6.6, "dawn"], [8.4, "day"], [17.3, "day"], [18.8, "dusk"], [20.3, "night"], [24, "night"]];
const cA = new THREE.Color(), cB = new THREE.Color();
function lightAt(h) {
  let i = 0; while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
  const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1];
  const t = smooth(0, 1, (h - h0) / Math.max(0.001, h1 - h0));
  const A = K[a], B = K[b], o = {};
  for (const k in A) {
    if (typeof A[k] === "number") o[k] = lerp(A[k], B[k], t);
    else o[k] = cA.set(A[k]).lerp(cB.set(B[k]), t).clone();
  }
  return o;
}
export function phaseName(h) {
  if (h >= 5.5 && h < 8.4) return "清晨"; if (h >= 8.4 && h < 17.3) return "白天"; if (h >= 17.3 && h < 20.3) return "黄昏"; return "夜晚";
}

/* ---------------- 灯光主题 ---------------- */
export const THEMES = [
  { id: "natural", name: "自然", en: "Natural", sw: "linear-gradient(135deg,#fff3da,#3f7a78)" },
  { id: "deep", name: "深海蓝", en: "Deep Blue", sw: "linear-gradient(135deg,#4a7aff,#020a3a)" },
  { id: "neon", name: "彩灯", en: "Neon", sw: "linear-gradient(135deg,#ff3ad0,#3affe0,#ffd23a)" },
  { id: "aurora", name: "极光", en: "Aurora", sw: "linear-gradient(135deg,#5fffc0,#8a5cff)" },
  { id: "moon", name: "月光", en: "Moonlight", sw: "linear-gradient(135deg,#dfe8ff,#12305a)" },
];
const C = (h) => new THREE.Color(h);
const hsl = (h, s, l) => new THREE.Color().setHSL(((h % 1) + 1) % 1, s, l);
/** 在昼夜灯光的基础上套用主题；返回同一个对象（附加 glow / bloom / dark / aurora 等字段） */
function applyTheme(L, id, t) {
  const aqua = C("#a8ecff"), tint = L.sunC.clone().multiply(aqua); // 光穿过水：红色先被吸收，光柱偏青
  L.rayC = tint.clone(); L.rayC2 = L.sunC.clone().lerp(tint, 0.5); L.cc2 = L.cc.clone();
  L.glow = smooth(0.45, 1, L.n); L.dark = L.n; L.aurora = 0;
  L.bloom = 0.14; L.bloomT = 0.95; L.glow *= 0.12; L.glowC = C("#5fe8ff");
  if (id === "deep") {
    Object.assign(L, { sun: 1.5, hemi: 0.5, ck: 0.95, rays: 0.5, exp: 1.12, rim: 0.6, lampK: 1.6, glow: 0.85, dark: 0.6, bloom: 0.62, bloomT: 0.76 });
    L.sunC = C("#4a66ff"); L.sky = C("#2a48d0"); L.gnd = C("#060818"); L.top = C("#050c2a"); L.bot = C("#1450b8"); L.fog = C("#030c30");
    L.cc = C("#4f86ff"); L.cc2 = C("#8a5cff"); L.rayC = C("#3f6cff"); L.rayC2 = C("#6a4cff"); L.lamp = C("#4060ff"); L.pc = C("#7fa0ff"); L.glowC = C("#40d8ff");
  } else if (id === "neon") {
    const h = t * 0.035, c1 = hsl(h, 1, 0.55), c2 = hsl(h + 0.33, 1, 0.55), c3 = hsl(h + 0.66, 1, 0.5);
    Object.assign(L, { sun: 2.0, hemi: 0.5, ck: 1.25, rays: 0.75, exp: 1.08, rim: 0.7, lampK: 1.9, glow: 0.6, dark: 0.35, bloom: 0.68, bloomT: 0.74 });
    L.sunC = c1.clone().lerp(C("#ffffff"), 0.3); L.sky = c2.clone(); L.gnd = C("#0a0612"); L.top = C("#0a0618"); L.bot = c3.clone().multiplyScalar(0.32); L.fog = c1.clone().multiplyScalar(0.1).add(C("#05050f"));
    L.cc = c2.clone(); L.cc2 = c3.clone(); L.rayC = c1.clone(); L.rayC2 = c2.clone(); L.lamp = c1.clone(); L.pc = c2.clone().lerp(C("#ffffff"), 0.3); L.glowC = c2.clone();
  } else if (id === "aurora") {
    Object.assign(L, { sun: 0.75, hemi: 0.45, ck: 0.45, rays: 0.14, exp: 1.08, rim: 0.5, lampK: 1.1, glow: 0.8, dark: 0.7, bloom: 0.62, bloomT: 0.75, aurora: 1 });
    L.sunC = C("#8fffd8"); L.sky = C("#2a8a7a"); L.gnd = C("#0a0818"); L.top = C("#08182e"); L.bot = C("#14606a"); L.fog = C("#041820");
    L.cc = C("#6fffc0"); L.cc2 = C("#b070ff"); L.rayC = C("#70ffc0"); L.rayC2 = C("#a070ff"); L.lamp = C("#50e0b0"); L.pc = C("#9fffe0"); L.glowC = C("#70ffc8");
  } else if (id === "moon") {
    Object.assign(L, { sun: 0.55, hemi: 0.5, ck: 0.3, rays: 0.24, exp: 1.06, rim: 0.5, lampK: 1.1, glow: 1, dark: 0.88, bloom: 0.52, bloomT: 0.8 });
    L.sunC = C("#c4d4ff"); L.sky = C("#3a4f86"); L.gnd = C("#0a0c14"); L.top = C("#0a1a36"); L.bot = C("#2a5c9a"); L.fog = C("#081830");
    L.cc = C("#bcd0ff"); L.cc2 = C("#9fb8ff"); L.rayC = C("#c8d8ff"); L.rayC2 = C("#a8c0ff"); L.lamp = C("#aebfff"); L.pc = C("#9fb4e8"); L.glowC = C("#7fd0ff");
  }
  if (id !== "natural") { const g = new THREE.Color(); for (const k in L) if (L[k].isColor) { const c = L[k], y = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; c.lerp(g.setRGB(y, y, y), 0.42); } L.bloom = Math.min(L.bloom, 0.25); L.bloomT = 0.9; L.glow *= 0.3; } // 有色灯光也按真实的水族灯来，不发荧光
  return L;
}

/* ---------------- 着色器 ---------------- */
const vsBasic = /* glsl */ `varying vec2 vUv; varying vec3 vW; varying vec3 vN;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

// 缸内世界的近似：背板渐变 + 远处水草剪影；水面与侧玻璃用它来做真实方向的镜面倒影
const TANK = /* glsl */ `uniform vec3 uTop; uniform vec3 uBot;
float stemsAt(float x, float y, float t){
  float s = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i), sx = x * (9.0 + fi * 7.0) + fi * 3.7;
    float h = 0.3 + 0.35 * fract(sin(floor(sx) * 12.9898 + fi) * 43758.5);
    float wv = sin(y * (14.0 + fi * 6.0) + floor(sx) * 2.0 + t * 0.3) * 0.18;
    float w = 0.34 * (1.0 - smoothstep(0.0, h, y) * 0.75);
    s = max(s, smoothstep(w, w * 0.45, abs(fract(sx + wv * y) - 0.5)) * smoothstep(h, h - 0.12, y) * (0.7 - fi * 0.18));
  }
  return s * 0.22;
}
vec3 backAt(float x, float y, float t){
  vec3 c = mix(uBot, uTop, smoothstep(0.08, 0.98, y));
  c *= 1.0 - pow(abs(x - 0.5) * 2.0, 2.4) * 0.3;
  c += uBot * exp(-pow((x - 0.5) * 2.3, 2.0) - pow((y - 0.3) * 2.6, 2.0)) * 0.28;
  vec3 sil = mix(uBot, uTop, 0.6) * vec3(0.42, 0.62, 0.5);
  c = mix(c, sil, stemsAt(x, y, t) * 0.62 * smoothstep(1.0, 0.2, y));
  return max(c, vec3(0.014, 0.022, 0.032));
}
vec3 tankAt(vec3 o, vec3 d, float t){
  float tz = ((d.z < 0.0 ? -2.5 : 2.5) - o.z) / (abs(d.z) < 1e-4 ? 1e-4 : d.z);
  float tx = ((d.x < 0.0 ? -5.0 : 5.0) - o.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x);
  float k = max(0.0, min(tz, tx));
  vec3 p = o + d * k; float y = clamp(p.y / 6.0, 0.0, 1.0);
  vec3 wall = backAt(clamp(p.x / 10.0 + 0.5, 0.0, 1.0), y, t);
  if (tx < tz) wall = backAt(clamp(p.z / 10.0 + 0.5, 0.0, 1.0), y, t) * 0.75;
  if (d.z > 0.0 && tz <= tx) wall = mix(uTop, uBot, 0.2) * 0.35;
  float q = tx < tz ? p.z : p.x;
  float g = 0.02 * sin(q * 3.1) + 0.012 * sin(q * 7.3);
  vec3 floorC = mix(uBot, uTop, 0.55) * vec3(0.20, 0.30, 0.16) * (0.8 + 0.2 * sin(q * 9.0 + p.y * 5.0));
  return mix(wall, floorC, smoothstep(0.42, 0.12, y + g));
}`;

export class Env {
  constructor(scene) {
    this.scene = scene;
    this.ripples = Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, -99, 0));
    this.ripI = 0;
    this.light = lightAt(12);
    this.water = 100;
    this.theme = "natural"; this.cur = null;
    this.buildLights(); this.buildRoom(); this.buildBackPanel(); this.buildGlass(); this.buildSurface(); this.buildRays(); this.buildAurora(); this.buildParticles(); this.buildBubbles();
  }

  buildLights() {
    const s = this.scene;
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.position.set(-2, 12, 3); s.add(this.sun);
    this.hemi = new THREE.HemisphereLight(0xcfeaff, 0x4a3f2a, 0.9); s.add(this.hemi);
    this.rim = new THREE.DirectionalLight(0xbfe4ff, 0.6); this.rim.position.set(1, 3, -8); s.add(this.rim);
    this.front = new THREE.DirectionalLight(0xffffff, 0.25); this.front.position.set(0, 2, 10); s.add(this.front);
  }

  buildRoom() {
    const s = this.scene;
    // 背景墙：被鱼缸映亮的柔光
    this.wallU = { uCol: { value: new THREE.Color() }, uK: { value: 1 } };
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.ShaderMaterial({
      uniforms: this.wallU, depthWrite: false, fog: false,
      vertexShader: vsBasic,
      fragmentShader: /* glsl */ `uniform vec3 uCol; varying vec2 vUv; varying vec3 vW;
        void main(){ vec2 p = vec2(vW.x / 16.0, (vW.y - 3.0) / 10.0); float d = length(p);
          vec3 base = vec3(0.012, 0.016, 0.026);
          vec3 c = base + uCol * (0.30 * exp(-d * d * 2.2) + 0.05 * exp(-d * 0.8));
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    wall.position.set(0, 3, -14); s.add(wall);
    // 柜子
    const wood = new THREE.MeshStandardMaterial({ color: 0x1b1511, roughness: 0.62, metalness: 0.05 }); wood.fog = false;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(T.W + 0.9, 7, T.D + 0.9), wood); cab.position.set(0, -3.62, 0); s.add(cab);
    const topM = new THREE.MeshStandardMaterial({ color: 0x2a211b, roughness: 0.4, metalness: 0.1 }); topM.fog = false;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(T.W + 1.1, 0.24, T.D + 1.1), topM); slab.position.set(0, -0.12, 0); s.add(slab);
    // 柜门缝
    const lineM = new THREE.MeshBasicMaterial({ color: 0x0a0806 }); lineM.fog = false;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 6.4, 0.02), lineM); seam.position.set(0, -3.6, T.D / 2 + 0.46); s.add(seam);
    // 吊灯
    const alu = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.35, metalness: 0.8 }); alu.fog = false;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(T.W - 0.3, 0.14, 1.5), alu); lamp.position.set(0, 7.15, 0.2); s.add(lamp);
    this.lampM = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.lampM.fog = false;
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(T.W - 0.6, 1.25), this.lampM); strip.rotation.x = Math.PI / 2; strip.position.set(0, 7.075, 0.2); s.add(strip);
    const cable = new THREE.MeshBasicMaterial({ color: 0x0c0d10 }); cable.fog = false;
    for (const x of [-3.6, 3.6]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 20, 4), cable); c.position.set(x, 17.2, 0.2); s.add(c); }
  }

  buildBackPanel() {
    this.backU = { uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uTime: U.uTime };
    const m = new THREE.ShaderMaterial({
      uniforms: this.backU, fog: false, vertexShader: vsBasic,
      fragmentShader: TANK + /* glsl */ `uniform float uTime; varying vec2 vUv;
        void main(){ vec3 c = backAt(vUv.x, vUv.y, uTime);
          c *= 0.97 + 0.03 * sin(vUv.x * 9.0 + uTime * 0.2) * sin(vUv.y * 7.0 - uTime * 0.13);
          gl_FragColor = vec4(c, 1.0); }`,
    });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(T.W - 0.02, T.H - 0.02), m);
    p.position.set(0, T.H / 2, T.Z0 - 0.06); this.scene.add(p);
  }

  buildGlass() {
    const s = this.scene;
    // 藻类贴图
    this.algaeCanvas = document.createElement("canvas");
    this.algaeCanvas.width = 256; this.algaeCanvas.height = 154;
    this.algaeCtx = this.algaeCanvas.getContext("2d");
    this.algaeImg = this.algaeCtx.createImageData(256, 154);
    this.algaeNoise = new Float32Array(256 * 154);
    for (let y = 0; y < 154; y++) for (let x = 0; x < 256; x++) {
      const u = x / 24, v = y / 24;
      const n = Math.sin(u * 1.7 + Math.sin(v * 2.3) * 1.5) * Math.cos(v * 1.9 + Math.sin(u * 1.1) * 1.3) * 0.5
        + Math.sin(u * 4.3 + v * 3.1) * Math.sin(v * 5.2 - u * 2.2) * 0.3 + (Math.random() - 0.5) * 0.22;
      this.algaeNoise[y * 256 + x] = n;
    }
    this.algaeTex = new THREE.CanvasTexture(this.algaeCanvas);
    this.algaeTex.colorSpace = THREE.SRGBColorSpace;
    this.glassU = {
      map: { value: this.algaeTex }, uTime: U.uTime, uLight: { value: 1 }, uWipe: { value: -10 }, uWater: { value: T.WATER / T.H }, uRefl: { value: new THREE.Color(0.7, 0.85, 0.95) },
    };
    const glassFrag = (front) => (front ? "" : TANK) + /* glsl */ `uniform sampler2D map; uniform float uTime; uniform float uLight; uniform float uWipe; uniform float uWater; uniform vec3 uRefl;
      varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float fr = pow(1.0 - abs(dot(V, vN)), 3.0);
        float band = smoothstep(0.0, 0.25, vUv.y) * 0.4 + 0.6;
        float streak = smoothstep(0.92, 1.0, sin((vUv.x * 1.6 + vUv.y * 0.9) * 6.28318 * 1.5)) * 0.06;
        float a = fr * 0.38 + 0.018 + streak * 0.5;
        vec3 c = uRefl * (fr * 0.55 + streak) * band * uLight;
        float wl = exp(-pow(abs((vUv.y - uWater) * 900.0), 2.0));
        float wl2 = exp(-pow(abs((vUv.y - uWater + 0.004) * 260.0), 2.0)) * 0.35;
        c += vec3(0.75, 0.9, 1.0) * (wl * 0.8 + wl2) * uLight; a += wl * 0.6 + wl2 * 0.4;
        ${front ? `vec4 al = texture2D(map, vUv);
        vec3 ac = al.rgb * (0.25 + 0.75 * uLight);
        c = mix(c, ac, al.a); a = max(a, al.a);
        float sw = uTime - uWipe; float sweep = exp(-pow(abs((vUv.x + vUv.y * 0.4 - sw * 0.9 + 0.3) * 6.0), 2.0)) * step(0.0, sw) * step(sw, 2.2);
        c += vec3(1.0) * sweep * 0.35 * uLight; a += sweep * 0.2;` : `// 从缸里往侧面看：玻璃内壁像镜子一样映出缸内的水草和水色
        float ins = step(sign(vW.x) * (cameraPosition.x - vW.x), 0.0) * step(vUv.y, uWater);
        if (ins > 0.5) { vec3 N = vec3(-sign(vW.x), 0.0, 0.0); vec3 R = reflect(-V, N);
          R.y += 0.02 * sin(vW.y * 9.0 + vW.z * 4.0 + uTime * 0.6);
          vec3 m = tankAt(vW, R, uTime) * 0.72; c = mix(m, c, 0.12); a = 0.86; }`}
        gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
      }`;
    const mk = (front) => new THREE.ShaderMaterial({ uniforms: front ? this.glassU : { ...this.glassU, uTop: this.backU.uTop, uBot: this.backU.uBot }, transparent: true, depthWrite: false, vertexShader: vsBasic, fragmentShader: glassFrag(front), side: front ? THREE.FrontSide : THREE.DoubleSide });
    const fg = new THREE.Mesh(new THREE.PlaneGeometry(T.W, T.H), mk(true));
    fg.position.set(0, T.H / 2, T.Z1 + 0.012); fg.renderOrder = 10; s.add(fg); this.frontGlass = fg;
    const side = mk(false);
    for (const sx of [-1, 1]) {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(T.D, T.H), side);
      g.rotation.y = sx * Math.PI / 2; g.position.set(sx * (T.X1 + 0.012), T.H / 2, 0); g.renderOrder = 9; s.add(g);
    }
    // 玻璃边（超白玻璃的青绿色断面）
    const edgeM = new THREE.MeshStandardMaterial({ color: 0x7fa198, transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.1, emissive: 0x1c2f2a, emissiveIntensity: 0.25, depthWrite: false });
    edgeM.fog = false;
    const e = 0.04, add = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), edgeM); m.position.set(x, y, z); m.renderOrder = 11; s.add(m); };
    for (const x of [T.X0, T.X1]) for (const z of [T.Z0, T.Z1]) add(e, T.H, e, x, T.H / 2, z);
    for (const y of [0.02, T.H]) { for (const z of [T.Z0, T.Z1]) add(T.W + e, e, e, 0, y, z); for (const x of [T.X0, T.X1]) add(e, e, T.D, x, y, 0); }
    // 底玻璃
    const bm = new THREE.MeshStandardMaterial({ color: 0x0d1612, roughness: 0.3 }); bm.fog = false;
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(T.W + 0.04, 0.05, T.D + 0.04), bm); bottom.position.y = 0.0; s.add(bottom);
    this.drawAlgae(new Array(AG.X * AG.Y).fill(0));
  }

  /** 把藻类网格画到前玻璃贴图上 */
  drawAlgae(grid) {
    const W = 256, H = 154, d = this.algaeImg.data, N = this.algaeNoise;
    for (let y = 0; y < H; y++) {
      const gy = (1 - y / (H - 1)) * (AG.Y - 1), j0 = Math.floor(gy), j1 = Math.min(AG.Y - 1, j0 + 1), fy = gy - j0;
      for (let x = 0; x < W; x++) {
        const gx = (x / (W - 1)) * (AG.X - 1), i0 = Math.floor(gx), i1 = Math.min(AG.X - 1, i0 + 1), fx = gx - i0;
        const a = (grid[j0 * AG.X + i0] * (1 - fx) + grid[j0 * AG.X + i1] * fx) * (1 - fy) + (grid[j1 * AG.X + i0] * (1 - fx) + grid[j1 * AG.X + i1] * fx) * fy;
        const n = N[y * W + x];
        const v = clamp((a * 1.25 + n * 0.55 - 0.32) * 2.2, 0, 1) * Math.min(1, a * 3);
        const k = (y * W + x) * 4;
        d[k] = 70 + n * 40; d[k + 1] = 118 + n * 30 - v * 12; d[k + 2] = 46 + n * 10; d[k + 3] = v * 205;
      }
    }
    this.algaeCtx.putImageData(this.algaeImg, 0, 0);
    this.algaeTex.needsUpdate = true;
  }

  buildSurface() {
    const g = new THREE.PlaneGeometry(T.W, T.D, 80, 40); g.rotateX(-Math.PI / 2);
    this.surfU = { tCaus: U.tCaus,
      uTime: U.uTime, uRip: { value: this.ripples }, uSky: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uK: { value: 1 }, uTop: this.backU.uTop, uBot: this.backU.uBot,
    };
    const H = /* glsl */ `uniform float uTime; uniform vec4 uRip[10];
      float H(vec2 p){
        float h = 0.012 * sin(p.x * 2.1 + uTime * 1.3) + 0.010 * sin(p.y * 2.7 - uTime * 1.1) + 0.006 * sin((p.x + p.y) * 4.3 + uTime * 2.1) + 0.004 * sin((p.x * 1.7 - p.y) * 7.0 - uTime * 2.7);
        for (int i = 0; i < 10; i++) { vec4 r = uRip[i]; float age = uTime - r.z;
          if (age > 0.0 && age < 4.0) { float d = length(p - r.xy); float f = age * 1.5; h += r.w * 0.05 * sin((d - f) * 10.0) * exp(-abs(d - f) * 2.2) * exp(-age * 0.95); } }
        return h; }`;
    const m = new THREE.ShaderMaterial({
      uniforms: this.surfU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: H + /* glsl */ `varying vec3 vW; void main(){ vec3 p = position; vec4 w = modelMatrix * vec4(p, 1.0); w.y += H(w.xz); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: H + TANK + CAUST + /* glsl */ `uniform vec3 uSky; uniform vec3 uDeep; uniform vec3 uSun; uniform float uK; varying vec3 vW;
        void main(){
          float e = 0.03; vec2 q = vW.xz;
          vec3 n = normalize(vec3(-(H(q + vec2(e, 0.0)) - H(q - vec2(e, 0.0))) / (2.0 * e) * 2.2, 1.0, -(H(q + vec2(0.0, e)) - H(q - vec2(0.0, e))) / (2.0 * e) * 2.2));
          vec3 V = normalize(cameraPosition - vW);
          bool below = cameraPosition.y < vW.y;
          vec3 c; float a;
          vec3 L = normalize(vec3(-0.2, 1.0, 0.25));
          if (below) {
            n = -n; float ndv = max(dot(n, V), 0.0);
            float win = smoothstep(0.62, 0.72, ndv);
            // 全反射：水面从下往上看是一面晃动的镜子，映出缸内景色；近处上方是透亮的天窗
            vec3 nn = normalize(vec3(n.x, n.y * 1.6, n.z));
            vec3 mirror = tankAt(vW, reflect(-V, nn), uTime) * 1.05 + uSky * 0.05;
            c = mix(mirror, uSky * 1.25, win);
            vec3 Rt = refract(-V, n, 1.33);
            float sp = pow(max(dot(normalize(Rt + vec3(0.0001)), L), 0.0), 60.0) * win;
            // 波光：远处自动淡出，避免闪烁噪点
            vec2 fw = fwidth(q); float aa = clamp(1.25 - max(fw.x, fw.y) * 9.0, 0.0, 1.0);
            float ca = aqCaust(q * vec2(0.42, 0.42), uTime * 0.42);
            c += uSun * sp * 1.2 + uSun * (ca * 0.55 * aa + 0.05) * (1.0 - win * 0.6);
            a = mix(0.94, 0.45, win) * uK;
          } else {
            float ndv = max(dot(n, V), 0.0); float fr = 0.03 + 0.97 * pow(1.0 - ndv, 5.0);
            vec3 R = reflect(-V, n);
            float sp = pow(max(dot(R, L), 0.0), 220.0);
            c = uSky * fr * 1.2 + uSun * sp * 3.0; a = clamp(0.12 + fr * 0.7 + sp, 0.0, 1.0) * uK;
          }
          gl_FragColor = vec4(c, a);
        }`,
    });
    const s = new THREE.Mesh(g, m); s.position.y = T.WATER; s.renderOrder = 5; this.scene.add(s); this.surface = s;
  }

  ripple(x, z, amp = 1) {
    const r = this.ripples[this.ripI++ % this.ripples.length];
    r.set(x, z, U.uTime.value, amp);
  }

  buildRays() {
    this.rays = [];
    this.rayU = { uK: { value: 1 }, uCol: { value: new THREE.Color() }, uCol2: { value: new THREE.Color() } };
    const geo = new THREE.PlaneGeometry(1, 1, 1, 1); geo.translate(0, -0.5, 0);
    const specs = [[-3.2, -1.2, 2.6], [-1.0, 0.4, 1.8], [0.9, -1.8, 3.2], [2.8, -0.4, 2.2], [4.0, 1.0, 1.6], [-4.1, 0.9, 1.4], [0.2, 1.6, 1.6]];
    specs.forEach(([x, z, w], i) => {
      const m = new THREE.ShaderMaterial({
        uniforms: { ...this.rayU, uTime: U.uTime, uSeed: { value: i * 3.7 + 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `uniform float uK; uniform vec3 uCol; uniform vec3 uCol2; uniform float uTime; uniform float uSeed; varying vec2 vUv;
          void main(){ float y = max(vUv.y, 0.0), x = vUv.x + (1.0 - y) * 0.05 * sin(uSeed);
            float s = pow(0.5 + 0.5 * sin(x * 7.0 + uSeed + uTime * 0.11), 3.0) * 0.8
              + pow(0.5 + 0.5 * sin(x * 17.0 + uSeed * 2.1 - uTime * 0.19), 4.0) * 0.55
              + pow(0.5 + 0.5 * sin(x * 31.0 - uSeed * 1.3 + uTime * 0.27), 6.0) * 0.3;
            s *= smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
            float breathe = 0.6 + 0.4 * sin(uTime * 0.31 + uSeed * 1.7);
            float a = s * smoothstep(0.0, 0.5, y) * (0.25 + 0.75 * y * y) * uK * breathe * 0.2;
            vec3 rc = mix(uCol, uCol2, 0.5 + 0.5 * sin(uSeed * 2.3 + uTime * 0.2));
            gl_FragColor = vec4(rc * a, 1.0); }`,
      });
      const p = new THREE.Mesh(geo, m);
      p.scale.set(w, T.WATER - 0.2, 1); p.position.set(x, T.WATER, z); p.rotation.z = -0.22; p.renderOrder = 2;
      this.scene.add(p); this.rays.push(p);
    });
  }

  /** 极光：几道在水里缓缓流动的绿紫色光幕 */
  buildAurora() {
    this.auroraU = { uK: { value: 0 }, uTime: U.uTime };
    this.aurora = [];
    const geo = new THREE.PlaneGeometry(T.W - 0.3, T.WATER - 0.4, 1, 1);
    [[-1.7, 0.0], [-0.3, 2.1], [1.2, 4.4]].forEach(([z, seed]) => {
      const m = new THREE.ShaderMaterial({
        uniforms: { ...this.auroraU, uSeed: { value: seed } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `uniform float uK; uniform float uTime; uniform float uSeed; varying vec2 vUv;
          void main(){ float x = vUv.x * 3.0 + uSeed; float y = vUv.y;
            float w = sin(x * 1.7 + uTime * 0.22 + sin(y * 2.0 + uTime * 0.17) * 0.8) + 0.6 * sin(x * 3.1 - uTime * 0.15 + uSeed);
            float curtain = smoothstep(0.5, 1.0, 0.5 + 0.5 * sin(w * 2.2 + y * 1.5));
            float rays = 0.55 + 0.45 * sin(x * 38.0 + sin(uTime * 0.4 + x) * 3.0);
            float fade = smoothstep(0.0, 0.3, y) * smoothstep(1.0, 0.72, y) * smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
            vec3 col = mix(vec3(0.15, 1.0, 0.55), vec3(0.62, 0.3, 1.0), smoothstep(0.25, 0.9, y + 0.2 * sin(x + uTime * 0.3)));
            float a = curtain * rays * fade * uK * 0.26;
            gl_FragColor = vec4(col * a, 1.0); }`,
      });
      const p = new THREE.Mesh(geo, m); p.position.set(0, (T.WATER - 0.4) / 2 + 0.3, z); p.renderOrder = 2; p.visible = false;
      this.scene.add(p); this.aurora.push(p);
    });
  }

  buildParticles() {
    const N = 420, pos = new Float32Array(N * 3), seed = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = T.X0 + Math.random() * T.W; pos[i * 3 + 1] = 0.4 + Math.random() * (T.WATER - 0.5); pos[i * 3 + 2] = T.Z0 + Math.random() * T.D;
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aS", new THREE.BufferAttribute(seed, 4));
    this.partU = { uTime: U.uTime, uCol: { value: new THREE.Color() }, uScale: { value: 400 }, uDirt: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.partU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `uniform float uTime; uniform float uScale; uniform float uDirt; attribute vec4 aS; varying float vA;
        void main(){ vec3 p = position;
          p.x += sin(uTime * (0.05 + aS.x * 0.08) + aS.y * 30.0) * 0.5;
          p.y += sin(uTime * (0.04 + aS.z * 0.05) + aS.x * 20.0) * 0.35;
          p.z += cos(uTime * (0.05 + aS.y * 0.06) + aS.z * 10.0) * 0.4;
          p.x = clamp(p.x, -4.95, 4.95); p.z = clamp(p.z, -2.45, 2.45); p.y = clamp(p.y, 0.3, 5.5);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float tw = pow(max(0.0, sin(uTime * (0.4 + aS.w) + aS.y * 50.0)), 30.0);
          float show = step(aS.w, 0.35 + uDirt * 0.6);
          vA = (0.22 + 0.5 * aS.z + tw * 0.2) * show * 0.5;
          gl_PointSize = (0.006 + 0.007 * aS.x) * uScale / -mv.z;
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uDirt; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); a *= a;
          vec3 c = mix(uCol, vec3(0.75, 0.7, 0.45), uDirt * 0.6);
          gl_FragColor = vec4(c * a * vA * 0.55, 1.0); }`,
    });
    this.particles = new THREE.Points(g, m); this.particles.renderOrder = 3; this.particles.frustumCulled = false;
    this.scene.add(this.particles);
  }

  buildBubbles() {
    // 气泡石 + 气管
    this.stone = new THREE.Group();
    const sm = new THREE.MeshStandardMaterial({ color: 0x40464a, roughness: 0.95 });
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.14, 20), sm); st.position.y = 0.07; this.stone.add(st);
    const tubeM = new THREE.MeshStandardMaterial({ color: 0xcfe8e2, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false });
    this.tube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 8), tubeM); this.stone.add(this.tube);
    this.stone.position.set(4.25, 1, -2.05); this.scene.add(this.stone);
    this.stoneXZ = [4.25, -2.05];
    const mk = (N, pearl) => {
      const g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), s = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) { s.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); }
      g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aS", new THREE.BufferAttribute(s, 4));
      const u = { uTime: U.uTime, uScale: { value: 400 }, uTop: { value: T.WATER }, uK: { value: 1 }, uCol: { value: new THREE.Color(1, 1, 1) }, uBase: { value: 1 }, uRise: { value: pearl ? 2.4 : 5 } };
      const m = new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false,
        vertexShader: /* glsl */ `uniform float uTime; uniform float uScale; uniform float uTop; uniform float uBase; uniform float uRise; attribute vec4 aS; varying float vA;
          void main(){ vec3 p = position;
            float sp = ${pearl ? "0.35 + aS.x * 0.3" : "0.75 + aS.x * 0.55"};
            float span = ${pearl ? "uRise * (0.5 + aS.y)" : "(uTop - p.y)"};
            float y = mod(uTime * sp + aS.y * 40.0, span + 0.4);
            p.y += y;
            p.x += sin(uTime * (5.0 + aS.z * 4.0) + aS.w * 30.0) * 0.03 * (0.3 + y * 0.25) + (aS.z - 0.5) * y * ${pearl ? "0.05" : "0.09"};
            p.z += cos(uTime * (4.0 + aS.w * 3.0) + aS.z * 20.0) * 0.03 * (0.3 + y * 0.2);
            vA = smoothstep(0.0, 0.15, y) * (1.0 - step(uTop - 0.02, p.y)) * ${pearl ? "smoothstep(span + 0.4, span * 0.6, y)" : "1.0"};
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = (${pearl ? "0.025 + aS.w * 0.02" : "0.03 + aS.w * 0.045 + y * 0.005"}) * uScale / -mv.z;
            gl_Position = projectionMatrix * mv; }`,
        fragmentShader: /* glsl */ `uniform float uK; uniform vec3 uCol; varying float vA;
          void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0) discard;
            float rim = smoothstep(0.55, 0.95, d) * smoothstep(1.0, 0.9, d);
            float hl = smoothstep(0.32, 0.0, length(q - vec2(-0.16, -0.16)));
            float a = (rim * 0.7 + hl * 0.9 + 0.08) * vA * uK;
            gl_FragColor = vec4(uCol * (0.7 + hl * 1.6), a); }`,
      });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 4;
      return { pts, u };
    };
    const b = mk(70, false);
    this.bub = b; this.scene.add(b.pts);
    const pr = mk(160, true);
    this.pearl = pr; this.scene.add(pr.pts);
    this.bubTimer = 0;
  }

  setStoneGround(y) {
    this.stone.position.y = y;
    this.tube.scale.y = T.H + 0.4 - y; this.tube.position.set(0.05, (T.H + 0.4 - y) / 2, -0.12);
    const p = this.bub.pts.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, this.stoneXZ[0] + (Math.random() - 0.5) * 0.14, y + 0.12, this.stoneXZ[1] + (Math.random() - 0.5) * 0.14);
    p.needsUpdate = true;
  }

  /** 光合作用的小气泡从这些点升起 */
  setPearlOrigins(pts) {
    const p = this.pearl.pts.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (!pts.length) { p.setXYZ(i, 0, -50, 0); continue; }
      const o = pts[i % pts.length];
      p.setXYZ(i, o[0] + (Math.random() - 0.5) * o[3], o[1] + Math.random() * 0.2, o[2] + (Math.random() - 0.5) * o[3]);
    }
    p.needsUpdate = true;
  }

  /** hour: 0–24；water: 水质 0–100 */
  update(dt, hour, water, viewH) {
    const base = lightAt(hour), nReal = base.n;
    const tgt = applyTheme(base, this.theme, U.uTime.value);
    // 主题之间平滑过渡
    if (!this.cur) this.cur = tgt;
    else { const k = 1 - Math.exp(-dt * 2.6); for (const key in tgt) { const v = tgt[key]; if (typeof v === "number") this.cur[key] = lerp(this.cur[key] ?? v, v, k); else if (this.cur[key]) this.cur[key].lerp(v, k); else this.cur[key] = v.clone(); } }
    const L = (this.light = this.cur);
    L.n = nReal; // 作息（睡觉）始终跟随真实昼夜
    this.water = water;
    const dirt = clamp((80 - water) / 60, 0, 1), D = L.dark;
    this.sun.intensity = L.sun; this.sun.color.copy(L.sunC);
    this.hemi.intensity = L.hemi; this.hemi.color.copy(L.sky); this.hemi.groundColor.copy(L.gnd);
    this.rim.intensity = L.rim; this.rim.color.copy(L.bot).lerp(L.top, 0.3);
    this.front.intensity = 0.18 + 0.12 * (1 - D);
    this.backU.uTop.value.copy(L.top); this.backU.uBot.value.copy(L.bot);
    this.wallU.uCol.value.copy(L.bot).lerp(L.top, 0.5);
    U.uCaustK.value = L.ck * (1 - dirt * 0.5); U.uCaustCol.value.copy(L.cc); U.uCaustCol2.value.copy(L.cc2);
    U.uTrans.value.copy(L.sunC).multiplyScalar(0.075 * L.sun);
    U.uGlow.value = L.glow; U.uGlowCol.value.copy(L.glowC);
    this.rayU.uK.value = L.rays * (1 - dirt * 0.4) * (this.rayBoost || 1); this.rayU.uCol.value.copy(L.rayC); this.rayU.uCol2.value.copy(L.rayC2);
    this.auroraU.uK.value = L.aurora; for (const a of this.aurora) a.visible = L.aurora > 0.02;
    this.lampM.color.copy(L.lamp).multiplyScalar(L.lampK);
    this.partU.uCol.value.copy(L.pc).multiplyScalar(0.35 + 0.65 * (1 - D * 0.75)); this.partU.uDirt.value = dirt;
    this.partU.uScale.value = viewH; this.bub.u.uScale.value = viewH; this.pearl.u.uScale.value = viewH;
    this.bub.u.uCol.value.copy(L.sky).lerp(new THREE.Color(1, 1, 1), 0.6).multiplyScalar(0.55 + 0.6 * (1 - D));
    this.pearl.u.uK.value = clamp((1 - L.n * 1.6) * (water > 45 ? 1 : 0.4), 0, 1) * 0.9;
    this.pearl.u.uCol.value.copy(this.bub.u.uCol.value);
    this.surfU.uSky.value.copy(L.lamp).multiplyScalar(0.25 + 0.75 * L.lampK / 1.7).lerp(L.top, 0.25);
    this.surfU.uDeep.value.copy(L.fog).lerp(L.top, 0.35).multiplyScalar(1.1);
    this.surfU.uSun.value.copy(L.sunC).multiplyScalar(0.4 + 0.6 * (1 - D));
    this.glassU.uLight.value = 0.35 + 0.65 * (1 - D);
    this.glassU.uRefl.value.copy(L.top).lerp(new THREE.Color(1, 1, 1), 0.5);
    // 水质差：水变浑、偏黄绿
    const fog = this.scene.fog;
    fog.color.copy(L.fog).lerp(new THREE.Color(0x4a5a28), dirt * 0.55);
    // 气泡触到水面时荡起小涟漪
    this.bubTimer -= dt;
    if (this.bubTimer < 0) { this.bubTimer = 0.35 + Math.random() * 0.3; this.ripple(this.stoneXZ[0] + (Math.random() - 0.5) * 0.3, this.stoneXZ[1] + Math.random() * 0.2, 0.18); }
    return L;
  }
}
