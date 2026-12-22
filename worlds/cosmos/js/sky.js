// 星空背景：多层星场、银河光带、星云、流星、片头穿越星尘
import * as THREE from 'three';
import { starMaterial, dustMaterial, meteorMaterial } from './shaders.js';
import { nebulaTexture, glowTexture, loadImage } from './textures.js';

const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// 恒星颜色（按光谱型的大致比例）
function starColor(out, boost = 1) {
  const r = Math.random();
  let c;
  if (r < 0.1) c = [0.62, 0.74, 1.0];
  else if (r < 0.3) c = [0.8, 0.87, 1.0];
  else if (r < 0.62) c = [1.0, 0.98, 0.95];
  else if (r < 0.82) c = [1.0, 0.9, 0.72];
  else if (r < 0.95) c = [1.0, 0.76, 0.5];
  else c = [1.0, 0.58, 0.42];
  out[0] = c[0] * boost; out[1] = c[1] * boost; out[2] = c[2] * boost;
  return out;
}

function points(count, fill, material) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const size = new Float32Array(count), phase = new Float32Array(count);
  const tmp = { p: [0, 0, 0], c: [1, 1, 1], s: 1, ph: 0 };
  for (let i = 0; i < count; i++) {
    fill(tmp, i);
    pos.set(tmp.p, i * 3); col.set(tmp.c, i * 3); size[i] = tmp.s; phase[i] = tmp.ph;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  const p = new THREE.Points(g, material);
  p.frustumCulled = false;
  return p;
}

// 通用螺旋星系生成器（银河系、仙女座星系、背景小星系共用）
export function makeGalaxy({ count = 50000, R = 1000, arms = 2, pitch = 0.32, bar = 0.22, thick = 0.02, minor = false, near = null,
  bulgeColor = [1.0, 0.78, 0.5], armColor = [0.62, 0.72, 1.0], hii = 0.05, size = 1, bright = 1, opacity = 1 } = {}) {
  const mat = dustMaterial({ opacity, max: 24, soft: 1.2, near });
  const b = Math.max(0.15, pitch);
  const T0 = bar > 0 ? Math.max(0.1, bar * 0.55) : 0.08;
  const pts = points(count, (o) => {
    const k = Math.random();
    let x, y, z, c, s;
    if (k < 0.12) { // 核球
      const r = Math.abs(gauss()) * 0.065 * R;
      const th = rand(0, Math.PI * 2), ph = Math.acos(rand(-1, 1));
      x = r * Math.sin(ph) * Math.cos(th); z = r * Math.sin(ph) * Math.sin(th); y = r * Math.cos(ph) * 0.6;
      const f = 0.5 + Math.random() * 0.5;
      c = [bulgeColor[0] * f, bulgeColor[1] * f, bulgeColor[2] * f]; s = rand(1.2, 2.4);
    } else if (k < 0.18 && bar > 0) { // 棒
      const t = gauss() * bar * 0.45 * R;
      x = t; z = gauss() * 0.03 * R; y = gauss() * 0.015 * R;
      const f = 0.45 + Math.random() * 0.45;
      c = [bulgeColor[0] * f, bulgeColor[1] * f * 0.95, bulgeColor[2] * f * 0.9]; s = rand(1.2, 2.2);
    } else if (k < 0.9) { // 旋臂
      let arm = Math.floor(Math.random() * arms);
      if (minor && arm % 2 === 1 && Math.random() < 0.5) arm -= 1; // 次要旋臂更稀疏
      const t = T0 + Math.pow(Math.random(), 0.9) * (1 - T0);
      const r = t * R;
      const th = arm * (Math.PI * 2 / arms) + Math.log(t / T0) / b;
      const tight = Math.random() < 0.75;
      const w = (tight ? 0.014 + 0.026 * t : 0.04 + 0.05 * t) * R;
      const across = gauss() * w, along = gauss() * w * 2.0;
      const ct = Math.cos(th), st = Math.sin(th);
      x = ct * (r + across) - st * along; z = st * (r + across) + ct * along;
      y = gauss() * thick * R * (1.2 - t * 0.5);
      const ridge = tight ? Math.exp(-(across * across) / (2 * w * w * 0.25)) : 0.1;
      if (Math.random() < hii * ridge) { c = [1.0, 0.32, 0.55]; s = rand(2.4, 4.6); }
      else if (Math.random() < 0.1 * ridge) { c = [0.78, 0.88, 1.0]; s = rand(2.0, 3.4); }
      else {
        const f = (tight ? 0.55 : 0.24) + Math.random() * 0.5;
        const m = Math.min(1, (t - T0) * 2.2);
        c = [(bulgeColor[0] * (1 - m) + armColor[0] * m) * f, (bulgeColor[1] * (1 - m) + armColor[1] * m) * f, (bulgeColor[2] * (1 - m) + armColor[2] * m) * f];
        s = rand(1, 2.0);
      }
    } else { // 盘面弥散星
      const r = -Math.log(1 - Math.random() * 0.97) * 0.28 * R;
      const th = rand(0, Math.PI * 2);
      x = Math.cos(th) * r; z = Math.sin(th) * r; y = gauss() * thick * R * 1.5;
      const f = 0.1 + Math.random() * 0.18;
      c = [armColor[0] * f, armColor[1] * f, armColor[2] * f * 0.95]; s = rand(0.8, 1.5);
    }
    o.p = [x, y, z];
    o.c = [c[0] * bright, c[1] * bright, c[2] * bright];
    o.s = s * size * R * 0.0042;
  }, mat);
  const group = new THREE.Group();
  group.add(pts);
  // 核心辉光
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,214,160,1)', 'rgba(255,180,120,0)', 128, 0.18),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.45 * opacity,
  }));
  glow.scale.setScalar(R * 0.5);
  group.add(glow);
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(R * 2.4, R * 2.4), new THREE.MeshBasicMaterial({
    map: glowTexture('rgba(150,160,255,0.5)', 'rgba(80,90,200,0)', 128, 0.2),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.25 * opacity, side: THREE.DoubleSide,
  }));
  disk.rotation.x = -Math.PI / 2;
  group.add(disk);
  group.userData = { pts, glow, disk, baseGlow: 0.55, baseDisk: 0.25 };
  group.setOpacity = (f) => {
    mat.uniforms.uOpacity.value = f * opacity;
    glow.material.opacity = 0.45 * opacity * f;
    disk.material.opacity = 0.25 * opacity * f;
    group.visible = f > 0.001;
  };
  group.galaxyMat = mat;
  return group;
}

/** 真实夜空数据：8920 颗肉眼可见的恒星（HYG 星表）、88 星座连线、盖亚卫星数据渲染的银河 */
export async function loadRealSky(small) {
  const get = (u, f) => fetch(u).then((r) => (r.ok ? r[f]() : null)).catch(() => null);
  const [stars, cons, milky] = await Promise.all([get('assets/stars.bin', 'arrayBuffer'), get('assets/constellations.json', 'json'), loadImage('milky', small)]);
  return { stars, cons, milky };
}
function bvColor(bv) { // 色指数 → 恒星颜色
  const T = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)), t = Math.min(40000, Math.max(1500, T)) / 100;
  const cl = (x) => Math.min(1, Math.max(0, x / 255));
  return [cl(t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332)), cl(t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755)), cl(t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04)];
}
// 场景坐标（黄道面 = xz 平面，y 指向黄极）→ 赤道坐标 → 银道坐标
function toGalactic() {
  const e = 23.4392911 * Math.PI / 180, c = Math.cos(e), s = Math.sin(e);
  const q = new THREE.Matrix3().set(1, 0, 0, 0, -s, -c, 0, c, -s); // (x, y, z) → 赤道 (x, y', z')
  const g = new THREE.Matrix3().set(-0.0548755604, -0.8734370902, -0.4838350155, 0.4941094279, -0.44482963, 0.7469822445, -0.867666149, -0.1980763734, 0.4559837762);
  return g.multiply(q);
}
function milkyMesh(img, R) {
  const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: false, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: t }, uM: { value: toGalactic() }, uOpacity: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D uT; uniform mat3 uM; uniform float uOpacity; varying vec3 vD;
      void main(){ vec3 g = uM * normalize(vD); vec2 uv = vec2(0.5 - atan(g.y, g.x) / 6.2831853, 0.5 + asin(clamp(g.z, -1., 1.)) / 3.14159265);
        vec3 c = texture2D(uT, uv).rgb; float l = dot(c, vec3(.3, .5, .2)); c = pow(mix(vec3(l), c, 1.1), vec3(0.82)) * 0.95; c *= vec3(.92, .97, 1.12) / (1. + l * 1.1);
        gl_FragColor = vec4(max(c, 0.) * uOpacity, 1.); }`,
  }));
  m.renderOrder = -10; m.frustumCulled = false; return m;
}
function constellationLines(cons, R) {
  const P = [], labels = [];
  for (const [, zh, L] of cons) {
    const c = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    for (let i = 0; i < L.length; i += 6) {
      a.set(L[i], L[i + 1], L[i + 2]); b.set(L[i + 3], L[i + 4], L[i + 5]); c.add(a).add(b);
      d.copy(b).sub(a); const len = d.length() || 1, k = Math.min(0.3, 0.011 / len); // 线段两端留一点空，露出星星
      P.push(...a.clone().addScaledVector(d, k).multiplyScalar(R).toArray(), ...b.clone().addScaledVector(d, -k).multiplyScalar(R).toArray());
    }
    labels.push({ zh, dir: c.normalize() });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x7fb0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  l.frustumCulled = false; l.visible = false; return { line: l, labels };
}

export function buildSky(real = {}) {
  const sky = new THREE.Group();
  const inner = new THREE.Group(); // 用于鼠标视差
  sky.add(inner);
  const R = 30000;
  const c = [0, 0, 0];

  // 三层星场
  const hasStars = real.stars && real.stars.byteLength > 100;
  const layers = hasStars ? [{ n: 9000, s: [0.7, 1.4], b: 0.3 }] : [ // 有真实星表时，只留一层很暗的背景星
    { n: 9000, s: [0.9, 1.8], b: 0.55 },
    { n: 4500, s: [1.6, 2.8], b: 0.9 },
    { n: 900, s: [2.8, 5.0], b: 1.5 },
  ];
  const starMats = [];
  for (const L of layers) {
    const m = starMaterial();
    starMats.push(m);
    inner.add(points(L.n, (o) => {
      const u = rand(-1, 1), th = rand(0, Math.PI * 2), r = Math.sqrt(1 - u * u);
      const d = R * rand(0.85, 1);
      o.p = [r * Math.cos(th) * d, u * d, r * Math.sin(th) * d];
      o.c = starColor(c, L.b * rand(0.6, 1.2)).slice();
      o.s = rand(L.s[0], L.s[1]);
      o.ph = Math.random();
    }, m));
  }

  if (hasStars) {
    const dv = new DataView(real.stars), n = dv.getUint32(0, true), m = starMaterial(); starMats.push(m);
    inner.add(points(n, (o, i) => {
      const k = 4 + i * 8, d = R * 0.9 / 32767, mag = dv.getUint8(k + 6) / 255 * 8.2 - 1.6, bv = dv.getUint8(k + 7) / 255 * 2.4 - 0.4;
      o.p = [dv.getInt16(k, true) * d, dv.getInt16(k + 2, true) * d, dv.getInt16(k + 4, true) * d];
      const x = Math.min(1, Math.max(0, (6.5 - mag) / 8)), b = 0.75 + 2.6 * Math.pow(x, 1.5), c0 = bvColor(bv);
      const g = (c0[0] + c0[1] + c0[2]) / 3; o.c = c0.map((v) => Math.max(0, g + (v - g) * 1.35) * b);
      o.s = 2.0 + 7.5 * Math.pow(x, 1.6); o.ph = (i * 0.618) % 1;
    }, m));
  }

  // 银河光带（太阳系视角下看到的银河盘面）
  const band = new THREE.Group();
  band.rotation.set(1.05, 0.4, 0.35);
  const bandMat = starMaterial();
  band.add(points(real.milky ? 1 : 18000, (o) => {
    let l = rand(-Math.PI, Math.PI);
    if (Math.random() < 0.45) l = gauss() * 0.7; // 朝向银心更密
    const centerness = Math.exp(-l * l / 1.2);
    const bLat = gauss() * (0.06 + 0.1 * centerness);
    const d = R * 0.9;
    o.p = [Math.cos(bLat) * Math.cos(l) * d, Math.sin(bLat) * d, Math.cos(bLat) * Math.sin(l) * d];
    const f = rand(0.18, 0.5) * (0.6 + centerness * 0.8);
    const warm = Math.random() < 0.3 + centerness * 0.4;
    o.c = warm ? [f, f * 0.85, f * 0.65] : [f * 0.8, f * 0.88, f];
    o.s = rand(0.8, 2.0);
    o.ph = Math.random();
  }, bandMat));
  // 星云与暗尘带
  const nebPalette = [['#5a6bff', '#b06bff'], ['#ff6b9a', '#ffb36b'], ['#4fd1ff', '#6b7bff'], ['#ffd28a', '#ff7b5a'], ['#8a5bff', '#ff5fb0']];
  const nebulae = [];
  for (let i = 0; i < (real.milky ? 0 : 9); i++) {
    const pal = nebPalette[i % nebPalette.length];
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: nebulaTexture(pal[0], pal[1], i + 3, 256), blending: THREE.AdditiveBlending,
      transparent: true, depthWrite: false, opacity: rand(0.18, 0.32),
    }));
    const l = i < 5 ? gauss() * 0.6 : rand(-Math.PI, Math.PI);
    const bLat = gauss() * 0.08;
    const d = R * 0.85;
    sp.position.set(Math.cos(bLat) * Math.cos(l) * d, Math.sin(bLat) * d, Math.cos(bLat) * Math.sin(l) * d);
    sp.scale.setScalar(rand(5000, 11000));
    sp.material.rotation = rand(0, Math.PI * 2);
    sp.userData.base = sp.material.opacity;
    band.add(sp); nebulae.push(sp);
  }
  const darkTex = real.milky ? null : nebulaTexture('#000000', '#050308', 99, 128);
  for (let i = 0; i < (real.milky ? 0 : 7); i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: darkTex, transparent: true, depthWrite: false, opacity: 0.5, color: 0x000000 }));
    const l = gauss() * 0.9, d = R * 0.84;
    sp.position.set(Math.cos(l) * d, gauss() * 0.02 * d, Math.sin(l) * d);
    sp.scale.set(rand(3000, 6000), rand(900, 1600), 1);
    sp.renderOrder = 2;
    sp.userData.base = 0.5;
    band.add(sp); nebulae.push(sp);
  }
  let milky = null, cons = null;
  if (real.milky) { milky = milkyMesh(real.milky, R * 0.95); inner.add(milky); } else inner.add(band);
  if (real.cons) { cons = constellationLines(real.cons, R * 0.89); inner.add(cons.line); }

  // 远处的一个小旋涡星系作点缀
  const deco = makeGalaxy({ count: 5000, R: 3000, arms: 2, pitch: 0.28, bright: 0.9, size: 2, opacity: 0.9 });
  deco.position.set(-14000, 9000, -20000);
  deco.rotation.set(0.9, 0.3, 0.5);
  deco.lookAt(0, 0, 0); deco.rotateX(1.1);
  inner.add(deco);

  sky.userData = { starMats, bandMat, band, nebulae, deco, inner, cons };
  sky.setBandOpacity = (f) => {
    bandMat.uniforms.uOpacity.value = f;
    for (const n of nebulae) n.material.opacity = n.userData.base * f;
    if (milky) { milky.material.uniforms.uOpacity.value = f; milky.visible = f > 0.001; }
    deco.setOpacity(f * (milky ? 0.55 : 0.9));
    band.visible = f > 0.001;
  };
  return sky;
}

// 片头：沿飞行路径分布的星尘，镜头穿过时呼啸而过
export function buildIntroDust(fromZ, toZ) {
  const mat = dustMaterial({ opacity: 1, max: 6, soft: 0.6 });
  const n = 5000;
  const p = points(n, (o) => {
    const z = rand(toZ, fromZ);
    const a = rand(0, Math.PI * 2), r = 40 + Math.pow(Math.random(), 0.6) * 900;
    o.p = [Math.cos(a) * r, 120 + Math.sin(a) * r * 0.7, z];
    o.c = starColor([0, 0, 0], rand(0.6, 1.4)).slice();
    o.s = rand(2, 5);
  }, mat);
  p.setOpacity = (f) => { mat.uniforms.uOpacity.value = f; p.visible = f > 0.001; };
  return p;
}

// 流星
export function buildMeteors(scene) {
  const list = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), meteorMaterial());
    m.frustumCulled = false; m.visible = false;
    m.userData = { life: 0, dur: 1, vel: new THREE.Vector3(), len: 1 };
    scene.add(m); list.push(m);
  }
  let next = 3;
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
  return function update(dt, camera, enabled) {
    next -= dt;
    if (next <= 0 && enabled) {
      next = rand(3.5, 9);
      const m = list.find((x) => !x.visible);
      if (m) {
        const dist = rand(2500, 4000);
        const dir = new THREE.Vector3(rand(-1, 1), rand(0.1, 0.8), rand(-1, 1)).normalize();
        // 偏向镜头前方
        const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
        dir.lerp(fwd, 0.55).normalize();
        m.position.copy(camera.position).addScaledVector(dir, dist);
        const tangent = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1))).normalize();
        tangent.y = -Math.abs(tangent.y) - 0.2; tangent.normalize();
        m.userData.vel.copy(tangent).multiplyScalar(dist * rand(0.5, 0.9));
        m.userData.len = dist * rand(0.08, 0.14);
        m.userData.width = dist * 0.0022;
        m.userData.life = 0; m.userData.dur = rand(0.7, 1.3);
        m.visible = true;
      }
    }
    for (const m of list) {
      if (!m.visible) continue;
      const u = m.userData;
      u.life += dt;
      const k = u.life / u.dur;
      if (k >= 1) { m.visible = false; continue; }
      m.position.addScaledVector(u.vel, dt);
      m.material.uniforms.uOpacity.value = Math.sin(Math.PI * k);
      X.copy(u.vel).normalize();
      Z.copy(camera.position).sub(m.position).normalize();
      Y.crossVectors(Z, X).normalize();
      Z.crossVectors(X, Y);
      M.makeBasis(X, Y, Z);
      m.quaternion.setFromRotationMatrix(M);
      m.scale.set(u.len, u.width, 1);
    }
  };
}
