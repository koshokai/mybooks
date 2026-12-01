// 特效：发光浮游生物、搅动水体时的星光、鱼尾的光迹、敲玻璃的小气泡、火山泡泡、鱼群表演的气泡环与扫光
import * as THREE from "three";
import { T, U, clamp } from "./gfx.js";

const MAX = 1100;
const c1 = new THREE.Color(), c2 = new THREE.Color();

export class FX {
  constructor(scene, W) {
    this.scene = scene; this.W = W; this.tier = 0; this.tiers = 6;
    this.emitters = []; this.emitT = 0; this.trailT = 0; this.show = null;
    /* 常驻的发光浮游生物（GPU 漂移，只在夜光强度 > 0 时可见） */
    {
      const N = 900, pos = new Float32Array(N * 3), seed = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = T.X0 + Math.random() * T.W; pos[i * 3 + 1] = 0.5 + Math.random() * (T.WATER - 0.7); pos[i * 3 + 2] = T.Z0 + Math.random() * T.D;
        seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aS", new THREE.BufferAttribute(seed, 4));
      this.plU = { uTime: U.uTime, uGlow: U.uGlow, uCol: U.uGlowCol, uScale: { value: 400 }, uFrac: { value: 1 } };
      const m = new THREE.ShaderMaterial({
        uniforms: this.plU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `uniform float uTime; uniform float uScale; uniform float uFrac; uniform float uGlow; attribute vec4 aS; varying float vA; varying float vH;
          void main(){ vec3 p = position;
            p.x += sin(uTime * (0.07 + aS.x * 0.1) + aS.y * 30.0) * 0.6 + sin(uTime * 0.31 + aS.z * 12.0) * 0.12;
            p.y += sin(uTime * (0.05 + aS.z * 0.08) + aS.x * 20.0) * 0.45;
            p.z += cos(uTime * (0.06 + aS.y * 0.07) + aS.z * 10.0) * 0.45;
            p.x = clamp(p.x, -4.9, 4.9); p.z = clamp(p.z, -2.4, 2.4); p.y = clamp(p.y, 0.35, 5.45);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            float tw = 0.5 + 0.5 * sin(uTime * (0.8 + aS.w * 2.0) + aS.y * 40.0);
            vA = (0.25 + 0.75 * tw * tw) * step(aS.w, uFrac) * uGlow; vH = aS.x;
            gl_PointSize = (0.02 + 0.03 * aS.z) * (0.7 + 0.5 * tw) * uScale / max(-mv.z, 0.1);
            gl_Position = projectionMatrix * mv; }`,
        fragmentShader: /* glsl */ `uniform vec3 uCol; varying float vA; varying float vH;
          void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); a = a * a * a;
            vec3 c = mix(uCol, vec3(0.55, 1.0, 0.75), vH * 0.6);
            gl_FragColor = vec4(c * a * vA * 1.5, 1.0); }`,
      });
      this.plankton = new THREE.Points(g, m); this.plankton.frustumCulled = false; this.plankton.renderOrder = 4; scene.add(this.plankton);
    }
    /* CPU 粒子池：星光 / 光迹 / 气泡 */
    {
      this.n = 0;
      this.P = new Float32Array(MAX * 3); this.C = new Float32Array(MAX * 4); this.S = new Float32Array(MAX * 2);
      this.V = new Float32Array(MAX * 3); this.life = new Float32Array(MAX); this.max = new Float32Array(MAX); this.kind = new Uint8Array(MAX); this.sz = new Float32Array(MAX);
      const g = new THREE.BufferGeometry();
      const dyn = (arr, n) => { const a = new THREE.BufferAttribute(arr, n); a.setUsage(THREE.DynamicDrawUsage); return a; };
      g.setAttribute("position", dyn(this.P, 3)); g.setAttribute("aC", dyn(this.C, 4)); g.setAttribute("aK", dyn(this.S, 2));
      g.setDrawRange(0, 0);
      this.poolU = { uScale: { value: 400 } };
      const m = new THREE.ShaderMaterial({
        uniforms: this.poolU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `uniform float uScale; attribute vec4 aC; attribute vec2 aK; varying vec4 vC; varying float vK;
          void main(){ vC = aC; vK = aK.y; vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aK.x * uScale / max(-mv.z, 0.1); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: /* glsl */ `varying vec4 vC; varying float vK;
          void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0) discard;
            float soft = (1.0 - d); soft = soft * soft + smoothstep(0.35, 0.0, d) * 0.8;
            float ring = smoothstep(0.55, 0.92, d) * smoothstep(1.0, 0.9, d) * 0.8 + smoothstep(0.34, 0.0, length(q - vec2(-0.15, -0.15))) * 0.9 + 0.06;
            float a = mix(soft, ring, step(0.5, vK));
            gl_FragColor = vec4(vC.rgb * a * vC.a, 1.0); }`,
      });
      this.pool = new THREE.Points(g, m); this.pool.frustumCulled = false; this.pool.renderOrder = 6; scene.add(this.pool);
    }
    /* 表演时的一道扫光 */
    {
      this.sweepU = { uK: { value: 0 }, uCol: { value: new THREE.Color(1, 1, 1) } };
      const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, -0.5, 0);
      const m = new THREE.ShaderMaterial({
        uniforms: this.sweepU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `uniform float uK; uniform vec3 uCol; varying vec2 vUv;
          void main(){ float x = abs(vUv.x - 0.5) * 2.0; float beam = (1.0 - x); beam = beam * beam;
            float a = beam * (0.25 + 0.75 * vUv.y) * uK * 0.55; gl_FragColor = vec4(uCol * a, 1.0); }`,
      });
      this.sweep = new THREE.Mesh(geo, m); this.sweep.scale.set(2.6, T.WATER, 1); this.sweep.position.set(0, T.WATER, 0.2); this.sweep.visible = false; this.sweep.renderOrder = 2;
      scene.add(this.sweep);
    }
  }

  get cap() { return this.tier <= 1 ? MAX : this.tier <= 3 ? 600 : 300; }
  spawn(x, y, z, vx, vy, vz, life, size, col, alpha, kind) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z;
    this.V[i * 3] = vx; this.V[i * 3 + 1] = vy; this.V[i * 3 + 2] = vz;
    this.C[i * 4] = col.r; this.C[i * 4 + 1] = col.g; this.C[i * 4 + 2] = col.b; this.C[i * 4 + 3] = alpha;
    this.life[i] = life; this.max[i] = life; this.kind[i] = kind; this.sz[i] = size;
  }
  /** 搅动水体：一团打着旋散开的星光 */
  stir(p, n = 30, power = 1) {
    const g = U.uGlowCol.value;
    if (n > 12) this.spawn(p.x, p.y, p.z, 0, 0, 0, 0.45, 0.55 * power, g, 0.55, 0); // 中心一闪
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, b = (Math.random() - 0.5) * 2.2, sp = (0.25 + Math.random() * 0.9) * power;
      c1.copy(g).lerp(c2.setHSL(0.42 + Math.random() * 0.2, 1, 0.65), Math.random() * 0.7);
      this.spawn(p.x + (Math.random() - 0.5) * 0.12, p.y + (Math.random() - 0.5) * 0.12, p.z + (Math.random() - 0.5) * 0.3,
        Math.cos(a) * sp, b * 0.35 * sp + 0.1, Math.sin(a) * sp * 0.5, 1.3 + Math.random() * 1.6, 0.06 + Math.random() * 0.09, c1, 2.4, 0);
    }
  }
  /** 一小簇往上冒的气泡 */
  bubbles(p, n = 10, col, spread = 0.18) {
    c1.set(col || 0xcfeaff);
    for (let k = 0; k < n; k++)
      this.spawn(p.x + (Math.random() - 0.5) * spread, p.y + (Math.random() - 0.5) * spread, p.z + (Math.random() - 0.5) * spread,
        (Math.random() - 0.5) * 0.25, 0.3 + Math.random() * 0.5, (Math.random() - 0.5) * 0.25, 2 + Math.random() * 3, 0.035 + Math.random() * 0.05, c1, 0.9, 1);
  }
  startShow() { this.show = { e: 0, dur: 10, cx: 0, cz: 0 }; this.W.show = this.show; }

  update(dt, t, L, viewH, school) {
    const glow = L.glow;
    this.plU.uScale.value = viewH; this.poolU.uScale.value = viewH;
    this.plU.uFrac.value = this.tier <= 1 ? 1 : this.tier <= 3 ? 0.6 : 0.3;
    this.plankton.visible = glow > 0.02;
    // 鱼尾光迹：只在夜光明显、且画质档位够高时
    this.trailT -= dt;
    if (glow > 0.3 && this.tier <= 3 && this.trailT <= 0 && school) {
      this.trailT = this.tier <= 1 ? 0.05 : 0.09;
      for (const f of school.list) {
        if (f.speed < Math.max(0.5, f.sp.speed * 1.15) || f.sp.beh === "jelly" || f.sp.beh === "shrimp") continue;
        c1.set(f.sp.acc).lerp(U.uGlowCol.value, 0.4);
        const s = f.size * 0.45;
        this.spawn(f.pos.x - f.head.x * s, f.pos.y - f.head.y * s, f.pos.z - f.head.z * s, 0, 0.02, 0, 0.55, 0.035 + f.size * 0.03, c1, 0.5 * glow, 0);
      }
    }
    // 火山泡泡石
    this.emitT -= dt;
    if (this.emitters.length && this.emitT <= 0) {
      this.emitT = 0.07;
      for (const e of this.emitters) {
        c1.setHSL(0.06 + Math.random() * 0.06, 1, 0.6).lerp(U.uGlowCol.value, glow * 0.6);
        this.spawn(e[0] + (Math.random() - 0.5) * 0.12, e[1], e[2] + (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.18, 0.55 + Math.random() * 0.4, (Math.random() - 0.5) * 0.18, 6, 0.03 + Math.random() * 0.045, c1, 0.75 + glow * 0.8, 1);
      }
    }
    // 表演：气泡环 + 扫光
    const sh = this.show;
    if (sh) {
      sh.e += dt;
      const k = Math.sin(clamp(sh.e / sh.dur, 0, 1) * Math.PI);
      for (let q = 0; q < 3; q++) {
        const a = t * 2.4 + q * 2.094 + Math.random() * 0.3, r = 2.0;
        c1.copy(U.uGlowCol.value).lerp(c2.setHSL((t * 0.1 + q * 0.33) % 1, 1, 0.65), 0.6);
        this.spawn(sh.cx + Math.cos(a) * r, 0.9 + Math.random() * 0.3, sh.cz + Math.sin(a) * r * 0.75, -Math.sin(a) * 0.5, 0.9 + Math.random() * 0.4, Math.cos(a) * 0.4, 5, 0.04 + Math.random() * 0.04, c1, 1.1, 1);
      }
      this.sweep.visible = true; this.sweepU.uK.value = k; this.sweepU.uCol.value.copy(L.rayC).lerp(c2.set(0xffffff), 0.5);
      this.sweep.position.x = Math.sin(sh.e * 1.1) * 3.6; this.sweep.rotation.z = -Math.sin(sh.e * 1.1) * 0.25;
      if (sh.e >= sh.dur) { this.show = null; this.W.show = null; this.sweep.visible = false; }
    }
    // 推进粒子
    const P = this.P, V = this.V, C = this.C, S = this.S;
    for (let i = this.n - 1; i >= 0; i--) {
      let life = (this.life[i] -= dt);
      const i3 = i * 3;
      if (this.kind[i] === 1) {
        V[i3 + 1] = Math.min(1.3, V[i3 + 1] + dt * 1.2); V[i3] *= 1 - dt * 1.5; V[i3 + 2] *= 1 - dt * 1.5;
        P[i3] += (V[i3] + Math.sin(t * 6 + i) * 0.08) * dt; P[i3 + 1] += V[i3 + 1] * dt; P[i3 + 2] += V[i3 + 2] * dt;
        if (P[i3 + 1] > T.WATER - 0.03) { life = -1; if (Math.random() < 0.15 && this.W.env) this.W.env.ripple(P[i3], P[i3 + 2], 0.12); }
        S[i * 2] = this.sz[i]; S[i * 2 + 1] = 1;
      } else {
        // 旋转着散开，再慢慢停下
        const sw = 1.6 * dt, vx = V[i3], vz = V[i3 + 2];
        V[i3] = (vx - vz * sw) * (1 - dt * 1.4); V[i3 + 2] = (vz + vx * sw) * (1 - dt * 1.4); V[i3 + 1] = V[i3 + 1] * (1 - dt * 1.2) + 0.02 * dt;
        P[i3] += V[i3] * dt; P[i3 + 1] += V[i3 + 1] * dt; P[i3 + 2] += V[i3 + 2] * dt;
        const f = clamp(life / this.max[i], 0, 1);
        S[i * 2] = this.sz[i] * (0.5 + 0.5 * f) * (0.8 + 0.2 * Math.sin(t * 9 + i)); S[i * 2 + 1] = 0;
        C[i * 4 + 3] *= 1 - dt * (f < 0.5 ? 1.6 : 0.2);
      }
      if (P[i3] < T.X0 + 0.08 || P[i3] > T.X1 - 0.08 || P[i3 + 2] < T.Z0 + 0.08 || P[i3 + 2] > T.Z1 - 0.08) life = -1;
      if (life <= 0) {
        const j = --this.n;
        if (i !== j) {
          P[i3] = P[j * 3]; P[i3 + 1] = P[j * 3 + 1]; P[i3 + 2] = P[j * 3 + 2]; V[i3] = V[j * 3]; V[i3 + 1] = V[j * 3 + 1]; V[i3 + 2] = V[j * 3 + 2];
          C[i * 4] = C[j * 4]; C[i * 4 + 1] = C[j * 4 + 1]; C[i * 4 + 2] = C[j * 4 + 2]; C[i * 4 + 3] = C[j * 4 + 3]; S[i * 2] = S[j * 2]; S[i * 2 + 1] = S[j * 2 + 1];
          this.life[i] = this.life[j]; this.max[i] = this.max[j]; this.kind[i] = this.kind[j]; this.sz[i] = this.sz[j];
        }
      }
    }
    const g = this.pool.geometry;
    g.setDrawRange(0, this.n);
    if (this.n) { g.attributes.position.needsUpdate = true; g.attributes.aC.needsUpdate = true; g.attributes.aK.needsUpdate = true; }
  }
}
