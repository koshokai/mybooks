// 桃花水母：半透明的伞体一张一缩，触手拖在身后；自带柔光，在暗色灯光主题里尤其好看
import * as THREE from "three";
import { T, U, clamp, lerp } from "./gfx.js";
import { SP } from "./data.js";

let GEO = null;
function jellyGeo() {
  if (GEO) return GEO;
  const P = [], J = [], I = [];
  let n = 0;
  const v = (x, y, z, s, k, th) => { P.push(x, y, z); J.push(s, k, th); return n++; };
  // 伞体：从顶点到伞缘的旋转面，伞缘带一圈小圆齿
  const NU = 40, NR = 16;
  for (let j = 0; j <= NR; j++) {
    const s = j / NR, a = s * Math.PI * 0.56;
    for (let i = 0; i <= NU; i++) {
      const th = (i / NU) * Math.PI * 2;
      const r = 0.5 * Math.sin(a) / Math.sin(Math.PI * 0.56) * (1 + 0.035 * Math.sin(th * 16) * s * s * s);
      v(Math.cos(th) * r, 0.34 * Math.cos(a) - 0.34 * Math.cos(Math.PI * 0.56) * s * 0.0, Math.sin(th) * r, s, 0, th);
    }
  }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; I.push(a, b, b + 1, a, b + 1, a + 1); }
  const rimY = 0.34 * Math.cos(Math.PI * 0.56);
  // 四个生殖腺（淡粉色的小圆盘）
  for (let g = 0; g < 4; g++) {
    const th = g * Math.PI / 2 + Math.PI / 4, cx = Math.cos(th) * 0.17, cz = Math.sin(th) * 0.17, c0 = v(cx, 0.2, cz, 0.3, 2, th);
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; v(cx + Math.cos(a) * 0.075, 0.185, cz + Math.sin(a) * 0.075, 0.35, 2, th); }
    for (let i = 0; i < 12; i++) I.push(c0, c0 + 1 + i, c0 + 2 + i);
  }
  // 垂管 + 四条口腕
  const strip = (x0, y0, z0, dirx, dirz, len, w, th, k, wave) => {
    const S = 10, s0 = n;
    for (let i = 0; i <= S; i++) {
      const s = i / S, px = -dirz, pz = dirx, ww = w * (1 - s * 0.7), off = wave * Math.sin(s * 5 + th) * s;
      v(x0 + dirx * s * len * 0.25 + px * (ww + off), y0 - s * len, z0 + dirz * s * len * 0.25 + pz * (ww + off), s, k, th);
      v(x0 + dirx * s * len * 0.25 - px * (ww - off), y0 - s * len, z0 + dirz * s * len * 0.25 - pz * (ww - off), s, k, th);
    }
    for (let i = 0; i < S; i++) { const a = s0 + i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  };
  for (let g = 0; g < 4; g++) { const th = g * Math.PI / 2; strip(Math.cos(th) * 0.03, 0.2, Math.sin(th) * 0.03, Math.cos(th), Math.sin(th), 0.5, 0.035, th, 3, 0.03); }
  // 伞缘的细触手
  const NTn = 34;
  for (let i = 0; i < NTn; i++) {
    const th = (i / NTn) * Math.PI * 2 + (i % 2) * 0.05, len = 0.45 + ((i * 7) % 5) * 0.1;
    strip(Math.cos(th) * 0.49, rimY, Math.sin(th) * 0.49, Math.cos(th), Math.sin(th), len, 0.006, th, 1, 0.012);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("aJ", new THREE.Float32BufferAttribute(J, 3));
  g.setIndex(I); g.computeVertexNormals();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.2, 0), 1.3);
  return (GEO = g);
}

export function makeJellyMesh(u) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uGlow: U.uGlow, uGlowCol: U.uGlowCol, uPulse: u.uPulse, uSway: u.uSway, uLight: u.uLight },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `uniform float uTime; uniform float uPulse; uniform vec2 uSway; attribute vec3 aJ;
      varying vec3 vN; varying vec3 vV; varying vec3 vJ;
      void main(){ vec3 p = position; float s = aJ.x; float k = aJ.y; float th = aJ.z;
        float c = 0.5 + 0.5 * sin(uPulse);                 // 0 张开 → 1 收缩
        if (k < 0.5) { float q = s * s; p.xz *= 1.0 - 0.24 * c * q; p.y += 0.035 * c * (1.0 - s) - 0.07 * c * q; }
        else if (k < 1.5 || k > 2.5) {
          float root = (k < 1.5) ? 1.0 - 0.24 * c : 1.0;     // 触手根部跟着伞缘收拢
          p.xz *= mix(root, 1.0, s * 0.5);
          p.y -= 0.07 * c * (k < 1.5 ? 1.0 : 0.3);
          float w = uTime * 1.5 + th * 3.0 + s * 5.0;
          p.x += sin(w) * 0.05 * s; p.z += cos(w * 0.8 + 1.0) * 0.05 * s;
          p.xz -= uSway * s * s * 0.55;                       // 游动时触手向后拖
          p.y *= 1.0 + 0.08 * sin(uPulse - 1.2) * s;
        } else { p.y += 0.02 * c; }
        vJ = aJ; vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uGlow; uniform vec3 uGlowCol; uniform vec3 uLight; uniform float uTime; uniform float uPulse;
      varying vec3 vN; varying vec3 vV; varying vec3 vJ;
      void main(){ float s = vJ.x; float k = vJ.y; float th = vJ.z;
        float fr = clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
        vec3 base = vec3(0.72, 0.86, 1.0);
        float a; vec3 c;
        if (k < 0.5) {
          float canal = smoothstep(0.93, 1.0, cos(th * 4.0)) * smoothstep(0.1, 0.5, s);   // 四条辐管
          float rim = smoothstep(0.9, 1.0, s);
          a = 0.07 + fr * fr * 0.5 + canal * 0.18 + rim * 0.3;
          c = base * (0.55 + fr * 0.7 + rim * 0.5);
        } else if (k > 1.5 && k < 2.5) { a = 0.5; c = vec3(1.0, 0.72, 0.86); }
        else if (k > 2.5) { a = 0.3 * (1.0 - s * 0.6); c = vec3(0.95, 0.85, 1.0); }
        else { a = 0.42 * (1.0 - s * 0.75); c = base; }
        float beat = 0.85 + 0.15 * sin(uPulse);
        c = c * (uLight * 0.55 + vec3(0.2)) + mix(base, uGlowCol, 0.5) * (0.12 + uGlow * 1.1) * beat * (k < 0.5 ? (0.35 + fr) : 1.0);
        gl_FragColor = vec4(c, clamp(a * (1.0 + uGlow * 0.5), 0.0, 0.95)); }`,
  });
  const mesh = new THREE.Mesh(jellyGeo(), m); mesh.renderOrder = 3;
  const g = new THREE.Group(); g.add(mesh);
  g.userData = { glowable: false, body: mesh, bodyM: m };
  return g;
}

const up = new THREE.Vector3(0, 1, 0), tv = new THREE.Vector3(), tq = new THREE.Quaternion();
/** 与 Fish 同样的对外接口（d / sp / pos / head / size / obj / update / setStartle） */
export class Jelly {
  constructor(d, scene, W) {
    this.d = d; this.sp = SP[d.sp]; this.W = W;
    this.u = { uPulse: { value: Math.random() * 6 }, uSway: { value: new THREE.Vector2() }, uLight: { value: new THREE.Color(1, 1, 1) } };
    this.obj = makeJellyMesh(this.u); scene.add(this.obj);
    this.indiv = 0.85 + Math.random() * 0.3; this.seed = Math.random() * 100;
    this.pos = new THREE.Vector3((Math.random() - 0.5) * 7, 2.4 + Math.random() * 2, (Math.random() - 0.5) * 3);
    if (d.enter) { this.pos.set((Math.random() - 0.5) * 3, T.WATER - 0.5, 0.3); delete d.enter; }
    this.vel = new THREE.Vector3(); this.head = new THREE.Vector3(0, 1, 0); this.axis = new THREE.Vector3(0, 1, 0);
    this.wt = this.pos.clone(); this.wtT = 0; this.speed = 0; this.hurry = 0; this.mode = "swim"; this.rest = 0;
    this.applyScale();
  }
  get size() { return this.sp.size * this.indiv; }
  applyScale() { this.obj.scale.setScalar(this.size); }
  setStartle(from) { this.hurry = 1.6; this.wt.copy(this.pos).sub(from).setLength(1.8).add(this.pos); this.wt.y = clamp(this.wt.y + 0.8, 1.6, T.WATER - 0.6); this.wtT = 3; }
  update(dt, t) {
    const W = this.W, p = this.pos, night = W.night;
    this.wtT -= dt; this.hurry = Math.max(0, this.hurry - dt);
    const g = W.ground(p.x, p.z) + 0.9;
    if (this.wtT <= 0 || p.distanceTo(this.wt) < 0.5) {
      this.wtT = 7 + Math.random() * 8;
      this.wt.set(lerp(T.X0 + 1, T.X1 - 1, Math.random()), lerp(Math.max(g + 0.6, 2.2), T.WATER - 0.9, Math.random()), lerp(T.Z0 + 0.8, T.Z1 - 0.8, Math.random()));
      this.rest = 0;
    }
    // 游到目标高度后歇一会儿：张着伞慢慢往下沉（真实的桃花水母就是这样“升—沉”循环）
    if (!this.rest && p.y > this.wt.y - 0.25) this.rest = 5 + Math.random() * 6;
    if (this.rest > 0) { this.rest -= dt; if (this.rest <= 0) { this.rest = 0; this.wtT = 0; } }
    const sh = W.show;
    if (sh) this.wt.set(Math.sin(t * 0.3 + this.seed) * 0.4, T.WATER - 1.0, Math.cos(t * 0.3 + this.seed) * 0.4); // 表演时在漩涡上方缓缓转
    const resting = this.rest > 0 && !sh && this.hurry <= 0;
    const rate = (night > 0.5 ? 2.1 : 2.9) * (1 + this.hurry) * (resting ? 0.55 : 1);
    this.u.uPulse.value += dt * rate;
    const c = Math.sin(this.u.uPulse.value);
    // 收缩的那一下把自己往伞顶方向推一小段
    tv.copy(this.wt).sub(p); tv.y += 0.5; tv.normalize();
    this.axis.lerp(tv.lerp(up, 0.45).normalize(), 1 - Math.exp(-dt * 0.9)).normalize();
    const kick = Math.max(0, Math.cos(this.u.uPulse.value)) * Math.max(0, c + 0.2);
    this.vel.addScaledVector(this.axis, kick * (0.75 + this.hurry * 0.6) * (resting ? 0.12 : 1) * dt);
    this.vel.y -= (resting ? 0.2 : 0.05) * dt;
    this.vel.multiplyScalar(Math.exp(-dt * 1.3));
    p.addScaledVector(this.vel, dt);
    if (p.y < g) { p.y = lerp(p.y, g, 0.1); this.vel.y = Math.max(this.vel.y, 0.02); this.wt.y = Math.max(this.wt.y, g + 1); }
    if (p.y > T.WATER - 0.4) { p.y = T.WATER - 0.4; this.vel.y = Math.min(this.vel.y, 0); this.wt.y = Math.min(this.wt.y, T.WATER - 1.2); }
    p.x = clamp(p.x, T.X0 + 0.5, T.X1 - 0.5); p.z = clamp(p.z, T.Z0 + 0.5, T.Z1 - 0.5);
    this.speed = this.vel.length(); this.head.copy(this.axis);
    this.u.uSway.value.set(this.vel.x, this.vel.z).multiplyScalar(2.2);
    const L = W.env && W.env.light; if (L) this.u.uLight.value.copy(L.sunC).multiplyScalar(clamp(L.sun * 0.45, 0.15, 1.3));
    this.obj.position.copy(p);
    tq.setFromUnitVectors(up, this.axis); this.obj.quaternion.slerp(tq, 1 - Math.exp(-dt * 3));
  }
}
