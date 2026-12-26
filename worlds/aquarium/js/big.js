// 大型海洋动物：鲸鲨、礁蝠鲼、沙丁鱼群、海龟
import * as THREE from "three";
import { pre, tex } from "./real.js";
import { whalePatches, PAD } from "./whale-shape.js";
import { Geo, U, rng, noise3, fbm3, col, clamp, lerp, smooth, solid, outward } from "./gfx.js";
import { sea, tube } from "./corals.js";

const L3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), V = (x, y, z) => new THREE.Vector3(x, y, z);
/* ---------------- 鲸鲨 ---------------- */
export const preWhale = () => pre("w-1-c", "w-2-c", "w-3-c", "w-n");
let wg = null;
function whaleGeo() { if (wg) return wg; const g = new Geo(); for (const p of whalePatches(1)) { const [x0, y0, x1, y1] = p.rect, sd = p.sd || 1; g.grid(p.nu, p.nv, (u, v) => { const q = p.pos(u, v); return { p: [q[0], q[1], q[2] * sd], c: [1, 1, 1], u: x0 + (x1 - x0) * (PAD + u * (1 - 2 * PAD)), w: 1 - (y0 + (y1 - y0) * (PAD + v * (1 - 2 * PAD))) }; }); }
  { const b = whalePatches(1)[0]; g.grid(7, 48, (u, v) => { const q = b.pos(0, v), k = 1 - 0.35 * u - 0.65 * Math.pow(u, 6), d = 0.2 * Math.pow(1 - u, 2.2) + 0.012, r = u > 0.25 && u < 0.8 ? 0.7 + 0.5 * Math.abs(Math.sin(u * 40)) : 1; return { p: [q[0] - u * 0.075, 0.001 + (q[1] - 0.001) * k, q[2] * k], c: [d * 0.95 * r, d * 0.78 * r, d * 0.8 * r], u: 0.3, w: 1 - 0.74 * 0.02 }; }); } /* 口腔：暗，隐约看得见一道道鳃弓 */
  return (wg = outward(g.build())); }
export class WhaleShark {
  constructor(scene, id, size = 9) {
    this.id = id; this.size = size; this.u = { uPh: { value: 0 }, uTurn: { value: 0 } };
    const m = sea(new THREE.MeshStandardMaterial({ map: tex(`w-${id}-c`), normalMap: tex("w-n"), normalScale: new THREE.Vector2(1.2, 1.2), vertexColors: true, roughness: 0.62, envMapIntensity: 0.35, side: THREE.DoubleSide }), { key: "whale" }), b = m.onBeforeCompile;
    m.onBeforeCompile = (s) => { b(s); Object.assign(s.uniforms, this.u); s.vertexShader = "uniform float uPh, uTurn; attribute float aSol; varying float vSol;\n" + s.vertexShader.replace("transformed += sw * aA * 0.09 * uSway;", "vSol = aSol; float k = clamp(0.5 - position.x, 0.0, 1.05); float am = 0.004 + 0.058 * k * k * k; float w = uPh - k * 4.4; transformed.z += sin(w) * am + uTurn * k * k; transformed.x += cos(w) * am * 4.4 * position.z * 0.6; if (abs(position.z) > 0.075 && position.x < 0.36 && position.x > 0.0) transformed.y += sin(uPh * 0.5 + 1.0) * (abs(position.z) - 0.075) * 0.10;"); s.fragmentShader = "varying float vSol;\n" + solid(s.fragmentShader, "vSol > 0.5"); }; m.customProgramCacheKey = () => "sea-whale5";
    this.obj = new THREE.Mesh(whaleGeo(), m); this.obj.scale.setScalar(size); this.obj.frustumCulled = false; scene.add(this.obj); this.pos = V(0, 0, 0); this.yaw = 0; this.obj.visible = false;
  }
  update(dt, sp = 1) { this.u.uPh.value += dt * 1.35 * sp; this.obj.position.copy(this.pos); this.obj.rotation.set(0, this.yaw, this.pitch || 0, "YZX"); }
  /** 鳃后方的识别区（世界坐标） */
  mark(out) { return out.set(0.26, 0.02, 0).multiplyScalar(this.size).applyAxisAngle(_y, this.yaw).add(this.pos); }
}
const _y = V(0, 1, 0);
/* ---------------- 礁蝠鲼 ---------------- */
const mg = {};
function mantaGeo(id) {
  if (mg[id]) return mg[id]; const g = new Geo(), R = rng(id * 31 + 5), dk = col("#15181c"), wh = col("#c9cdca"), gy = col("#545c62"), spots = Array.from({ length: 16 }, () => [(R() - 0.5) * 0.5, (R() - 0.5) * 0.5 - 0.05, 0.012 + R() * 0.02]);
  const le = (a) => 0.36 - 0.05 * a - 0.34 * Math.pow(a, 2.3), te = (a) => -0.36 + 0.26 * Math.pow(a, 0.62) - 0.2 * Math.pow(a, 3.2);
  for (const top of [1, 0]) g.grid(150, 60, (u, v) => { const q = (top ? u : 1 - u) * 2 - 1, a = Math.abs(q), x = lerp(le(a), te(a), v), ch = le(a) - te(a), th = 0.12 * Math.pow(1 - a, 1.5) * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.72)), 0.75) + 0.004 * (1 - a), z = q * 1.02; const mouth = Math.exp(-Math.pow(a / 0.13, 4)) * smooth(0.08, 0, v); let c; const n = fbm3(x * 4, z * 4, id, 3, 3);
    if (top) { const sh = smooth(0.2, 0.08, Math.abs(x - 0.16 + a * 0.35)) * smooth(0.08, 0.2, a) * smooth(0.62, 0.4, a); c = L3(dk, gy, clamp(0.15 + n * 0.5 + smooth(0.8, 1, a) * 0.3, 0, 1)); c = L3(c, wh, sh * 0.75); } else { let k = 0; for (const [sx, sz, r] of spots) k = Math.max(k, 1 - smooth(r * 0.7, r, Math.hypot(x - sx, z - sz))); c = L3(wh, gy, smooth(0.72, 1, a) * 0.8 + smooth(0.85, 1, v) * 0.4); c = L3(c, dk, k); if (Math.abs(q) < 0.22) for (let i = 0; i < 5; i++) c = L3(c, gy, (1 - smooth(0.004, 0.011, Math.abs(x - 0.17 + i * 0.06 + a * 0.2))) * smooth(0.05, 0.08, a) * 0.8); } c = L3(c, [0.01, 0.01, 0.015], mouth * (top ? 0.4 : 1)); void ch; return { p: [x, (top ? th : -th * 0.55) + a * a * 0.05, z], c, A: a }; });
  for (const sd of [1, -1]) { const p = [V(0.33, 0, sd * 0.13), V(0.41, -0.015, sd * 0.145), V(0.49, -0.04, sd * 0.13), V(0.53, -0.075, sd * 0.1)]; tube(g, p, (s) => 0.032 * (1 - s * 0.55), (s) => L3(dk, wh, s * 0.35), { sides: 10 }); } { const p = []; for (let i = 0; i <= 10; i++) p.push(V(-0.34 - i * 0.085, 0.02 - i * 0.002, Math.sin(i * 0.5) * 0.015)); tube(g, p, (s) => 0.018 * (1 - s * 0.85), () => dk, { sides: 7 }); }
  return (mg[id] = g.build());
}
export class Manta {
  constructor(scene, id, size = 3) { this.id = id; this.size = size; this.u = { uPh: { value: id * 2 } }; const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.2, envMapIntensity: 0.4, side: THREE.DoubleSide }); sea(m, { key: "manta", poly: 0, wear: 0 }); const b = m.onBeforeCompile; m.onBeforeCompile = (s) => { b(s); s.uniforms.uPh = this.u.uPh; s.vertexShader = "uniform float uPh;\n" + s.vertexShader.replace("transformed += sw * aA * 0.09 * uSway;", "float az = abs(position.z); transformed.y += sin(uPh - az * 1.7 + position.x * 0.8) * pow(az, 1.55) * 0.42 + sin(uPh) * -0.03; transformed.z *= 1.0 - 0.08 * az * abs(sin(uPh - 0.8)); if (position.x < -0.36) transformed.z += sin(uPh * 0.6 + position.x * 5.0) * 0.05 * (-0.36 - position.x);"); }; m.customProgramCacheKey = () => "sea-manta2"; this.obj = new THREE.Mesh(mantaGeo(id), m); this.obj.scale.setScalar(size); scene.add(this.obj); this.pos = V(0, 0, 0); this.yaw = 0; this.roll = 0; this.pitch = 0; this.obj.visible = false; }
  update(dt, sp = 1) { this.u.uPh.value += dt * 1.9 * sp; this.obj.position.copy(this.pos); this.obj.rotation.set(this.roll, this.yaw, this.pitch, "YZX"); }
  mark(out) { return out.copy(this.pos); }
}
/* ---------------- 沙丁鱼群：位置完全由顶点着色器推算 ---------------- */
export function sardines(scene, n = 620) {
  const g = new Geo(), bk = col("#2c4654"), sv = col("#aab8bc"); g.grid(9, 7, (u, v) => { const a = v * 6.2832, w = 0.105 * Math.pow(Math.sin(Math.PI * (0.05 + 0.86 * u)), 0.75), s = Math.sin(a); return { p: [0.5 - u * 0.84, s * w * (s > 0 ? 0.95 : 1.1), Math.cos(a) * w * 0.42], c: L3(sv, bk, smooth(0.15, 0.5, s)) }; }); g.grid(2, 4, (u, v) => { const k = v * 2 - 1; return { p: [-0.33 - u * 0.17 * (0.45 + 0.55 * Math.abs(k)), k * 0.12 * u + k * 0.02, 0], c: bk }; });
  const geo = new THREE.InstancedBufferGeometry(), b = g.build(); geo.index = b.index; for (const k of ["position", "normal", "color"]) geo.setAttribute(k, b.attributes[k]); const S = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) S[i] = Math.random(); geo.setAttribute("aI", new THREE.InstancedBufferAttribute(S, 4)); geo.instanceCount = n;
  const u = { uTime: U.uTime, uC: { value: V(0, 3, -7) }, uR: { value: 1 }, uFog: { value: new THREE.Color() }, uL: { value: new THREE.Color("#cfeaff") }, uFar: { value: 40 }, uFear: { value: V(0, -99, 0) } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `attribute vec4 aI; attribute vec4 color; uniform float uTime, uR; uniform vec3 uC, uFear; varying vec3 vC, vN2, vV2; varying float vD;
    vec3 pos(float t){ float h = aI.y * 2.0 - 1.0; float r = (0.7 + 1.5 * sqrt(aI.z)) * (1.15 - 0.55 * h * h) * uR; float a = aI.x * 6.2832 + t * (0.55 + 0.25 * aI.w) + h * 1.3; vec3 p = vec3(cos(a) * r * 1.25, h * 1.9 * uR + 0.3 * sin(t * 0.7 + aI.x * 9.0), sin(a) * r); p.x += sin(t * 0.23 + h) * 0.8; p += uC; vec3 d = p - uFear; float l = length(d); p += d / max(l, 0.01) * smoothstep(3.2, 0.6, l) * 2.2; return p; }
    void main(){ vec3 p0 = pos(uTime), f = normalize(pos(uTime + 0.05) - p0); vec3 s = normalize(cross(f, vec3(0.0, 1.0, 0.0))), up = cross(s, f); vec3 q = position * (0.36 + 0.1 * aI.w); q.z += sin(uTime * 13.0 + aI.x * 40.0 - (0.5 - position.x) * 5.0) * 0.035 * (0.6 - position.x); mat3 M = mat3(f, up, s); vec4 mv = viewMatrix * vec4(p0 + M * q, 1.0); vN2 = normalize(mat3(viewMatrix) * M * normal); vV2 = normalize(-mv.xyz); vC = color.rgb; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: "uniform vec3 uFog, uL; uniform float uFar; uniform vec2 uN; varying vec3 vC, vN2, vV2; varying float vD; uniform float uNear; void main(){ vec3 n = normalize(vN2); if (dot(n, vV2) < 0.0) n = -n; float up = 0.5 + 0.5 * n.y; float sp = pow(max(dot(reflect(-normalize(vec3(0.25, 0.8, 0.5)), n), vV2), 0.0), 18.0); vec3 c = vC * uL * (0.25 + 0.75 * up) + uL * sp * 0.55; c = mix(c, uFog * 1.6, 0.22); float f = clamp((vD - uNear) / (uFar - uNear), 0.0, 1.0); gl_FragColor = vec4(mix(c, uFog, f), 1.0); }" }));
  u.uNear = { value: 10 }; m.frustumCulled = false; scene.add(m); return { m, u };
}
