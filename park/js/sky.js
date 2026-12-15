/*
 * 天空与时间：跟着本地真实时间走（?t=21 可以指定小时，方便测试）
 * 白天 / 黄昏 / 夜晚的天色、雾、阳光（夜里是月光）、星星、月亮、远山与云。
 */
import * as THREE from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { DEG, rng, lerp, clamp } from "./util.js";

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

/** 物理天空（Preetham）：只改掉两处可能对负数取 pow / 除零的写法，并加一个亮度系数 */
function physicalSky() {
  const sky = new Sky();
  const m = sky.material;
  const rep = (from, to) => { if (!m.fragmentShader.includes(from)) throw new Error("Sky.js patch: " + from); m.fragmentShader = m.fragmentShader.replace(from, to); };
  rep("return THREE_OVER_SIXTEENPI * ( 1.0 + pow( cosTheta, 2.0 ) );", "return THREE_OVER_SIXTEENPI * ( 1.0 + cosTheta * cosTheta );");
  rep("float g2 = pow( g, 2.0 );", "float g2 = g * g;");
  rep("float inverse = 1.0 / pow( 1.0 - 2.0 * g * cosTheta + g2, 1.5 );", "float inverse = 1.0 / pow( max( 1.0 - 2.0 * g * cosTheta + g2, 1e-4 ), 1.5 );");
  rep("vec3 Lin = pow( vSunE * ( ( betaRTheta + betaMTheta ) / ( vBetaR + vBetaM ) ) * ( 1.0 - Fex ), vec3( 1.5 ) );", "vec3 Lin = pow( max( vSunE * ( ( betaRTheta + betaMTheta ) / ( vBetaR + vBetaM ) ) * ( 1.0 - Fex ), vec3( 0.0 ) ), vec3( 1.5 ) );");
  rep("pow( vSunE * ( ( betaRTheta + betaMTheta ) / ( vBetaR + vBetaM ) ) * Fex, vec3( 1.0 / 2.0 ) )", "sqrt( max( vSunE * ( ( betaRTheta + betaMTheta ) / ( vBetaR + vBetaM ) ) * Fex, vec3( 0.0 ) ) )");
  rep("vec3 retColor = pow( texColor, vec3( 1.0 / ( 1.2 + ( 1.2 * vSunfade ) ) ) );", "vec3 retColor = pow( max( texColor, vec3( 0.0 ) ), vec3( 1.0 / ( 1.2 + ( 1.2 * vSunfade ) ) ) );");
  rep("gl_FragColor = vec4( retColor, 1.0 );", "float skyL = dot(retColor, vec3(0.2126, 0.7152, 0.0722));\n\tgl_FragColor = vec4( max(mix(vec3(skyL), retColor, skySat), vec3(0.0)) * skyGain, 1.0 );");
  rep("uniform vec3 up;", "uniform vec3 up;\nuniform float skyGain;\nuniform float skySat;");
  m.uniforms.skyGain = { value: 0.55 };
  m.uniforms.skySat = { value: 1.35 };
  m.uniforms.turbidity.value = 3.2;
  m.uniforms.rayleigh.value = 1.35;
  m.uniforms.mieCoefficient.value = 0.004;
  m.uniforms.mieDirectionalG.value = 0.82;
  m.depthWrite = false;
  sky.scale.setScalar(1500);
  sky.frustumCulled = false;
  sky.renderOrder = -11;
  return sky;
}

/** 柔软的云：画布上画出几朵积云（一张图集），排成一圈远景，合成一个网格 */
function cloudLayer(R, count) {
  const W = 1024, H = 512;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d");
  for (let c = 0; c < 4; c++) {
    const ox = (c % 2) * 512, oy = Math.floor(c / 2) * 256;
    const puffs = 26 + c * 4;
    for (let i = 0; i < puffs; i++) {
      const t = i / puffs;
      const px = ox + 70 + R() * 372, base = oy + 190 - Math.sin(((px - ox - 70) / 372) * Math.PI) * (70 + R() * 30);
      const py = base + R() * 30, r = 26 + R() * 44 * (1 - Math.abs(t - 0.5));
      const g = x.createRadialGradient(px, py - r * 0.25, r * 0.1, px, py, r);
      g.addColorStop(0, "rgba(255,255,255,0.95)"); g.addColorStop(0.55, "rgba(246,248,252,0.75)"); g.addColorStop(1, "rgba(230,236,245,0)");
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    }
    // 底部压一点灰（积云的阴影面）
    x.globalCompositeOperation = "source-atop";
    const sh = x.createLinearGradient(0, oy + 120, 0, oy + 240);
    sh.addColorStop(0, "rgba(150,165,190,0)"); sh.addColorStop(1, "rgba(120,135,165,0.55)");
    x.fillStyle = sh; x.fillRect(ox, oy, 512, 256);
    x.globalCompositeOperation = "source-over";
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const pos = [], uv = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + R() * 0.25, r = 560 + R() * 180, y = 95 + R() * 140;
    const w = 210 + R() * 170, h = w * 0.5, c = Math.floor(R() * 4);
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const tx = -Math.sin(a), tz = Math.cos(a); // 切线方向（面朝园区中心）
    const u0 = (c % 2) * 0.5, v0 = 1 - Math.floor(c / 2) * 0.5;
    const P = (s, t) => [cx + tx * (s - 0.5) * w, y + t * h, cz + tz * (s - 0.5) * w];
    const q = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)], qu = [[u0, v0 - 0.5], [u0 + 0.5, v0 - 0.5], [u0 + 0.5, v0], [u0, v0]];
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...q[k]); uv.push(...qu[k]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, opacity: 0.95 });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -7;
  return { mesh, mat };
}

export function createSky(scene, opts = {}) {
  const group = new THREE.Group();
  group.name = "sky";
  const u = {
    uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 }, uAlpha: { value: 1 },
  };
  const phys = physicalSky();
  group.add(phys);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
    uniforms: u, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false, transparent: true,
  }));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  group.add(dome);

  // 星星
  const R = rng(7), N = 900, sp = new Float32Array(N * 3), sc = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const y = 0.08 + R() * 0.92, th = R() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    sp.set([Math.cos(th) * r * 800, y * 800, Math.sin(th) * r * 800], i * 3);
    const w = 0.6 + R() * 0.4, tint = R();
    sc.set([w * (tint > 0.8 ? 1 : 0.85), w * 0.9, w * (tint < 0.3 ? 0.8 : 1)], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  sg.setAttribute("color", new THREE.BufferAttribute(sc, 3));
  const starMat = new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const stars = new THREE.Points(sg, starMat);
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  group.add(stars);

  // 月亮（夜里在月光方向）
  const moonTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(64, 64, 20, 64, 64, 64);
    g.addColorStop(0, "rgba(255,250,230,1)"); g.addColorStop(0.42, "rgba(255,248,225,1)"); g.addColorStop(0.5, "rgba(200,210,255,.35)"); g.addColorStop(1, "rgba(160,180,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.fillStyle = "rgba(200,190,170,.35)";
    [[52, 54, 8], [74, 70, 6], [60, 80, 5], [78, 50, 4]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
  moon.scale.setScalar(70);
  moon.renderOrder = -8;
  group.add(moon);

  // 云
  const { mesh: clouds, mat: cloudMat } = cloudLayer(R, opts.clouds || 20);
  group.add(clouds);

  scene.add(group);

  return {
    group, u, stars, moon, clouds, phys, dome,
    apply(p) {
      u.uTop.value.copy(p.top); u.uHor.value.copy(p.hor); u.uBot.value.copy(p.bot);
      // 白天用物理天空；入夜后叠上手绘的夜空（星星、月亮在它上面）
      const nightA = clamp((p.night - 0.3) / 0.5, 0, 1);
      u.uAlpha.value = nightA;
      dome.visible = nightA > 0.001;
      phys.visible = nightA < 0.999;
      const sd = p.night < 0.6 ? p.sunDir.clone() : new THREE.Vector3(0.3, -0.25, -0.9).normalize();
      phys.material.uniforms.sunPosition.value.copy(sd);
      phys.material.uniforms.skyGain.value = lerp(0.55, 0.3, clamp(p.night * 2, 0, 1));
      u.uSunDir.value.copy(p.sunDir); u.uSunCol.value.copy(p.sun); u.uNight.value = p.night;
      starMat.opacity = clamp((p.night - 0.35) / 0.55, 0, 1);
      moon.material.opacity = clamp((p.night - 0.5) / 0.4, 0, 1);
      moon.position.copy(p.sunDir).multiplyScalar(700);
      const day = new THREE.Color("#ffffff"), dusk = new THREE.Color("#ffc2a8"), night = new THREE.Color("#2a3166");
      const c = p.night > 0.5 ? dusk.clone().lerp(night, clamp((p.night - 0.5) / 0.4, 0, 1)) : day.clone().lerp(dusk, clamp(p.night / 0.5, 0, 1) * (p.hour > 12 || p.hour < 7 ? 1 : 0));
      cloudMat.color.copy(c).multiplyScalar(lerp(1.55, 1.0, clamp(p.night * 1.5, 0, 1)));
      cloudMat.opacity = 0.9 - p.night * 0.35;
    },
    follow(cam) { group.position.copy(cam.position); },
  };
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
  const R = rng(11), list = [];
  const dome = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + R() * 0.1;
    const r = 340 + R() * 140, h = 26 + R() * 46, w = 80 + R() * 80;
    let g = dome.clone();
    g.scale(w, h, w * (0.6 + R() * 0.5));
    g.rotateY(R() * 3);
    g.translate(Math.cos(a) * r, -3, Math.sin(a) * r);
    g.computeVertexNormals();
    g = g.toNonIndexed();
    const cnt = g.attributes.position.count, col = new Float32Array(cnt * 3);
    const base = new THREE.Color().setHSL(0.3 + R() * 0.1, 0.35, 0.34 + R() * 0.08);
    for (let k = 0; k < cnt; k++) {
      const yy = (g.attributes.position.getY(k) + 3) / h;
      const c = base.clone().lerp(new THREE.Color("#7f9a8a"), clamp(yy, 0, 1) * 0.5);
      col.set([c.r, c.g, c.b], k * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    list.push(g);
  }
  const mesh = new THREE.Mesh(mergeSimple(list), mat);
  mesh.matrixAutoUpdate = false;
  scene.add(mesh);
  return mesh;
}
