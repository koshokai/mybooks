/*
 * 天空与时间：跟着本地真实时间走（?t=21 可以指定小时，方便测试）
 * 白天 / 黄昏 / 夜晚的天色、雾、阳光（夜里是月光）、星星、月亮、远山与云。
 */
import * as THREE from "three";
import { DEG, rng, lerp, clamp } from "./util.js";

const K = [
  { h: 0, top: "#070b26", hor: "#24285a", fog: "#1d2148", sun: "#9fb0ff", sunI: 0.55, hs: "#5866a8", hg: "#1b1a2a", hI: 0.75, night: 1, el: 38, az: 200, exp: 1.0 },
  { h: 4.7, top: "#070b26", hor: "#24285a", fog: "#1d2148", sun: "#9fb0ff", sunI: 0.55, hs: "#5866a8", hg: "#1b1a2a", hI: 0.75, night: 1, el: 38, az: 120, exp: 1.0 },
  { h: 6.0, top: "#40609e", hor: "#f4a27c", fog: "#d4a294", sun: "#ffb27a", sunI: 1.3, hs: "#a9b9e2", hg: "#5c4a40", hI: 0.8, night: 0.35, el: 5, az: 105, exp: 1.0 },
  { h: 7.6, top: "#3f86e0", hor: "#c9e4f8", fog: "#c8e0f0", sun: "#fff1d8", sunI: 2.7, hs: "#c4dcff", hg: "#6d5c48", hI: 0.95, night: 0, el: 32, az: 125, exp: 1.0 },
  { h: 12.5, top: "#2f7de0", hor: "#cfe7fa", fog: "#cfe5f4", sun: "#fff6e6", sunI: 2.9, hs: "#c8e0ff", hg: "#6d5c48", hI: 1.0, night: 0, el: 55, az: 180, exp: 1.0 },
  { h: 16.2, top: "#3a82df", hor: "#d6e6f2", fog: "#d4e2ec", sun: "#fff0d6", sunI: 2.6, hs: "#c4dcff", hg: "#6d5c48", hI: 0.95, night: 0, el: 30, az: 235, exp: 1.0 },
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
uniform float uNight;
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
  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createSky(scene) {
  const group = new THREE.Group();
  group.name = "sky";
  const u = {
    uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
    uniforms: u, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false,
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

  // 云（远处一圈，扁平的多面体团）
  const cg = [];
  const ico = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + R() * 0.3, r = 520 + R() * 160, y = 120 + R() * 110;
    const n = 3 + Math.floor(R() * 4);
    for (let j = 0; j < n; j++) {
      const g = ico.clone();
      const s = 22 + R() * 26;
      g.scale(s * (1.3 + R() * 0.6), s * 0.45, s);
      g.translate(Math.cos(a) * r + (j - n / 2) * 26 + R() * 10, y + R() * 10, Math.sin(a) * r + R() * 20);
      const cnt = g.attributes.position.count, col = new Float32Array(cnt * 3);
      for (let k = 0; k < cnt; k++) { const yy = g.attributes.position.getY(k) - y; const v = clamp(0.78 + yy / 40, 0.6, 1.05); col.set([v, v, v], k * 3); }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      cg.push(g.index ? g.toNonIndexed() : g);
    }
  }
  const cloudGeo = mergeSimple(cg);
  const cloudMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.92, depthWrite: false });
  const clouds = new THREE.Mesh(cloudGeo, cloudMat);
  clouds.renderOrder = -7;
  clouds.frustumCulled = false;
  group.add(clouds);

  scene.add(group);

  return {
    group, u, stars, moon, clouds,
    apply(p) {
      u.uTop.value.copy(p.top); u.uHor.value.copy(p.hor); u.uBot.value.copy(p.bot);
      u.uSunDir.value.copy(p.sunDir); u.uSunCol.value.copy(p.sun); u.uNight.value = p.night;
      starMat.opacity = clamp((p.night - 0.35) / 0.55, 0, 1);
      moon.material.opacity = clamp((p.night - 0.5) / 0.4, 0, 1);
      moon.position.copy(p.sunDir).multiplyScalar(700);
      const day = new THREE.Color("#ffffff"), dusk = new THREE.Color("#ffc2a8"), night = new THREE.Color("#2a3166");
      const c = p.night > 0.5 ? dusk.clone().lerp(night, clamp((p.night - 0.5) / 0.4, 0, 1)) : day.clone().lerp(dusk, clamp(p.night / 0.5, 0, 1) * (p.hour > 12 || p.hour < 7 ? 1 : 0));
      cloudMat.color.copy(c);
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
  const dome = new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + R() * 0.1;
    const r = 340 + R() * 140, h = 26 + R() * 46, w = 80 + R() * 80;
    const g = dome.clone().toNonIndexed();
    g.scale(w, h, w * (0.6 + R() * 0.5));
    g.rotateY(R() * 3);
    g.translate(Math.cos(a) * r, -3, Math.sin(a) * r);
    g.computeVertexNormals();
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
