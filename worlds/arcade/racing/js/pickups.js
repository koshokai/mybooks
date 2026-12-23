/* 星际竞速 · 赛道上的“能量晶”与弯道指示牌
 * 能量晶沿赛车线成串摆放：跟着它跑就是好线路，整串吃满还有额外奖励。 */
import * as THREE from 'three';

const RESPAWN = 14; // 秒：等玩家跑远后再亮起来
const GROUP = 8, STEP = 8.5;

export class Crystals {
  constructor(track, pal) {
    this.track = track;
    this.items = [];
    this.groups = [];
    this.layout();
    this.build(pal);
    this.reset();
  }

  layout() {
    const tr = this.track, L = tr.length, span = GROUP * STEP;
    let side = 1, gi = 0;
    for (let s = 90; s + span < L - 40; s += span + 62) {
      const g = { n: 0, i0: this.items.length, count: GROUP };
      const curvy = Math.abs(tr.maxKappaAhead(s, span)) > 0.004;
      const pad = tr.pads.find((p) => p.s > s - 14 && p.s < s + span + 14);
      const amp = tr.half * 0.42;
      for (let i = 0; i < GROUP; i++) {
        const si = s + i * STEP, u = i / (GROUP - 1);
        let x;
        if (pad) x = pad.x * 0.9 + tr.lineAt(si) * 0.1;         // 引向加速带
        else if (curvy) x = tr.lineAt(si) * 0.8;                 // 弯里：正好是赛车线
        else x = side * amp * Math.cos(u * Math.PI);             // 直道：左右换线
        if (pad && Math.abs(si - pad.s) < 8) x = pad.x;
        this.items.push({ s: si, x, g: gi });
      }
      this.groups.push(g);
      side = -side; gi++;
    }
  }

  build(pal) {
    const n = this.items.length;
    const geo = new THREE.InstancedBufferGeometry();
    const oct = new THREE.OctahedronGeometry(1, 0);
    oct.scale(0.5, 0.85, 0.5);
    geo.setAttribute('position', oct.attributes.position);
    geo.setAttribute('normal', oct.attributes.normal);
    const pos = new Float32Array(n * 3), up = new Float32Array(n * 3), seed = new Float32Array(n);
    this.on = new Float32Array(n).fill(1);
    const f = { P: new THREE.Vector3(), T: new THREE.Vector3(), L: new THREE.Vector3(), U: new THREE.Vector3() };
    this.items.forEach((it, i) => {
      this.track.frameAt(it.s, f);
      const p = f.P.clone().addScaledVector(f.L, it.x).addScaledVector(f.U, 1.35);
      it.p = p;
      p.toArray(pos, i * 3); f.U.toArray(up, i * 3); seed[i] = i * 0.55;
    });
    geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3));
    geo.setAttribute('aUp', new THREE.InstancedBufferAttribute(up, 3));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
    this.onAttr = new THREE.InstancedBufferAttribute(this.on, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aOn', this.onAttr);
    geo.instanceCount = n;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uA: { value: new THREE.Color('#ff45c4') }, uB: { value: new THREE.Color('#b9f4ff') } },
      vertexShader: /* glsl */`
        attribute vec3 aPos, aUp; attribute float aSeed, aOn; uniform float uTime; varying vec3 vN; varying vec3 vV; varying float vD;
        void main() {
          float a = uTime * 2.4 + aSeed, c = cos(a), s = sin(a);
          mat3 R = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
          vec3 p = R * position * (0.35 + 0.65 * aOn) * step(0.02, aOn);
          vec3 w = aPos + p + aUp * sin(uTime * 3.0 + aSeed) * 0.16;
          vN = R * normal; vec4 mv = viewMatrix * vec4(w, 1.0);
          vV = normalize(cameraPosition - w); vD = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uA, uB; varying vec3 vN, vV; varying float vD;
        void main() {
          float d = max(dot(normalize(vN), normalize(vV)), 0.0);
          vec3 c = uA * (0.35 + 0.9 * d) + uB * pow(d, 9.0) * 1.1 + uA * pow(1.0 - d, 2.5) * 1.1;
          float fade = smoothstep(420.0, 260.0, vD);
          if (vD < 7.0 && fract(gl_FragCoord.x * 0.5 + floor(gl_FragCoord.y) * 0.25) > (vD - 3.0) / 4.0) discard; // 贴近镜头时淡出
          if (fade < 0.02) discard;
          gl_FragColor = vec4(c * fade, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    oct.dispose();
  }

  reset() {
    this.cool = new Float32Array(this.items.length);
    this.on.fill(1); this.onAttr.needsUpdate = true;
    this.groups.forEach((g) => { g.n = 0; });
    this.lastG = -1;
  }

  /** 每帧：处理重生动画与玩家拾取，返回事件数组 */
  update(dt, time, player) {
    this.mat.uniforms.uTime.value = time;
    let dirty = false;
    for (let i = 0; i < this.cool.length; i++) {
      if (this.cool[i] > 0) { this.cool[i] -= dt; if (this.cool[i] <= 0) dirty = true; }
      const want = this.cool[i] > 0 ? 0 : 1;
      if (this.on[i] !== want) { this.on[i] = want ? Math.min(1, this.on[i] + dt * 3) : 0; dirty = true; }
    }
    const out = [];
    if (player && !player.finished) {
      const L = this.track.length, s = player.s;
      const reach = 3 + player.speed * dt;
      for (let i = 0; i < this.items.length; i++) {
        if (this.cool[i] > 0) continue;
        const it = this.items[i];
        let d = s - it.s; if (d > L / 2) d -= L; else if (d < -L / 2) d += L;
        if (d < -2.5 || d > reach || Math.abs(player.x - it.x) > 2.9) continue;
        this.cool[i] = RESPAWN; dirty = true;
        const g = this.groups[it.g];
        if (this.lastG !== it.g) { this.lastG = it.g; g.n = 0; }
        g.n++;
        out.push({ p: it.p, n: g.n, full: g.n === g.count });
      }
    }
    if (dirty) this.onAttr.needsUpdate = true;
    return out;
  }
}

/* ---------- 弯道指示牌：立在弯道外侧护栏上方，箭头指向出弯方向 ---------- */
export function buildTurnBoards(track, pal) {
  const L = Math.floor(track.length), list = [];
  let run = null;
  const runs = [];
  for (let s = 0; s < L; s += 4) {
    const k = track.kappaAt(s), hot = Math.abs(k) > 0.0052;
    if (hot && (!run || Math.sign(run.k) !== Math.sign(k))) { run = { a: s, b: s, k }; runs.push(run); }
    else if (hot) { run.b = s; if (Math.abs(k) > Math.abs(run.k)) run.k = k; }
    else run = null;
  }
  for (const r of runs) {
    if (r.b - r.a < 24) continue;
    const sharp = Math.abs(r.k) > 0.0088 ? 1 : 0;
    const gap = sharp ? 15 : 24;
    for (let s = r.a - 6; s < r.b - 8; s += gap) list.push({ s, dir: Math.sign(r.k), sharp });
  }
  const geo = new THREE.InstancedBufferGeometry();
  const pl = new THREE.PlaneGeometry(1, 1);
  geo.index = pl.index; geo.setAttribute('position', pl.attributes.position); geo.setAttribute('uv', pl.attributes.uv);
  const n = list.length;
  const P = new Float32Array(n * 3), X = new Float32Array(n * 3), Y = new Float32Array(n * 3), D = new Float32Array(n * 2);
  const f = { P: new THREE.Vector3(), T: new THREE.Vector3(), L: new THREE.Vector3(), U: new THREE.Vector3() };
  list.forEach((b, i) => {
    track.frameAt(b.s, f);
    const p = f.P.clone().addScaledVector(f.L, -b.dir * (track.half + 1.4)).addScaledVector(f.U, 4.6);
    // 牌面朝来车，略向赛道内侧转
    const x = f.L.clone().negate().multiplyScalar(0.9).addScaledVector(f.T, -b.dir * 0.44).normalize();
    p.toArray(P, i * 3); x.multiplyScalar(b.sharp ? 6.4 : 5.2).toArray(X, i * 3); f.U.clone().multiplyScalar(b.sharp ? 2.7 : 2.2).toArray(Y, i * 3);
    D[i * 2] = b.dir; D[i * 2 + 1] = b.sharp;
  });
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 3));
  geo.setAttribute('aX', new THREE.InstancedBufferAttribute(X, 3));
  geo.setAttribute('aY', new THREE.InstancedBufferAttribute(Y, 3));
  geo.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 2));
  geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uA: { value: new THREE.Color(pal.accent) }, uB: { value: new THREE.Color('#ff3b5c') } },
    vertexShader: /* glsl */`
      attribute vec3 aP, aX, aY; attribute vec2 aD; varying vec2 vUv; varying float vS, vDist;
      void main() {
        vec3 w = aP + aX * position.x + aY * position.y;
        vUv = vec2(aD.x > 0.0 ? 1.0 - uv.x : uv.x, uv.y); vS = aD.y;
        vec4 mv = viewMatrix * vec4(w, 1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uA, uB; varying vec2 vUv; varying float vS, vDist;
      void main() {
        float y = abs(vUv.y - 0.5);
        float x = vUv.x * 3.0 + y * 1.5 - uTime * (1.6 + vS * 1.4);
        float v = fract(x);
        float arrow = smoothstep(0.0, 0.1, v) * (1.0 - smoothstep(0.46, 0.56, v)) * smoothstep(0.42, 0.36, y);
        float edge = max(smoothstep(0.47, 0.5, y), max(smoothstep(0.03, 0.0, vUv.x), smoothstep(0.97, 1.0, vUv.x)));
        vec3 c = mix(uA, uB, vS);
        vec3 col = c * (0.08 + arrow * 1.15 + edge * 0.8);
        gl_FragColor = vec4(col, (0.35 + arrow * 0.6 + edge * 0.5) * smoothstep(420.0, 240.0, vDist));
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, mat, count: n };
}
