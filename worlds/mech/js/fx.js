/*
 * 特效：GPU 粒子（出生后全在显卡里算）、光束 / 弹道 / 导弹尾迹、推进尾焰、刀光、冲击球、碎片
 * 爆炸走「动画作画」的路子：先一帧白球，再硬边火团，然后烟，最后是火星和水柱。
 */
import * as THREE from "three";

const R = Math.random, rr = (a, b) => a + (b - a) * R();
const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
float fb(vec2 p){ return ns(p) * 0.55 + ns(p * 2.1 + 7.3) * 0.28 + ns(p * 4.3 + 1.7) * 0.17; }`;

export const T = { GLOW: 0, FIRE: 1, SPARK: 2, MIST: 3, RING: 4, FLAT: 5, STAR: 6, SMOKE: 7 };

export function createFX(scene, W, tierK = 1, layerHide = []) {
  const uTime = { value: 0 }, add = (o) => { o.frustumCulled = false; scene.add(o); return o; };
  const quad = new THREE.PlaneGeometry(2, 2);

  // ———— 粒子 ————
  const N = Math.round(2200 * tierK), at = {}, mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const pg = new THREE.InstancedBufferGeometry(); pg.index = quad.index; pg.setAttribute("position", quad.attributes.position); pg.setAttribute("uv", quad.attributes.uv);
  for (const [k, n] of [["aP", 4], ["aV", 4], ["aC", 4], ["aS", 4], ["aG", 2]]) pg.setAttribute(k, (at[k] = mk(n)));
  at.aP.array.fill(-1e3); pg.instanceCount = N;
  const uMe = { value: new THREE.Vector4(0, 0, 0, 0) }; /* 自己机体的位置；w > 0 时，挡在镜头和机体之间的大团火光变淡 */
  const pm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uTime, uSunC: { value: new THREE.Color(1.5, 0.95, 0.68) }, uAmb: { value: new THREE.Color(0.42, 0.36, 0.46) }, uNear: { value: 0 }, uHot: { value: 0 }, uMe },
    vertexShader: `attribute vec4 aP, aV, aC, aS; attribute vec2 aG; uniform float uTime, uNear; uniform vec4 uMe; varying vec2 vU; varying vec4 vC; varying vec4 vD; varying float vN;
      void main(){ vN = 1.0; float age = uTime - aP.w, k = age / aV.w; vU = uv; vC = aC; float ty = floor(aS.z + 0.5); vD = vec4(k, ty, aS.w, age);
        if (k < 0.0 || k >= 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
        float dr = max(aG.y, 0.001); vec3 p = aP.xyz + aV.xyz * (1.0 - exp(-dr * age)) / dr - vec3(0.0, 0.5 * aG.x * age * age, 0.0);
        float e = 1.0 - pow(max(1.0 - k, 0.0), 3.0); float s = mix(aS.x, aS.y, (ty == 4.0 || ty == 5.0 || ty == 1.0 || ty == 7.0) ? e : k);
        if (ty == 5.0) { vec3 q = p + vec3(position.x, 0.0, position.y) * s; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); return; }
        vec4 mv = viewMatrix * vec4(p, 1.0);
        if (ty == 2.0) { vec3 v = aV.xyz * exp(-dr * age) - vec3(0.0, aG.x * age, 0.0); vec3 vv = (viewMatrix * vec4(v, 0.0)).xyz; vec2 d = normalize(vv.xy + vec2(1e-5)); float L = s * (1.0 + length(v) * 0.10); mv.xy += d * position.y * L + vec2(d.y, -d.x) * position.x * s * 0.34; }
        else { float a = aS.w * 6.283 + (ty == 6.0 || ty == 0.0 ? 0.0 : age * (aS.w - 0.5) * 1.2); mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a)); if (ty == 6.0) r = mat2(1.0, 0.0, 0.0, 1.0); mv.xy += r * position.xy * s; mv.z += (ty == 0.0 || ty == 6.0) ? 0.6 : 0.0; if (uNear > 0.0 && ty != 2.0) { float z = -(viewMatrix * vec4(p, 1.0)).z, q = smoothstep(0.8, 6.0, z / max(s, 0.5)); q = mix(1.0, 0.03 + 0.97 * q, smoothstep(2.5, 6.0, s)); vN = q; }
          if (uMe.w > 0.0) { vec3 m = (viewMatrix * vec4(uMe.xyz, 1.0)).xyz, o = (viewMatrix * vec4(p, 1.0)).xyz; if (o.z > m.z - 5.0 && o.z < -0.5) { float f = m.z / o.z, R = 7.0 + s * 0.6 * f; vN *= mix(1.0, 0.14, uMe.w * smoothstep(1.6, 4.5, s) * (1.0 - smoothstep(R * 0.7, R * 1.15, length(o.xy * f - m.xy)))); } } }
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vU; varying vec4 vC; varying vec4 vD; varying float vN; uniform vec3 uSunC, uAmb; uniform float uTime, uHot; ${NOISE}
      void main(){ vec2 p = vU * 2.0 - 1.0; float r = length(p), k = vD.x, a = 0.0; vec3 c = vC.rgb; int ty = int(vD.y + 0.5); float ad = vC.a, solid = step(vC.a, -0.5); /* ad = -1：实色，亮地面上也有颜色 */
        if (ty == 0) { a = pow(max(1.0 - r, 0.0), 2.2) * (1.0 - k); ad = 1.0 - 0.8 * solid; }
        else if (ty == 1) { float n = fb(p * 1.6 + vD.z * 37.0 + vec2(0.0, -vD.w * 0.8)); float ed = (1.0 - r) * 1.25 + n * 0.9 - 0.62 - k * k * 1.15; a = smoothstep(0.0, 0.07, ed) * smoothstep(1.0, 0.94, r); float ht = clamp(ed * 1.5 + (1.0 - k) * 0.9 - 0.45 - k * 0.8, 0.0, 1.0);
          vec3 sm = mix(uAmb * 0.22, uSunC * 0.34, smoothstep(-0.6, 0.8, n * 1.4 - 0.5 + p.y * 0.5)); if (uHot > 0.5) { float g = fb(p * 3.4 + vD.z * 19.0 - vec2(0.0, vD.w * 0.5)); a = smoothstep(0.0, 0.16, ed + (g - 0.5) * 0.34) * smoothstep(1.0, 0.86, r) * (1.0 - k * k * 0.55); ht = clamp(ht - 0.10 + (g - 0.5) * 0.75, 0.0, 1.0); sm = vec3(dot(sm, vec3(0.34))) * vec3(1.0, 0.95, 0.92) * mix(0.22, 1.15, smoothstep(0.25, 0.8, g * 0.75 + p.y * 0.3 + 0.12)); } vec3 f = ht > 0.72 ? mix(vec3(6.0, 4.4, 2.2) * mix(vec3(0.34, 0.24, 0.12), vec3(1.0), smoothstep(0.6, 1.2, vC.r)), vec3(3.6, 1.9, 0.62), uHot) : ht > 0.42 ? vC.rgb * 3.6 : vC.rgb * 1.5; c = mix(sm, f, smoothstep(0.10, 0.20, ht)); ad = 0.0; }
        else if (ty == 7) { float n = fb(p * 1.5 + vD.z * 41.0 - vec2(0.0, vD.w * 0.25)); float ed = (1.0 - r) * 1.2 + n - 0.70; a = smoothstep(0.0, 0.45, ed) * smoothstep(1.0, 0.7, r) * (1.0 - k) * smoothstep(0.0, 0.08, k) * 0.75; c = mix(uAmb, uSunC, smoothstep(0.25, 0.75, n + p.y * 0.25)) * vC.rgb; }
        else if (ty == 2) { float w = abs(p.x), h = abs(p.y); a = smoothstep(1.0, 0.0, w) * smoothstep(1.0, 0.2, h); a *= a; a *= (1.0 - k * k); c *= mix(vec3(1.0), vec3(1.9, 1.75, 1.5) * (1.0 - k) * (1.0 - k) + vec3(1.0, 0.72, 0.5), uHot * (1.0 - solid)); ad = 1.0 - 0.8 * solid; }
        else if (ty == 3) { float n = fb(p * 2.4 + vD.z * 23.0); float ed = (1.0 - r) * 1.3 + n * 1.1 - 0.80 - k * 0.55; a = smoothstep(0.0, 0.22, ed) * smoothstep(1.0, 0.82, r) * (1.0 - k) * 0.72; c = mix(uAmb * 1.3, uSunC * 1.05, smoothstep(0.2, 0.75, n + p.y * 0.35)) * vC.rgb; }
        else if (ty == 4) { float w = mix(0.22, 0.03, k); a = smoothstep(w, 0.0, abs(r - 1.0 + w)) * (1.0 - k) * (1.0 - k * (1.0 - solid)); ad = 1.0 - 0.85 * solid; }
        else if (ty == 5) { float n = fb(p * 7.0 + vD.z * 9.0); float w = mix(0.30, 0.10, k); a = smoothstep(w, 0.0, abs(r - 1.0 + w)) * smoothstep(0.25, 0.65, n + (1.0 - k) * 0.3) * (1.0 - k); }
        else { float s = max(0.0, 1.0 - abs(p.x) * 1.02) * exp(-abs(p.y) * 26.0) + max(0.0, 1.0 - abs(p.y) * 1.02) * exp(-abs(p.x) * 26.0) + exp(-r * r * 26.0) * 1.4; float q = 1.0 - k; a = s * q * smoothstep(0.0, 0.12, k + 0.05); ad = 1.0 - 0.7 * solid; }
        a *= vN; if (a < 0.003) discard; a = min(a, 1.5); gl_FragColor = vec4(c * a, min(a, 1.0) * (1.0 - ad)); }`,
  });
  const pts = add(new THREE.Mesh(pg, pm)); pts.renderOrder = 20;
  let cur = 0, lo = 1e9, hi = -1;
  function emit(x, y, z, vx, vy, vz, life, s0, s1, type, r, g, b, { grav = 0, drag = 0.001, ad = 0, delay = 0 } = {}) {
    const i = cur; cur = (cur + 1) % N; if (i < lo) lo = i; if (i > hi) hi = i; if (cur === 0) { lo = 0; hi = N - 1; }
    at.aP.array.set([x, y, z, uTime.value + delay], i * 4); at.aV.array.set([vx, vy, vz, life], i * 4); at.aC.array.set([r, g, b, ad], i * 4); at.aS.array.set([s0, s1, type, R()], i * 4); at.aG.array.set([grav, drag], i * 2);
  }

  pts.onAfterRender = () => { lo = 1e9; hi = -1; }; // 画过一次才算传完，掉帧也不会丢粒子

  // ———— 线段（光束、弹道、尾迹）————
  const LN = 900, la = {}, lk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(LN * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const lg = new THREE.InstancedBufferGeometry(); lg.index = quad.index; lg.setAttribute("position", quad.attributes.position); lg.setAttribute("uv", quad.attributes.uv);
  for (const [k, n] of [["aA", 4], ["aB", 4], ["aC", 4]]) lg.setAttribute(k, (la[k] = lk(n)));
  const lm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uMe },
    vertexShader: `attribute vec4 aA, aB, aC; uniform vec4 uMe; varying vec2 vU; varying vec4 vC; void main(){ vU = uv; vC = aC; vec4 a = viewMatrix * vec4(aA.xyz, 1.0), b = viewMatrix * vec4(aB.xyz, 1.0); if (a.z > -0.6 && b.z > -0.6) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
      if (a.z > -0.6) a = mix(b, a, (b.z + 0.6) / (b.z - a.z)); if (b.z > -0.6) b = mix(a, b, (a.z + 0.6) / (a.z - b.z));
      vec2 sa = a.xy / -a.z, sb = b.xy / -b.z; vec2 d = sb - sa; float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0, 1.0); vec2 n = vec2(d.y, -d.x); float cap = mod(aC.a + 0.1, 2.0) > 0.9 ? 1.0 : 0.0;
      vec4 m = uv.y > 0.5 ? b : a; float w = uv.y > 0.5 ? aB.w : aA.w; m.xy += n * position.x * w + d * (uv.y * 2.0 - 1.0) * w * cap; if (uMe.w > 0.0 && max(aA.w, aB.w) > 1.5) { /* 粗光柱挡在机体前面时变淡 */ vec3 q = (viewMatrix * vec4(uMe.xyz, 1.0)).xyz, e = b.xyz - a.xyz; vec3 o = a.xyz + e * clamp(dot(q - a.xyz, e) / max(dot(e, e), 1e-4), 0.0, 1.0); if (o.z > q.z - 5.0 && o.z < -0.5) { float f = q.z / o.z, R = 6.0 + max(aA.w, aB.w) * f; vC.rgb *= mix(1.0, 0.3, uMe.w * (1.0 - smoothstep(R * 0.7, R * 1.2, length(o.xy * f - q.xy)))); } }
      gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec2 vU; varying vec4 vC; void main(){ float x = abs(vU.x * 2.0 - 1.0); float a = pow(max(1.0 - x, 0.0), 1.6); float so = step(1.5, vC.a); if (mod(vC.a + 0.1, 2.0) > 0.9) { float y = abs(vU.y * 2.0 - 1.0); a *= smoothstep(1.0, 0.55, y); } else if (so > 0.5) a *= smoothstep(0.0, 0.25, vU.y); vec3 c = vC.rgb * a + vec3(1.0) * smoothstep(0.55, 0.95, a) * dot(vC.rgb, vec3(0.4)); gl_FragColor = vec4(c, so * smoothstep(0.0, 0.45, a) * 0.92); }` }); /* 第四个数：0 直头、1 圆头；+2 = 实色 */
  const lines = add(new THREE.Mesh(lg, lm)); lines.renderOrder = 21; let ln = 0;
  const line = (a, b, wa, wb, r, g, bl, cap = 1) => { if (ln >= LN) return; la.aA.array.set([a.x, a.y, a.z, wa], ln * 4); la.aB.array.set([b.x, b.y, b.z, wb], ln * 4); la.aC.array.set([r, g, bl, cap], ln * 4); ln++; };

  // ———— 推进尾焰 ————
  const PN = 14, prof = [[0.0, 0], [0.55, 0], [0.85, 0.05], [1.0, 0.16], [0.82, 0.36], [0.45, 0.68], [0.0, 1]].map(([x, y]) => new THREE.Vector2(x, y));
  const plG = new THREE.LatheGeometry(prof, 14); const plM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime, uCol: { value: new THREE.Color(0.3, 0.8, 1) } },
    vertexShader: `varying vec3 vN, vV; varying vec2 vU; varying float vK; attribute float aK; uniform float uTime; void main(){ vU = vec2(uv.x, position.y); vK = aK; vec3 p = position; p.xz *= 1.0 + 0.10 * sin(uTime * 61.0 + position.y * 14.0 + aK * 40.0); p.y *= 0.92 + 0.10 * sin(uTime * 83.0 + aK * 91.0); vec4 w = instanceMatrix * vec4(p, 1.0); vec4 mv = modelViewMatrix * w; vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN, vV; varying vec2 vU; varying float vK; uniform vec3 uCol; uniform float uTime; ${NOISE} void main(){ float f = abs(dot(normalize(vN), vV)); float y = vU.y; float n = ns(vec2(vU.x * 9.0, y * 5.0 - uTime * 16.0)); float a = pow(f, 1.6) * (1.0 - y) * (0.65 + 0.6 * n); float core = pow(f, 4.0) * smoothstep(0.62, 0.0, y); float mach = 0.7 + 0.5 * smoothstep(0.55, 1.0, sin(y * 34.0) * 0.5 + 0.5) * (1.0 - y); vec3 c = uCol * a * 2.6 + vec3(1.0, 0.97, 0.92) * core * 3.2 * mach; gl_FragColor = vec4(c * vK, 1.0); }` });
  const plume = add(new THREE.InstancedMesh(plG, plM, PN)); const pk = new THREE.InstancedBufferAttribute(new Float32Array(PN), 1); plG.setAttribute("aK", pk); plume.renderOrder = 19;
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), Z0 = new THREE.Matrix4().makeScale(0, 0, 0), Y = new THREE.Vector3(0, 1, 0);

  // ———— 刀光 ————
  const BN = 26, bg = new THREE.BufferGeometry(), bp = new Float32Array(BN * 6), bu = new Float32Array(BN * 4), bi = []; for (let i = 0; i < BN - 1; i++) bi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  bg.setAttribute("position", new THREE.BufferAttribute(bp, 3)); bg.setAttribute("uv", new THREE.BufferAttribute(bu, 2)); bg.setIndex(bi);
  const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime, uCol: { value: new THREE.Color(0.3, 0.8, 1) }, uK: { value: 0 } }, vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vU; uniform vec3 uCol; uniform float uK, uTime; ${NOISE} void main(){ float a = vU.x, e = vU.y; float n = fb(vec2(a * 5.0, e * 9.0)); float body = smoothstep(a * 0.95, 1.0, e + n * 0.18) * (1.0 - a); float edge = smoothstep(0.86, 0.98, e) * (1.0 - a); float ink = step(0.5, body + n * 0.35 - 0.1); vec3 c = uCol * body * 1.9 + uCol * ink * (1.0 - a) * 0.9 + vec3(1.0) * edge * 2.2 + vec3(1.0) * pow(max(1.0 - a, 0.0), 7.0) * body * 1.4; gl_FragColor = vec4(c * uK, 1.0); }` });
  const blade = add(new THREE.Mesh(bg, bm)); blade.renderOrder = 22; blade.visible = false; const hist = [];

  // ———— 刀弧：一笔月牙，先扫开再从尾巴散掉 ————
  const arcG = new THREE.RingGeometry(0.42, 1, 56, 1, -0.55, Math.PI + 1.1); { const q = arcG.attributes.position, u = arcG.attributes.uv, a0 = -0.55, L = Math.PI + 1.1; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i); let a = Math.atan2(y, x); if (a < a0 - 0.01) a += Math.PI * 2; u.setXY(i, 1 - (a - a0) / L, (Math.hypot(x, y) - 0.42) / 0.58); q.setXYZ(i, x, 0, y); } }
  const arcs = []; for (let i = 0; i < 4; i++) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uCol: bm.uniforms.uCol, uK: { value: 0 }, uS: { value: 0 } }, vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vU; uniform vec3 uCol; uniform float uK, uS; ${NOISE} void main(){ float head = min(1.02, uK * 3.4), tail = smoothstep(0.22, 1.0, uK) * 1.05; float x = vU.x; float u = clamp((x - tail) / max(head - tail, 0.02), 0.0, 1.0); if (x > head || x < tail) discard;
      float w = sin(pow(u, 0.8) * 3.14159) * (1.0 - uK * 0.55) * 0.95; float e = (vU.y - (1.0 - w)) / max(w, 0.001); if (e < 0.0) discard; float n = fb(vec2(vU.y * 13.0 + uS * 9.0, x * 2.2 + uS * 5.0)); float br = smoothstep(0.30, 0.62, n + e * 0.75 - uK * 0.35);
      float core = smoothstep(0.62, 0.92, e); vec3 c = mix(uCol * 0.35, uCol * 1.35, e) * br + vec3(1.0) * core * 2.7 * (1.0 - uK * 0.6); float a = br * (0.25 + 0.5 * e) + core; a = clamp(a, 0.0, 1.0) * smoothstep(1.0, 0.7, uK); gl_FragColor = vec4(c * smoothstep(1.0, 0.7, uK), a * 0.55); }` }); const q = add(new THREE.Mesh(arcG, m)); q.visible = false; q.renderOrder = 22; q.rotation.order = "YXZ"; arcs.push({ q, t: 0, d: 1, f: null, h: 0 }); }
  let ac = 0;

  // ———— 冲击球 ————
  const sph = new THREE.IcosahedronGeometry(1, 4), balls = []; for (let i = 0; i < 8; i++) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Color() }, uK: { value: 0 }, uSolid: { value: 0 } }, vertexShader: "varying vec3 vN, vV; varying float vD; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vD = -mv.z; gl_Position = projectionMatrix * mv; }", fragmentShader: "varying vec3 vN, vV; varying float vD; uniform vec3 uCol; uniform float uK, uSolid; void main(){ float f = abs(dot(normalize(vN), vV)); gl_FragColor = vec4(uCol * smoothstep(6.0, 34.0, vD) * (pow(max(1.0 - f, 0.0), 2.6) * 2.4 + uSolid * f) * uK, 1.0); }" }); const s = add(new THREE.Mesh(sph, m)); s.visible = false; s.renderOrder = 18; balls.push({ s, t: 9, d: 1, r0: 0, r1: 1, k: 1, solid: 0 }); }
  let bc = 0;
  const ball = (p, r0, r1, d, col, k = 1, solid = 0) => { const b = balls[bc]; bc = (bc + 1) % balls.length; Object.assign(b, { t: 0, d, r0, r1, k, solid }); b.s.position.copy(p); b.s.material.uniforms.uCol.value.set(...col); b.s.visible = true; };

  // ———— 碎片 ————
  const DN = Math.round(90 * tierK), dg = new THREE.BoxGeometry(1.9, 0.22, 1.2, 2, 1, 1).toNonIndexed(); { const p = dg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * (z > 0 ? 1 : 0.62) + (z > 0 && x > 0.5 ? 0.35 : 0), y + x * x * 0.34, z * (x < 0 ? 1.15 : 0.8)); } dg.computeVertexNormals(); }
  const deb = add(new THREE.InstancedMesh(dg, new THREE.MeshStandardMaterial({ color: 0x6b2c14, metalness: 0.5, roughness: 0.6 }), DN)); const eye = new THREE.Vector3(); deb.onBeforeRender = (a, b, c) => { eye.setFromMatrixPosition(c.matrixWorld); }; const ds = []; for (let i = 0; i < DN; i++) { ds.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), a: new THREE.Vector3(), r: new THREE.Euler(), s: 1, t: 0 }); deb.setMatrixAt(i, Z0); } let dc = 0;

  // ———— 地面预警圈 ————
  const marks = []; for (let i = 0; i < 32; i++) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: { value: 0 }, uTime }, vertexShader: "varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 vU; uniform float uK, uTime; void main(){ float r = length(vU); if (r > 1.0) discard; float e = smoothstep(0.90, 0.94, r) * smoothstep(1.0, 0.97, r); float f = smoothstep(uK, uK - 0.03, r) * 0.30; float a = atan(vU.y, vU.x); float d = step(0.5, fract(a * 3.8197 + uTime * 0.6)) * smoothstep(0.80, 0.82, r) * smoothstep(0.88, 0.86, r); vec3 c = vec3(3.6, 0.55, 0.16); gl_FragColor = vec4(c, clamp(e + f + d * 0.8 + 0.07, 0.0, 1.0) * 0.85); }" }); const q = add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m)); q.visible = false; q.renderOrder = 4; marks.push({ q, t: 0, d: 1 }); }
  let mc = 0;

  let load = 0, iron = false; const glow = { t: 9, d: 1, k: 0 };
  const api = { uNear: pm.uniforms.uNear, uMe,
    uTime, T, emit, line, ball, plumeCol: plM.uniforms.uCol, bladeCol: bm.uniforms.uCol, hide: [pts, lines, plume, blade, ...balls.map((b) => b.s), ...arcs.map((a) => a.q)], light: null, ripples: null, water: 0.85, onWater: true, land: null,
    flash(p, col, r = 34, d = 0.35, k = 1) { if (glow.t < glow.d && glow.k * (1 - glow.t / glow.d) > k * 1.2) return; Object.assign(glow, { t: 0, d, k }); W.uGlowP.value.set(p.x, p.y, p.z, r); glow.c = col; if (api.light) { api.light.position.copy(p); api.light.color.setRGB(...col); } },
    spark(p, n, sp, col, dir, s = 0.5) { for (let i = 0; i < n * tierK; i++) { V.set(rr(-1, 1), rr(-0.6, 1.2), rr(-1, 1)).normalize(); if (dir) V.addScaledVector(dir, 1.2).normalize(); const q = sp * rr(0.4, 1.3); emit(p.x, p.y, p.z, V.x * q, V.y * q, V.z * q, rr(0.25, 0.8), s * rr(0.6, 1.4), 0.05, T.SPARK, ...col, { grav: 26, drag: 1.6 }); } },
    hit(p, col = [1.2, 3.2, 4.5], k = 1, dir) { emit(p.x, p.y, p.z, 0, 0, 0, 0.14, 3.6 * k, 1.2 * k, T.STAR, ...col); emit(p.x, p.y, p.z, 0, 0, 0, 0.12, 2.6 * k, 3.4 * k, T.GLOW, ...col); api.spark(p, 9 * k, 38 * k, col, dir, 0.42 * k); if (iron) api.molten(p, 4 * k, 46, dir, 0.34); },
    boom(p, k = 1, col = [1.5, 0.42, 0.10], { quiet = false } = {}) {
      const m = (iron ? 0.62 : 1) / (1 + Math.max(0, load - (iron ? 0.45 : 0.8)) * (iron ? 1.1 : 0.55)); load += k * 0.6; if (iron) col = [col[0] * 0.3 + 1.0, col[1] * 0.3 + 0.27, col[2] * 0.3 + 0.05]; /* 爆炸扎堆时逐个压暗，免得把画面洗白 */ emit(p.x, p.y, p.z, 0, 0, 0, 0.13, 5 * k, 9 * k, T.GLOW, 9 * m, 8 * m, 6 * m); emit(p.x, p.y, p.z, 0, 0, 0, 0.42 * (0.4 + 0.6 * m), 14 * k, 22 * k, T.STAR, 4 * m, 2.6 * m, 1.4 * m); emit(p.x, p.y, p.z, 0, 0, 0, 0.45, 2 * k, 15 * k, T.RING, 3.2 * m, 1.9 * m, 1.0 * m); if (m > 0.45) ball(p, 1.5 * k, 7.5 * k, 0.20, [3 * m, 2 * m, 1.2 * m], 1.2, 0.5); const cm = iron ? 0.55 + 0.45 * m : 0.35 + 0.65 * m; col = [col[0] * cm, col[1] * cm, col[2] * cm];
      for (let i = 0; i < Math.round((9 * tierK + 2) * cm); i++) { V.set(rr(-1, 1), rr(-0.5, 1), rr(-1, 1)).normalize(); const q = rr(5, 26) * k; emit(p.x + V.x * k, p.y + V.y * k, p.z + V.z * k, V.x * q, V.y * q + 3, V.z * q, rr(0.7, 1.5) * (0.7 + k * 0.3), rr(1.4, 2.6) * k, rr(3.8, 6.6) * k, T.FIRE, ...col, { drag: 3.4, grav: -2.5, delay: R() * 0.07 }); }
      for (let i = 0; i < 5 * tierK; i++) emit(p.x + rr(-2, 2) * k, p.y + rr(-1, 2) * k, p.z + rr(-2, 2) * k, rr(-3, 3), rr(4, 9), rr(-3, 3), rr(1.8, 3.2), 3 * k, rr(7, 11) * k, T.SMOKE, 0.22, 0.20, 0.22, { drag: 1.0, delay: 0.12 });
      api.spark(p, 26 * k, 52 * Math.sqrt(k), [4.5, 2.0, 0.6], null, 0.6 * Math.sqrt(k)); api.flash(p, [2.6 * m, 1.3 * m, 0.5 * m], 30 * k, 0.5, k * m);
      if (iron && k > 0.6) { /* 小爆炸保持干净；大的才加 —— 厚：外圈翻滚的暗火和黑烟，晚半拍再炸两下，火星和钢片往下掉 */
        for (let i = 0; i < Math.round(5 * tierK * cm + 1); i++) { const a = R() * 6.283, q = rr(7, 15) * k; emit(p.x + Math.cos(a) * 1.6 * k, p.y + rr(-0.6, 1.4) * k, p.z + Math.sin(a) * 1.6 * k, Math.cos(a) * q, rr(3, 9) * k, Math.sin(a) * q, rr(1.2, 2.1), 2.4 * k, rr(6, 8.6) * k, T.FIRE, 1.15 * cm, 0.26 * cm, 0.05 * cm, { drag: 2.6, grav: -3, delay: 0.05 + R() * 0.1 }); }
        for (let i = 0; i < 4 * tierK; i++) emit(p.x + rr(-2.6, 2.6) * k, p.y + rr(0, 3) * k, p.z + rr(-2.6, 2.6) * k, rr(-4, 4), rr(5, 12), rr(-4, 4), rr(1.6, 2.8), 2.6 * k, rr(6, 9) * k, T.SMOKE, 0.085, 0.08, 0.085, { drag: 1.1, delay: 0.06 + R() * 0.12 });
        for (let i = 0; i < 2; i++) { V.set(rr(-1, 1), rr(-0.3, 1), rr(-1, 1)).normalize().multiplyScalar(3.4 * k); const dl = 0.07 + i * 0.07; emit(p.x + V.x, p.y + V.y, p.z + V.z, 0, 0, 0, 0.12, 3 * k, 5.4 * k, T.GLOW, 6 * m, 3.8 * m, 1.8 * m, { delay: dl }); }
        api.molten(p, 14 * k * cm, 58 * Math.sqrt(k), null, 0.5 * Math.sqrt(k)); if (!quiet) api.debris(p, 3.2 * k * cm, 34 * Math.sqrt(k), 0.45);
      }
      if (api.onWater && p.y < 14 * k) api.splash(p, 0.8 * k);
    },
    /** 重金属手感：地面版打开。熔铁火星、钢板碎片、更厚的爆炸 */
    iron() { iron = true; pm.uniforms.uHot.value = 1; pm.uniforms.uNear.value = 1; /* 贴着镜头的大团火和烟自己变淡，别糊住画面 */ deb.material.color.set(0x3c4046); deb.material.metalness = 0.82; deb.material.roughness = 0.42; },
    /** 熔铁火星：白热 → 橙红，重，往下掉 */
    molten(p, n, sp, dir, s = 0.45) { for (let i = 0; i < n * tierK; i++) { V.set(rr(-1, 1), rr(-0.3, 1.1), rr(-1, 1)).normalize(); if (dir) V.multiplyScalar(0.62).add(V2.set(dir.x, dir.y + 0.22, dir.z)).normalize(); const f = i & 1, q = sp * (f ? rr(0.7, 1.5) : rr(0.25, 0.7)); emit(p.x, p.y, p.z, V.x * q, V.y * q, V.z * q, f ? rr(0.22, 0.55) : rr(0.6, 1.25), s * rr(0.6, 1.3), 0.04, T.SPARK, 4.6, rr(1.7, 2.5), 0.55, { grav: f ? 34 : 58, drag: f ? 1.8 : 0.5 }); } },
    /** 金属撞金属：一点白热的芯，一扇火星，几块钢片，一口黑烟 */
    clang(p, dir, k = 1) { emit(p.x, p.y, p.z, 0, 0, 0, 0.09, 1.5 * k, 3.2 * k, T.GLOW, 8, 6, 3.4); emit(p.x, p.y, p.z, 0, 0, 0, 0.16, 6.5 * k, 2.4 * k, T.STAR, 5, 3.4, 1.7); emit(p.x, p.y, p.z, 0, 0, 0, 0.26, 1 * k, 7.5 * k, T.RING, 2.6, 1.6, 0.8); api.molten(p, 24 * k, 92, dir, 0.5 + 0.12 * k); api.debris(p, 2.5 * k, 30, 0.34); for (let i = 0; i < 2 + tierK; i++) emit(p.x + rr(-1, 1), p.y + rr(-1, 1), p.z + rr(-1, 1), (dir ? dir.x * 9 : 0) + rr(-4, 4), rr(2, 7), (dir ? dir.z * 9 : 0) + rr(-4, 4), rr(0.5, 1.0), 1.2 * k, rr(3, 4.6) * k, T.SMOKE, 0.13, 0.12, 0.13, { drag: 2.4, delay: 0.03 }); },
    /** 几十吨砸在地上：贴地一圈尘浪 + 一圈亮环 + 崩起来的碎块 */
    thud(p, k = 1) { const L = api.land, n = Math.round((8 + 9 * k) * tierK), y = Math.max(p.y, api.water) + 0.3, r = L ? L[0] : 1, g = L ? L[1] : 0.95, b = L ? L[2] : 0.9, a0 = R() * 6.283; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.283 + rr(-0.15, 0.15), q = rr(26, 40) * Math.sqrt(k); emit(p.x + Math.cos(a) * 2.4, y + 0.5, p.z + Math.sin(a) * 2.4, Math.cos(a) * q, rr(1, 4), Math.sin(a) * q, rr(0.55, 1.05), 1.4 * k ** 0.5, rr(4, 6.4) * k ** 0.5, L ? T.SMOKE : T.MIST, r * 0.55, g * 0.55, b * 0.55, { drag: 3.2 }); } emit(p.x, y, p.z, 0, 0, 0, 0.5, 3, 17 * k ** 0.6, T.FLAT, r * 1.2 + 0.2, g * 1.1 + 0.15, b + 0.15); if (L && k > 0.7) api.debris(V2.set(p.x, y + 2, p.z), 3 * k, 22, 0.32); },
    debris(p, n, sp, sz = 1) { for (let i = 0; i < n * tierK; i++) { const d = ds[dc]; dc = (dc + 1) % DN; d.on = true; d.t = 0; d.p.copy(p).add(V.set(rr(-2, 2), rr(-2, 2), rr(-2, 2))); d.v.set(rr(-1, 1), rr(0.1, 1.3), rr(-1, 1)).normalize().multiplyScalar(sp * rr(0.5, 1.3)); d.a.set(rr(-9, 9), rr(-9, 9), rr(-9, 9)); d.s = rr(0.6, 2.0) * sz; } },
    splash(p, k = 1, dir) { // 水柱 + 水环
      if (!api.onWater || api.land) { api.dust(p, k, dir); return; } const y = api.water;
      for (let i = 0; i < Math.round(15 * k * tierK + 3); i++) { const a = R() * 6.283, q = rr(2, 9) * Math.sqrt(k); emit(p.x + Math.cos(a) * k * 1.4, y + 0.2, p.z + Math.sin(a) * k * 1.4, Math.cos(a) * q + (dir ? dir.x * 12 : 0), rr(9, 27) * Math.sqrt(k), Math.sin(a) * q + (dir ? dir.z * 12 : 0), rr(0.7, 1.35), rr(0.7, 1.3) * k ** 0.6, rr(2.4, 4.4) * k ** 0.6, T.MIST, 1, 1, 1, { grav: 30, drag: 0.7 }); }
      for (let i = 0; i < 12 * k * tierK; i++) { const a = R() * 6.283, q = rr(5, 18) * Math.sqrt(k); emit(p.x + Math.cos(a) * k, y + 0.3, p.z + Math.sin(a) * k, Math.cos(a) * q, rr(12, 32) * Math.sqrt(k), Math.sin(a) * q, rr(0.6, 1.3), 0.32, 0.12, T.SPARK, 0.75, 0.62, 0.55, { grav: 34, drag: 0.3 }); }
      emit(p.x, y + 0.12, p.z, 0, 0, 0, 1.0, 2 * k, 13 * k, T.FLAT, 1.1, 0.95, 0.9); api.ripples && api.ripples.drop(p.x, p.z, 2.4 * k, -0.9);
    },
    dust(p, k = 1, dir) { if (api.land) { const [r, g, b] = api.land, q0 = Math.sqrt(k); for (let i = 0; i < Math.round(11 * k * tierK + 3); i++) { const a = R() * 6.283, q = rr(3, 13) * q0; emit(p.x + Math.cos(a) * k * 1.6, p.y + 0.7, p.z + Math.sin(a) * k * 1.6, Math.cos(a) * q + (dir ? dir.x * 12 : 0), rr(3, 13) * q0, Math.sin(a) * q + (dir ? dir.z * 12 : 0), rr(0.8, 1.7), rr(1.2, 2.2) * k ** 0.6, rr(4.2, 7.6) * k ** 0.6, T.SMOKE, r * 0.62, g * 0.62, b * 0.62, { grav: 5, drag: 1.7 }); } for (let i = 0; i < 9 * k * tierK; i++) { const a = R() * 6.283, q = rr(5, 18) * q0; emit(p.x + Math.cos(a) * k, p.y + 0.4, p.z + Math.sin(a) * k, Math.cos(a) * q, rr(9, 26) * q0, Math.sin(a) * q, rr(0.5, 1.1), 0.36, 0.14, T.SPARK, r * 0.5, g * 0.5, b * 0.5, { grav: 40, drag: 0.4 }); } return; } for (let i = 0; i < 10 * k; i++) { const a = R() * 6.283, q = rr(4, 12) * k; emit(p.x + Math.cos(a) * 2, 0.6, p.z + Math.sin(a) * 2, Math.cos(a) * q, rr(0.5, 2.5), Math.sin(a) * q, rr(0.8, 1.6), 1.2 * k, 4 * k, T.SMOKE, 0.55, 0.52, 0.5, { drag: 2.6 }); } },
    spray(p, vx, vz, k = 1) { const y = api.water; if (api.land) { const [r, g, b] = api.land; for (let i = 0; i < 2; i++) emit(p.x + rr(-0.6, 0.6), 0.5, p.z + rr(-0.6, 0.6), vx * rr(0.1, 0.35) + rr(-4, 4), rr(2, 8) * k, vz * rr(0.1, 0.35) + rr(-4, 4), rr(0.6, 1.2), rr(0.8, 1.4), rr(2.8, 5.0) * k, T.SMOKE, r * 0.6, g * 0.6, b * 0.6, { grav: 4, drag: 1.4 }); return; } for (let i = 0; i < 2; i++) emit(p.x + rr(-0.6, 0.6), y + 0.2, p.z + rr(-0.6, 0.6), vx * rr(0.1, 0.4) + rr(-5, 5), rr(5, 13) * k, vz * rr(0.1, 0.4) + rr(-5, 5), rr(0.45, 0.85), rr(0.5, 0.9), rr(1.8, 3.2) * k, T.MIST, 1, 1, 1, { grav: 24, drag: 1.0 }); },
    /** 尾焰：m = 世界矩阵（喷口朝 +Y），k = 强度 0..1.4 */
    setPlume(i, mat, r, len, k) { if (k < 0.02) { plume.setMatrixAt(i, Z0); pk.array[i] = 0; return; } M2.makeScale(r * (0.75 + 0.25 * k), len * k, r * (0.75 + 0.25 * k)); M.multiplyMatrices(mat, M2); plume.setMatrixAt(i, M); pk.array[i] = Math.min(1.3, 0.35 + k); },
    bladeOn: false, bladeK: 0, /** 刀弧：follow 跟随的位置，yaw 朝向，roll 倾斜（0 = 从右向左平扫，-90° = 从上劈下） */
    arc(follow, h, yaw, roll, r, d, pitch = 0) { const a = arcs[ac]; ac = (ac + 1) % arcs.length; Object.assign(a, { t: 0, d, f: follow, h }); a.q.visible = true; a.q.rotation.set(pitch, yaw, roll); a.q.scale.set(r, r, r); a.q.material.uniforms.uS.value = R(); a.q.position.set(follow.x, follow.y + h, follow.z); },
    bladePush(a, b, o) { hist.unshift([a.clone().sub(o), b.clone().sub(o), uTime.value]); if (hist.length > 14) hist.length = 14; api.bladeO.copy(o); }, bladeO: new THREE.Vector3(), bladeClear() { hist.length = 0; },
    marker(p, r, d) { const m = marks[mc]; mc = (mc + 1) % marks.length; m.t = 0; m.d = d; m.q.visible = true; m.q.position.set(p.x, Math.max(api.water, api.ground ? api.ground(p.x, p.z) : 0) + 0.18, p.z); m.q.scale.set(r, 1, r); },
    lineReset() { ln = 0; }, ln: () => ln,
    update(dt, time) {
      load *= Math.exp(-dt * 2.6); uTime.value = time; if (iron) { /* 烟和水汽跟着这颗星球的光走；机库里是冷白的 */ const c = W.uSunCol.value, m = Math.max(c.r, c.g, c.b, 0.01), hall = !api.onWater && !api.land, S = pm.uniforms.uSunC.value, A = pm.uniforms.uAmb.value; if (hall) { S.setRGB(0.92, 1.0, 1.1); A.setRGB(0.26, 0.31, 0.37); } else { S.setRGB(0.3 + 1.2 * c.r / m, 0.3 + 1.2 * c.g / m, 0.3 + 1.2 * c.b / m); A.setRGB(0.38, 0.37, 0.44); } } if (hi >= 0) { for (const k in at) { const a = at[k], n = a.itemSize; a.clearUpdateRanges(); a.addUpdateRange(lo * n, (hi - lo + 1) * n); a.needsUpdate = true; } }
      lg.instanceCount = ln; lines.visible = ln > 0; for (const k in la) { la[k].clearUpdateRanges(); la[k].addUpdateRange(0, ln * 4); la[k].needsUpdate = true; }
      plume.instanceMatrix.needsUpdate = true; pk.needsUpdate = true;
      api.bladeK += ((api.bladeOn ? 1 : 0) - api.bladeK) * (1 - Math.exp(-dt * (api.bladeOn ? 40 : 9))); while (hist.length && uTime.value - hist[hist.length - 1][2] > 0.17) hist.pop();
      blade.visible = hist.length > 2 && api.bladeK > 0.02; if (blade.visible) { const n = hist.length, O = api.bladeO; for (let i = 0; i < BN; i++) { const u = i / (BN - 1), f = u * (n - 1), j = Math.min(n - 2, Math.floor(f)), k = f - j; for (let e = 0; e < 2; e++) { const p0 = hist[Math.max(0, j - 1)][e], p1 = hist[j][e], p2 = hist[j + 1][e], p3 = hist[Math.min(n - 1, j + 2)][e]; for (let c = 0; c < 3; c++) { const x = c === 0 ? "x" : c === 1 ? "y" : "z", a = p0[x], b = p1[x], d = p2[x], g = p3[x]; bp[i * 6 + e * 3 + c] = O[x] + 0.5 * (2 * b + (d - a) * k + (2 * a - 5 * b + 4 * d - g) * k * k + (3 * b - a - 3 * d + g) * k * k * k); } } bu.set([u, 0, u, 1], i * 4); } bg.attributes.position.needsUpdate = bg.attributes.uv.needsUpdate = true; bm.uniforms.uK.value = api.bladeK; }
      for (const a of arcs) if (a.q.visible) { a.t += dt; const k = a.t / a.d; if (k >= 1) a.q.visible = false; else { a.q.material.uniforms.uK.value = k; if (k < 0.45) a.q.position.set(a.f.x, a.f.y + a.h, a.f.z); } }
      for (const b of balls) if (b.s.visible) { b.t += dt; const k = b.t / b.d; if (k >= 1) { b.s.visible = false; continue; } const e = 1 - Math.pow(1 - k, 3); b.s.scale.setScalar(b.r0 + (b.r1 - b.r0) * e); b.s.material.uniforms.uK.value = (1 - k) * b.k; b.s.material.uniforms.uSolid.value = b.solid * (1 - k); }
      for (const m of marks) if (m.q.visible) { m.t += dt; if (m.t >= m.d) m.q.visible = false; else m.q.material.uniforms.uK.value = m.t / m.d; }
      let any = false; for (let i = 0; i < DN; i++) { const d = ds[i]; if (!d.on) continue; any = true; d.t += dt; d.v.y -= 36 * dt; d.p.addScaledVector(d.v, dt); d.r.x += d.a.x * dt; d.r.y += d.a.y * dt; d.r.z += d.a.z * dt; if (d.p.y < -2 || d.t > 5) { d.on = false; deb.setMatrixAt(i, Z0); continue; } if (d.p.y < api.water && d.p.y - d.v.y * dt >= api.water && api.onWater && !api.land) { emit(d.p.x, api.water + 0.3, d.p.z, 0, rr(6, 12), 0, 0.7, 0.6, 2.2, T.MIST, 1, 1, 1, { grav: 22 }); api.ripples && api.ripples.drop(d.p.x, d.p.z, 1.3, -0.4); } M.makeRotationFromEuler(d.r).scale(V.setScalar(d.s * Math.min(1, Math.max(0.001, (d.p.distanceTo(eye) - 7) / 9)))).setPosition(d.p); deb.setMatrixAt(i, M); }
      deb.visible = any; if (any) deb.instanceMatrix.needsUpdate = true;
      glow.t += dt; const g = glow.t < glow.d ? glow.k * (1 - glow.t / glow.d) : 0; const c = glow.c || [0, 0, 0]; W.uGlowC.value.setRGB(c[0] * g * 1.6, c[1] * g * 1.6, c[2] * g * 1.6); if (api.light) api.light.intensity = g * 900;
    },
  };
  return api;
}
