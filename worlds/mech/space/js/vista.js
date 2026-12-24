/*
 * 远处和战场边上的东西：蚀巢与蚀的舰队、沉没的护航船、潮晶、远方交火、往来的小艇。
 * 全是看的，不参与碰撞：大件都放在战场边界以外，潮晶长在真实的石头表面上。
 */
import * as THREE from "three";
import { Kit3 } from "../../js/arms.js";
import { SITES, CARRIER, PORT, rng } from "./world.js";
import { ACT, L as LAY } from "./acts.js";

const V = THREE.Vector3;
export const NEST = new V(2700, 1750, 5600);
/** 每一关的色调：星云两色、环带、潮晶 */
export const MOODS = LAY ? LAY.moods : [
  { a: [0.015, 0.105, 0.135], b: [0.125, 0.035, 0.085], ring: [1.12, 0.93, 0.74], c: [0.25, 1.5, 1.7] },
  { a: [0.020, 0.075, 0.130], b: [0.170, 0.085, 0.025], ring: [1.10, 0.98, 0.78], c: [0.3, 1.6, 1.2] },
  { a: [0.075, 0.030, 0.165], b: [0.015, 0.085, 0.150], ring: [0.80, 0.82, 1.18], c: [1.0, 0.6, 2.2] },
  { a: [0.170, 0.030, 0.025], b: [0.165, 0.075, 0.020], ring: [1.18, 0.72, 0.60], c: [2.0, 0.7, 0.35] },
];
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

export function createVista(W, tier, riftMat) {
  const g = new THREE.Group(), low = tier.name === "low", R = rng(41), rr = (a, b) => a + (b - a) * R(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new V(), S = new V(), uT = { value: 0 }, uC = { value: new THREE.Color(0.25, 1.5, 1.7) };
  const BLK = [0.028, 0.026, 0.032], BL2 = [0.055, 0.050, 0.058], ON = [1, 1, 1], ST = [0.20, 0.215, 0.23], RU = [0.23, 0.13, 0.08], PA = [0.42, 0.42, 0.40];
  const lit = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.6, side: THREE.DoubleSide }), red = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color(4.2, 0.75, 0.2) }), warm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color(2.4, 1.5, 0.7) });
  const kit = (f) => { const k = new Kit3(); f(k); return k.build([1, 1, 1], 1).children.map((m) => m.geometry); };
  const inst = (geos, mats, list) => geos.map((q, i) => { const m = new THREE.InstancedMesh(q, mats[i], list.length); list.forEach((x, j) => m.setMatrixAt(j, x)); m.frustumCulled = false; m.receiveShadow = m.castShadow = false; g.add(m); return m; });

  // —— 蚀巢：巨大的裂口，外面一圈黑色的爪 ——
  const nest = new THREE.Group(); nest.position.copy(NEST); g.add(nest); const rift = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), riftMat); rift.scale.set(1250, 2100, 1); rift.frustumCulled = false; rift.renderOrder = -40; nest.add(rift);
  { const claw = kit((k) => { const pts = []; for (let i = 0; i <= 9; i++) { const u = i / 9; pts.push([-200 + u * 1250, 190 * (1 - u) + 6, 260 * (1 - u) + 8, 0, 640 + 760 * Math.sin(u * 2.75) - u * 420]); } k.loft(pts, BLK, { c: 0.16 }); k.loft(pts.slice(1, 9).map(([t, w, h, x, y]) => [t, w * 0.16, h * 0.3, x, y - h * 0.5]), ON, { glow: true, c: 0.1 }); k.loft([[-260, 60, 90, 0, 480], [-40, 190, 260, 0, 600], [120, 120, 180, 0, 690]], BL2, { c: 0.2 }); });
    const L = []; for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + rr(-0.16, 0.16); L.push(new THREE.Matrix4().compose(new V(), Q.setFromEuler(E.set(0, 0, a)).clone(), S.setScalar(rr(0.7, 1.2)))); } for (const m of inst(claw, [lit, red], L)) nest.add(m); nest.lookAt(0, 0, 1200); }
  // —— 蚀的舰队：刀形的黑船，舷侧一道红缝，慢慢往这边压 ——
  const fleet = new THREE.Group(); g.add(fleet);
  { const ship = kit((k) => { k.loft([[-120, 26, 20], [-90, 46, 34], [10, 38, 26, 0, 4], [150, 3, 4, 0, 10]], BLK, { c: 0.18 }).loft([[-110, 14, 30, 0, 24], [-40, 18, 44, 0, 34], [30, 4, 10, 0, 24]], BL2, { c: 0.15 }).loft([[-126, 16, 10], [-118, 20, 14]], ON, { glow: true }); for (const s of [1, -1]) k.loft([[-100, 5, 16, 24 * s, 0], [-50, 8, 60, 44 * s, -14], [40, 2, 6, 60 * s, -36]], BLK, { c: 0.1 }).loft([[-70, 1.6, 2.6, 23.5 * s, 4], [90, 1, 1.6, 9.5 * s, 9]], ON, { glow: true, c: 0.1 }); });
    const L = [], F = new V().sub(NEST).normalize(); for (let i = 0; i < (low ? 9 : 17); i++) { const u = rr(0.06, 0.42), p = NEST.clone().multiplyScalar(1 - u).add(new V(rr(-900, 900), rr(-420, 520), rr(-500, 500))); L.push(new THREE.Matrix4().compose(p, Q.setFromUnitVectors(P.set(0, 0, 1), new V(F.x + rr(-0.12, 0.12), F.y + rr(-0.05, 0.05), F.z).normalize()).clone(), S.setScalar(rr(1.0, 2.6)))); } for (const m of inst(ship, [lit, red], L)) fleet.add(m); }

  // —— 四十年前沉在这里的护航船：断开的肋骨、剥落的甲板，还有几盏没灭的灯 ——
  { const hulk = kit((k) => { for (let i = 0; i < 11; i++) { const z = -78 + i * 13, r = 19 * Math.sin(0.55 + i * 0.2) + 6, a0 = i * 0.7 % 6.28; k.ring(0, r, 2.2, i % 3 ? ST : RU, { glow: false, axis: "z", z, n: 14, a0, a1: a0 + 3.4 + (i * 37 % 10) * 0.26 }); } k.loft([[-92, 7, 5, 0, -14], [0, 9, 6, 0, -19], [62, 5, 4, 0, -14]], ST).loft([[-98, 20, 22], [-70, 26, 28], [-52, 22, 24]], PA, { c: 0.35 }).loft([[-112, 14, 14], [-96, 18, 18]], RU, { c: 0.4 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, z = -46 + i * 12; k.loft([[z, 2, 15, 0, 22], [z + 17, 2, 12, 0, 23]], i % 2 ? PA : RU, { rot: a, c: 0.06 }); } k.loft([[52, 12, 12, 0, 0], [66, 18, 15, 0, 0], [92, 5, 6, 0, 3]], PA, { c: 0.3 }); for (let i = 0; i < 7; i++) k.loft([[-82 + i * 4, 1.4, 1.2, 13.4, 3], [-80 + i * 4, 1.4, 1.2, 13.4, 3]], ON, { glow: true }); k.loft([[70, 10, 1, 0, 8], [78, 8, 1, 0, 6.6]], ON, { glow: true }); });
    const L = [], bad = (p) => p.distanceTo(CARRIER.p) < 620 || p.distanceTo(PORT) < 900 || SITES.some((s) => p.distanceTo(s.p) < s.r + 130); for (const s of SITES) for (let i = 0, n = 0; i < 40 && n < (low ? 2 : 4); i++) { const a = rr(0, 6.283), d = s.r + rr(150, 420), p = new V(s.p.x + Math.cos(a) * d, s.p.y + rr(-130, 200), s.p.z + Math.sin(a) * d); if (bad(p)) continue; n++; L.push(new THREE.Matrix4().compose(p, Q.setFromEuler(E.set(rr(-0.7, 0.7), rr(0, 6.28), rr(-1.4, 1.4))).clone(), S.setScalar(rr(0.9, 2.1)))); } inst(hulk, [lit, warm], L); }

  // —— 潮晶：长在石头上，一簇一簇发光 ——
  { const geo = kit((k) => { for (const [x, y, h, w] of [[0, 0, 1, 0.24], [0.24, 0.1, 0.62, 0.17], [-0.22, 0.14, 0.7, 0.16], [0.06, -0.25, 0.5, 0.15], [-0.1, 0.3, 0.42, 0.12]]) k.loft([[-0.15, w, w, x, y], [h * 0.7, w * 0.85, w * 0.85, x * 1.7, y * 1.7], [h, 0.01, 0.01, x * 1.9, y * 1.9]], ON, { glow: true, c: 0.42 }); })[0];
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT, uC }, vertexShader: "varying vec3 vN, vE; varying float vH, vP; void main(){ mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.0); vH = position.z; vP = instanceMatrix[3].x + instanceMatrix[3].z; vN = normalize(mat3(m) * normal); vE = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: "varying vec3 vN, vE; varying float vH, vP; uniform float uT; uniform vec3 uC; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vE))), 2.0); float b = 0.75 + 0.25 * sin(uT * 1.3 + vP); vec3 c = uC * (0.16 + 0.55 * f + 0.55 * smoothstep(0.1, 1.0, vH)) * b + vec3(0.7) * f * f * 0.5; gl_FragColor = vec4(c, 1.0); }" });
    const L = [], O = [], big = W.rocks.filter((r) => r.r > 9); for (let i = 0; i < 700 && L.length < (low ? 80 : 240); i++) { const r = big[Math.floor(R() * big.length)]; P.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); const a = r.c.clone().addScaledVector(P, r.r * 1.15), h = W.seg(a, r.c); if (h > 1 || h < 0.02) continue; const at = a.clone().lerp(r.c, h + 0.02); for (let j = 0, n = 1 + Math.floor(R() * 3); j < n; j++) { const s = r.r * rr(0.10, 0.26), d = P.clone().add(new V(rr(-0.4, 0.4), rr(-0.4, 0.4), rr(-0.4, 0.4))).normalize(); L.push(new THREE.Matrix4().compose(at, Q.setFromUnitVectors(S.set(0, 0, 1), d).clone(), new V(s, s, s * rr(0.9, 1.6)))); } O.push(at, r.r); }
    inst([geo], [mat], L);
    // 每簇外面一团柔光（四边形，不用点精灵：苹果手机上点的大小有上限）
    const n = O.length / 2, q = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(2, 2); q.index = b.index; q.setAttribute("position", b.attributes.position); const d = new Float32Array(n * 4); for (let i = 0; i < n; i++) d.set([O[i * 2].x, O[i * 2].y, O[i * 2].z, O[i * 2 + 1] * 0.5], i * 4); q.setAttribute("d", new THREE.InstancedBufferAttribute(d, 4)); q.instanceCount = n;
    const h = new THREE.Mesh(q, new THREE.ShaderMaterial({ ...ADD, uniforms: { uT, uC }, vertexShader: "attribute vec4 d; varying vec2 vU; varying float vK; uniform float uT; void main(){ vU = position.xy; vec4 m = viewMatrix * vec4(d.xyz, 1.0); vK = smoothstep(4.0, 30.0, -m.z) * (0.75 + 0.25 * sin(uT * 1.3 + d.x + d.z)); m.xy += position.xy * d.w; m.z += d.w * 0.4; gl_Position = projectionMatrix * m; }", fragmentShader: "varying vec2 vU; varying float vK; uniform vec3 uC; void main(){ float a = max(0.0, 1.0 - length(vU)); gl_FragColor = vec4(uC * a * a * a * 0.30 * vK, 1.0); }" })); h.frustumCulled = false; h.renderOrder = 3; g.add(h); }

  // —— 远方交火的闪光、往来长明号和灯台港的小艇 ——
  { const N = low ? 60 : 130, p = new Float32Array(N * 3), e = new Float32Array(N * 3), k = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const boat = i < N * 0.28; if (boat) { P.copy(CARRIER.p).add(new V(rr(-90, 90), rr(30, 120), rr(-160, 120))); S.copy(PORT).add(new V(rr(-120, 120), rr(-160, 160), rr(-120, 120))); } else { const u = rr(0.12, 0.5); P.copy(NEST).multiplyScalar(1 - u).add(new V(rr(-1100, 1100), rr(-500, 600), rr(-500, 500))); S.copy(P); } p.set(P.toArray(), i * 3); e.set(S.toArray(), i * 3); k.set([boat ? 1 : 0, R() * 100, rr(0.6, 1.6), R()], i * 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.BufferAttribute(p, 3)); q.setAttribute("e", new THREE.BufferAttribute(e, 3)); q.setAttribute("k", new THREE.BufferAttribute(k, 4));
    const m = new THREE.Points(q, new THREE.ShaderMaterial({ ...ADD, uniforms: { uT }, vertexShader: "attribute vec3 e; attribute vec4 k; varying vec3 vC; uniform float uT; void main(){ float t = uT * k.z; vec3 q = position; if (k.x > 0.5) { q = mix(position, e, fract(uT * 0.012 * k.z + k.w)); vC = k.w > 0.5 ? vec3(1.8, 1.3, 0.7) : vec3(0.7, 1.6, 1.8); gl_PointSize = 3.5; } else { float c = floor(t * 0.7 + k.y), f = fract(t * 0.7 + k.y), h = fract(sin(c * 12.9 + k.y) * 43758.5); q += (vec3(h, fract(h * 7.0), fract(h * 13.0)) - 0.5) * 420.0; float b = step(0.45, h) * exp(-f * 9.0); vC = mix(vec3(5.0, 1.6, 0.5), vec3(1.4, 3.6, 4.4), step(0.72, k.w)) * b; gl_PointSize = 3.0 + 11.0 * b; } gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }", fragmentShader: "varying vec3 vC; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float a = max(0.0, 1.0 - dot(p, p)); gl_FragColor = vec4(vC * a * a, 1.0); }" })); m.frustumCulled = false; m.renderOrder = 4; g.add(m); }

  const c0 = new THREE.Color();
  return { group: g, update(cam, t, mood, dt) { uT.value = t % 3600; const k = 1 - Math.exp(-dt * 0.8), m = MOODS[mood] || MOODS[0]; uC.value.lerp(c0.setRGB(...m.c), k); rift.quaternion.copy(nest.quaternion).invert().multiply(cam.quaternion); riftMat.uniforms.uT.value = t * 0.35; riftMat.uniforms.uO.value = 0.42 + 0.16 * Math.sin(t * 0.23); { const k2 = LAY ? LAY.sky[mood] || LAY.sky[0] : "ring"; fleet.visible = k2 !== "earth"; nest.visible = k2 === "ring"; } fleet.position.set(-Math.sin(t * 0.01) * 60, Math.sin(t * 0.05) * 8, -Math.min(500, t * 0.4)); } };
}
