// 探测船「流萤」：离子推进的深空探测器造型，飞行、跟随镜头、速度尘
import * as THREE from 'three';
import { plumeMaterial, glowMaterial } from './shaders.js';
import { craftMaterials, billboard, weld, add, cyl, box, mli, rod, truss, antenna, panel, nozzle } from './solar.js';

/** 涂装：都是真实飞行器用过的外层材料 */
export const PAINTS = [
  { id: 'pearl', zh: '月白', hull: '#d8d5cd', trim: '#c78b3a', cost: 0, metal: 0, rough: 0.7, n: 0.55 },
  { id: 'night', zh: '夜航', hull: '#1b1c20', trim: '#c4c8cd', cost: 150, metal: 0.3, rough: 0.4, n: 1 },
  { id: 'rose', zh: '霞光', hull: '#b8694a', trim: '#d8d5cd', cost: 200, metal: 1, rough: 0.32, n: 1.1 },
  { id: 'jade', zh: '青釉', hull: '#a3b8ae', trim: '#c4c8cd', cost: 200, metal: 0.95, rough: 0.3, n: 1 },
  { id: 'foil', zh: '金箔', hull: '#c98c36', trim: '#b4b8be', cost: 360, metal: 1, rough: 0.28, n: 1.15 },
];
function label() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#cfccc4'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#2b2d31'; g.font = '600 62px "Noto Serif SC", "Songti SC", serif'; g.textAlign = 'center'; g.fillText('流 萤', 128, 74); g.font = '18px sans-serif'; g.fillText('LY-01', 128, 106); g.fillStyle = 'rgba(80,72,60,.10)'; for (let i = 0; i < 60; i++) g.fillRect(Math.random() * 256, Math.random() * 128, 1 + Math.random() * 26, 1); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function buildShip(env, im) {
  const M = craftMaterials(env, im), root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const hull = M.gold.clone(), trim = M.gold.clone(); hull.userData.scaled = trim.userData.scaled = true; const tag = new THREE.MeshStandardMaterial({ map: label(), roughness: 0.75, envMap: env, envMapIntensity: 0.8 }), H = Math.PI / 2;
  const put = (geo, mat, ...a) => { const m = add(g, geo, mat, ...a); m.userData.uv = 3.2; return m; };
  put(mli(0.38, 0.32, 0.58, 3), hull); put(mli(0.30, 0.10, 0.40, 8), trim, 0, 0.19, -0.04); // 平台舱、载荷舱
  for (const s of [-1, 1]) { // 侧面：散热板、铭牌、线缆、太阳翼
    add(g, box(0.012, 0.20, 0.34), M.dish, s * 0.198, 0.01, 0.02); for (let i = 0; i < 7; i++) add(g, box(0.006, 0.20, 0.004), M.metal, s * 0.206, 0.01, -0.13 + i * 0.05); const t = add(g, new THREE.PlaneGeometry(0.15, 0.075), tag, s * 0.2065, -0.05, 0.10, 0, s * H, 0); void t;
    rod(g, [s * 0.16, 0.162, 0.26], [s * 0.15, 0.166, -0.26], 0.007, M.dark); rod(g, [s * 0.13, 0.164, 0.26], [s * 0.125, 0.168, -0.26], 0.004, M.dish);
    rod(g, [s * 0.19, 0, 0.09], [s * 0.33, 0, 0.0], 0.009); rod(g, [s * 0.19, 0, -0.09], [s * 0.33, 0, 0.0], 0.009); add(g, cyl(0.022, 0.022, 0.05, 20), M.metal, s * 0.20, 0, 0, 0, 0, H); const w = panel(g, 0.78, 0.40, s * 0.725, 0, 0, 0, 3); w.rotation.x = 0.95;
    for (const y of [-1, 1]) { const q = nozzle(g, 0.018, s * 0.165, y * 0.125, 0.31, -H + y * 0.3, 0, 0); void q; }
  }
  // 尾部：对接环、离子发动机、中和器
  add(g, cyl(0.135, 0.15, 0.045, 48, true), M.metal, 0, 0, 0.31, H).material = M.metal; add(g, new THREE.TorusGeometry(0.15, 0.006, 8, 56), M.metal, 0, 0, 0.332); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; add(g, cyl(0.006, 0.006, 0.012, 6), M.metal, Math.cos(a) * 0.142, Math.sin(a) * 0.142, 0.335, H); }
  add(g, cyl(0.088, 0.075, 0.12, 40), M.dark, 0, 0, 0.36, H); add(g, new THREE.TorusGeometry(0.084, 0.007, 10, 48), M.metal, 0, 0, 0.42); const gm = new THREE.MeshStandardMaterial({ color: '#3a3c42', roughness: 0.5, metalness: 0.9, envMap: env, emissive: '#7d95d8', emissiveIntensity: 0 }); { const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#9a9ea6'; q.fillRect(0, 0, 256, 256); q.fillStyle = '#121316'; for (let y = 0; y < 26; y++) for (let x = 0; x < 26; x++) { q.beginPath(); q.arc(x * 10 + (y % 2) * 5, y * 10, 3.3, 0, 7); q.fill(); } gm.map = new THREE.CanvasTexture(c); gm.map.anisotropy = 8; } add(g, new THREE.CircleGeometry(0.078, 40), gm, 0, 0, 0.4215); rod(g, [0.105, 0.05, 0.30], [0.105, 0.05, 0.43], 0.010, M.dark);
  // 背部：高增益天线（指向身后的地球）、低增益天线、星敏感器
  rod(g, [0, 0.22, 0.10], [0, 0.31, 0.12], 0.018); antenna(g, 0.20, 0.26, 0, 0.32, 0.12, 0.85, 0, 0); for (const s of [-1, 1]) { const c = cyl(0.026, 0.017, 0.07, 24, true); add(g, c, M.black, s * 0.085, 0.265, -0.13, -0.7, 0, -s * 0.5).material = M.dark; add(g, box(0.045, 0.03, 0.045), M.metal, s * 0.075, 0.235, -0.115); } rod(g, [0.11, 0.24, 0.03], [0.11, 0.36, 0.02], 0.006, M.dish);
  // 前部：相机遮光筒、光谱仪、磁强计伸杆
  add(g, cyl(0.058, 0.058, 0.18, 36, true), M.black, 0.06, 0.02, -0.37, H); add(g, cyl(0.052, 0.052, 0.01, 32), M.glass, 0.06, 0.02, -0.32, H); add(g, cyl(0.030, 0.030, 0.12, 28), M.metal, -0.07, 0.03, -0.35, H); add(g, mli(0.12, 0.10, 0.10, 12), trim, -0.06, -0.08, -0.32); truss(g, [0, -0.12, -0.26], [-0.06, -0.26, -1.15], 0.020, 18, 0.0026); add(g, box(0.045, 0.03, 0.045), M.black, -0.06, -0.265, -1.17);
  weld(g); g.traverse((o) => { if (o.material === M.dish || o.material === M.dark) o.material.side = THREE.DoubleSide; });
  const pl = plumeMaterial('#8fa8f0'), flames = []; for (const a of [0, H]) { const q = new THREE.PlaneGeometry(0.30, 1); q.translate(0, -0.5, 0); q.rotateX(-H); const m = add(g, q, pl, 0, 0, 0.42); m.rotation.z = a; m.frustumCulled = false; const uv = q.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, 1 - uv.getY(i)); flames.push(m); } const halo = billboard(glowMaterial('#8fa8f0', 0.2, 6), 0.34); halo.position.set(0, 0, 0.44); g.add(halo);
  const key = new THREE.DirectionalLight(0xfff6ea, 3.6), amb = new THREE.HemisphereLight(0xaab4c8, 0x3a3834, 0.16); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012;
  root.paint = (id) => { const p = PAINTS.find((q) => q.id === id) || PAINTS[0], t = new THREE.Color(p.trim); hull.color.set(p.hull); hull.metalness = p.metal; hull.roughness = p.rough; hull.normalScale.setScalar(p.n); trim.color.copy(t); trim.metalness = p.trim === '#d8d5cd' ? 0 : 1; trim.roughness = p.trim === '#d8d5cd' ? 0.7 : 0.3; hull.needsUpdate = trim.needsUpdate = true; };
  root.engine = (k) => { pl.uniforms.uK.value = 0.10 + k * 0.55; gm.emissiveIntensity = 0.15 + k * 1.1; halo.material.uniforms.uK.value = 0.04 + k * 0.16; for (const m of flames) { m.scale.z = 0.5 + k * 0.9; m.scale.x = m.scale.y = 0.7 + k * 0.25; } };
  root.inner = g; root.paint('pearl'); root.engine(0.2); return { root, key, amb };
}

/** 速度尘：随飞行方向拉长的细线 */
export function speedDust(n = 260, S = 34) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = [Math.random() * S, Math.random() * S, Math.random() * S]; p.set(a, i * 6); p.set(a, i * 6 + 3); e[i * 2 + 1] = 1; } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { uCam: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uK: { value: 0 }, uS: { value: S } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aE; uniform vec3 uCam, uVel; uniform float uS; varying float vA; void main(){ vec3 w = mod(position - uCam, uS) - uS * .5; float d = length(w); vA = smoothstep(uS * .5, uS * .22, d) * smoothstep(1.2, 4., d) * mix(1., 0., aE); w += uCam - uVel * aE; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }', fragmentShader: 'varying float vA; uniform float uK; void main(){ gl_FragColor = vec4(vec3(.72,.74,.78) * vA * uK * .7, 1.); }' });
  const l = new THREE.LineSegments(g, m); l.frustumCulled = false; return l;
}

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** 飞行：没有翻滚，方向就是镜头方向；离天体越近自动越慢，不会撞上 */
export class Flight {
  constructor() { this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.speed = 0; this.roll = 0; this.dy = 0; this.dp = 0; this.fwd = new THREE.Vector3(0, 0, -1); this.auto = null; this.mult = 1; this.cap = 0; this.near = null; this.gap = 1e9; this.boostK = 0; this.bump = 0; }
  face(dir) { this.yaw = Math.atan2(-dir.x, -dir.z); this.pitch = Math.asin(clamp(dir.y / (dir.length() || 1), -1, 1)); }
  dir(o = this.fwd) { const c = Math.cos(this.pitch); return o.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }
  /** 自动驾驶停靠点 */
  goal(o, out) {
    const face = v2, m = this.auto && this.auto.kind; if (m === 'far' && this.auto.dir) return out.copy(o.pos).addScaledVector(this.auto.dir, -Math.max(o.r * (o.stop || 3), o.r + 3.2) * (o.ext || 1)); if (m === 'near') { face.copy(this.pos).sub(o.pos).normalize(); if (this.sol && o.id !== 'sun') face.addScaledVector(v3.copy(o.pos).negate().normalize(), 0.55).normalize(); return out.copy(o.pos).addScaledVector(face, o.soft ? o.r * 0.8 : Math.max(o.r * (o.min || 1.13), o.r * 1.12 + 0.9) + 0.5); }
    if (o.face && o.face.some((k) => k)) face.set(...o.face); else { face.copy(this.pos).sub(o.pos).normalize(); if (this.sol && o.id !== 'sun') { v3.copy(o.pos).negate().normalize(); face.multiplyScalar(0.75).addScaledVector(v3, 0.9); face.y += 0.16; } } face.normalize();
    if (o.gate) return out.copy(o.pos); return out.copy(o.pos).addScaledVector(face, Math.max(o.r * (o.stop || 3) * (o.ext ? (1 + o.ext) / 2 : 1), o.r + 3.2) * (this.portrait && !o.soft ? 1.35 : 1));
  }
  update(dt, inp, objs, reg) {
    this.sol = reg.id === 'sol'; this.dir(); let gap = 1e9, near = null;
    for (const o of objs) { if (o.gate) continue; const d = this.pos.distanceTo(o.pos), s = d - o.r * (o.soft ? 0.25 : 1); const ahead = v1.copy(o.pos).sub(this.pos).dot(this.fwd) > -o.r * 0.3, e = Math.max(0.2, s) * (ahead ? 1 : 2.6); if (e < gap) { gap = e; } if (s < (near ? near.s : 1e9)) near = { o, s, d }; }
    this.gap = gap; this.near = near; const top = clamp(gap * 1.15 + 2.6, 3.2, reg.vmax * this.mult) * (this.auto && inp.boost ? 1.6 : 1); let want = 0, turnK = 1; const fc = this.force; if (fc) turnK = 1.25;
    if (this.auto) {
      const a = this.auto, end = this.goal(a.o, v3.clone()), to = v1.copy(end).sub(this.pos), L = to.length(); to.normalize();
      for (const o of objs) { if (o === a.o || o.soft || o.gate) continue; const c = v2.copy(o.pos).sub(this.pos), t = c.dot(to); if (t < 0 || t > L) continue; const R = o.r * (o.ext || 1) * 1.5 + 4, off = c.addScaledVector(to, -t), m = off.length(); if (m < R && t < R * 14) to.addScaledVector(off.normalize(), -(R - m) / R * 1.1).normalize(); }
      { const c = v2.copy(a.o.pos).sub(this.pos), t = c.dot(to), R = (a.kind === 'near' ? a.o.r * 1.1 : a.o.r * 1.6 + 2); if (!a.o.gate && a.kind !== 'near' && t > 0 && t < L) { const off = c.addScaledVector(to, -t), m = off.length(); if (m < R) to.addScaledVector(off.normalize(), -(R - m) / R * 1.2).normalize(); } }
      a.vec = to.clone(); /* 移动方向和机头朝向分开：快到时机头转向目标，船仍然朝停靠点走 */ const done = L < Math.max(1.4, a.o.r * 0.12) && !a.o.gate, turn = !a.o.gate && L < a.o.r * 0.8 + 6; if (L < a.o.r * 0.8 + 6 && !a.o.gate) to.lerp(v2.copy(a.o.pos).sub(this.pos).normalize(), clamp(1.2 - L / (a.o.r * 0.8 + 6), 0, 1)).normalize();
      const ty = Math.atan2(-to.x, -to.z), tp = Math.asin(clamp(to.y, -1, 1)), ey = wrapA(ty - this.yaw), ep = tp - this.pitch; this.dy += (clamp(ey * 3.2, -2.1, 2.1) - this.dy) * Math.min(1, dt * 7); this.dp += (clamp(ep * 3.2, -1.7, 1.7) - this.dp) * Math.min(1, dt * 7);
      const al = turn ? 1 : Math.max(0, 1 - Math.hypot(ey, ep) * 0.9); this.slide = Math.min(1, dt * (L < 60 ? 5 : 3)); want = Math.min(top * (0.3 + al * 0.7) * (al < 0.05 ? 0.15 : 1), L * 1.15 + (a.o.gate ? 22 : 0.6)); if (a.o.gate) want = Math.max(want, 14); a.t += dt; a.eta = L;
      if (done || a.t > 90) { this.auto = null; this.dy = this.dp = 0; a.done && a.done(); }
    } else {
      const k = Math.min(1, dt * 9); this.dy += (-inp.x * 1.55 - this.dy) * k; this.dp += (inp.y * 1.2 - this.dp) * k; want = inp.boost ? top : inp.go ? top * 0.42 * inp.go : 0; if (inp.brake) want = 0; if (fc) want = fc.go ? (inp.boost ? fc.boost : fc.cruise) : 0;
    }
    this.yaw = wrapA(this.yaw + this.dy * dt * turnK + (inp.lookX || 0)); this.pitch = clamp(this.pitch + this.dp * dt * turnK + (inp.lookY || 0), -1.35, 1.35); inp.lookX = inp.lookY = 0;
    const acc = want > this.speed ? 1.5 + this.speed * 0.02 : 3; this.speed += (want - this.speed) * (1 - Math.exp(-dt * acc)); if (this.speed > top && !fc) this.speed = top + (this.speed - top) * Math.exp(-dt * 6); if (this.speed < 0.02) this.speed = 0;
    this.dir(); const mv = this.auto && this.auto.vec ? v2.copy(this.auto.vec).lerp(this.fwd, clamp(this.auto.eta / 40, 0, 0.35)).normalize() : this.fwd; this.vel.copy(mv).multiplyScalar(this.speed); this.pos.addScaledVector(this.vel, dt);
    this.bump = Math.max(0, this.bump - dt * 2); for (const o of objs) { if (o.soft || o.gate) continue; const m = o.r * (o.min || 1.13) * (o.bh ? 1 : 1) + 0.9, d = v1.copy(this.pos).sub(o.pos), L = d.length(); if (L < m) { this.pos.copy(o.pos).addScaledVector(d.normalize(), m); if (this.speed > 3) this.bump = 1; } }
    const lim = reg.limit || 6200; if (this.pos.length() > lim) this.pos.setLength(lim);
    this.roll += (clamp(this.dy * 0.42 + (inp.bank || 0), -0.75, 0.75) - this.roll) * Math.min(1, dt * 5); this.boostK += ((want > 0.5 ? clamp(this.speed / Math.max(top, 1), 0.25, 1) : 0) - this.boostK) * Math.min(1, dt * 4); this.top = top;
  }
  quat(out) { return out.setFromEuler(eu.set(this.pitch, this.yaw, this.roll)); }
}
/** 跟随镜头 */
export class Chase {
  constructor() { this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.fov = 60; this.init = false; }
  update(dt, cam, f, portrait) {
    eu.set(f.pitch, f.yaw, 0); q1.setFromEuler(eu); if (!this.init) { this.q.copy(q1); this.init = true; } this.q.slerp(q1, 1 - Math.exp(-dt * 7));
    const k = f.boostK, back = (portrait ? 3.5 : 2.7) + k * 0.55, up = (portrait ? 0.78 : 0.62), sh = f.bump * 0.05 + (k > 0.85 ? 0.004 : 0); cam.position.set(Math.sin(f.roll) * 0.15, up, back).applyQuaternion(this.q).add(f.pos); if (sh) cam.position.add(v1.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(sh));
    cam.quaternion.copy(this.q); cam.rotateX(portrait ? -0.05 : -0.035); const t = (portrait ? 68 : 56) + k * 9; this.fov += (t - this.fov) * Math.min(1, dt * 3); cam.fov = this.fov;
  }
}
