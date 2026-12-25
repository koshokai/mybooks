/* 天气：每颗星球的曝光、太阳强度、雾、飘在空中的沙雪灰烬、闪电；还有灯站的光束。 */
import * as THREE from "three";
const V = THREE.Vector3, ex = (dt, k) => 1 - Math.exp(-dt * k);
// 天空本身由 planet.js 画；这里管曝光、太阳强度、雾、飘在空中的东西。sc = 太阳颜色；wh = 背光有多白（冰原、晶雾上白甲不能发蓝）；wx = 飘的东西（见 FALL）
export const GRADES = {
  sea: { wh: 0, exp: 0.95, cool: 0.9, tint: [1, 1, 1], duo: 0, sc: [7.4, 3.7, 1.6], sky: 1, sun: 1, amb: 1.15, fog: 0.00088, disc: 1, rain: 0, bolt: 0 },
  dunes: { wh: 0, exp: 0.88, cool: 0.35, tint: [1.02, 1, 0.96], duo: 0, sc: [8.2, 5.9, 3.9], sky: 1, sun: 1, amb: 1.0, fog: 0.00125, disc: 1, rain: 0.8, bolt: 0 },
  lava: { wh: 0, exp: 1.10, cool: 0.5, tint: [1, 1, 1], duo: 0, sc: [5.2, 1.9, 0.75], sky: 1, sun: 1, amb: 1.5, fog: 0.0015, disc: 1, rain: 1, bolt: 0.12 },
  crystal: { wh: 0.45, exp: 0.98, cool: 0.8, tint: [0.92, 1.03, 1.06], duo: 0.05, sc: [3.0, 4.4, 4.2], sky: 1, sun: 1, amb: 1.35, fog: 0.0027, disc: 0.7, rain: 0.8, bolt: 0 },
  ice: { wh: 1, exp: 1.06, cool: 0.4, tint: [1.0, 1.0, 1.01], duo: 0.02, sc: [4.8, 4.6, 4.3], sky: 1, sun: 1, amb: 1.55, fog: 0.0019, disc: 0.5, rain: 1, bolt: 0.35 },
  wreck: { wh: 0, exp: 1.22, cool: 0.9, tint: [0.96, 0.95, 1.08], duo: 0.04, sc: [4.4, 4.2, 5.6], sky: 1, sun: 1, amb: 1.75, fog: 0.00125, disc: 1, rain: 0.5, bolt: 0.08 },
  rift: { wh: 0, exp: 1.18, cool: 0.6, tint: [1.03, 0.97, 0.97], duo: 0, sc: [4.8, 2.9, 2.5], sky: 1, sun: 1, amb: 1.7, fog: 0.00135, disc: 1, rain: 0.9, bolt: 0.2 },
};
/** 空中飘的东西：v 速度，s 拖尾（米），c 颜色，p 颗粒大小（0 = 画成线），a 是否发光 */
const FALL = {
  sea: null, dunes: { v: [38, -2.5, 15], s: [-2.4, 0.16, -0.95], c: [0.85, 0.47, 0.28], p: 0 }, lava: { v: [5, 7, 2], s: [0, 0, 0], c: [3.0, 0.70, 0.12], p: 0.17, w: 1 }, crystal: { v: [1.2, 0.8, 0.6], s: [0, 0, 0], c: [0.30, 1.2, 1.15], p: 0.15, w: 1 },
  ice: { v: [24, -17, 9], s: [0, 0, 0], c: [0.80, 0.90, 1.0], p: 0.20 }, wreck: { v: [3.5, -1.2, 1.4], s: [0, 0, 0], c: [0.42, 0.38, 0.55], p: 0.12 }, rift: { v: [2, 5.5, -1.5], s: [0, 0, 0], c: [1.9, 0.34, 0.12], p: 0.17, w: 1 },
};
export function createWeather({ scene, W, fin, sky, sunL, rimL, audio, tier, envs }) {
  const cp = (q) => ({ ...q, tint: [...q.tint], sc: [...q.sc] }); let g = cp(GRADES.sea), to = GRADES.sea, fall = null, k = 1, boltT = 6, fl = 0, on = false, pin = 0, pinOn = false; const f0 = new THREE.Vector4(), cv = document.querySelector("#c") || { height: 800 };
  // 沙、雪、灰、火星、光尘：跟着镜头的一盒子颗粒，全部在显卡上动
  const n = Math.round(2600 * tier.particles), pos = new Float32Array(n * 6), tip = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); pos.set([x, y, z, x, y, z], i * 6); tip[i * 2 + 1] = 1; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); rg.setAttribute("tip", new THREE.BufferAttribute(tip, 1));
  const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: W.uTime, uC: { value: new V() }, uK: { value: 0 }, uV: { value: new V() }, uS: { value: new V() }, uCol: { value: new V() }, uP: { value: 0 }, uH: { value: 800 }, uW: { value: 0 } },
    vertexShader: "attribute float tip; uniform float uTime, uP, uH, uW; uniform vec3 uC, uV, uS; varying float vA; void main(){ vec3 b = vec3(90.0, 60.0, 90.0); vec3 p = position * b; p += uTime * uV * (0.75 + position.yzx * 0.5); p += uW * vec3(sin(uTime * 0.9 + position.x * 40.0), sin(uTime * 0.7 + position.z * 50.0), cos(uTime * 0.8 + position.y * 40.0)) * 1.6; p = mod(p - uC, b) - b * 0.5 + uC; float d = length(p.xz - uC.xz); p += uS * tip; gl_PointSize = clamp(uP * (0.6 + position.z * 0.9) * uH / max(length(p - uC), 1.0), 1.0, 16.0); vA = (1.0 - tip * 0.8) * smoothstep(45.0, 22.0, d) * smoothstep(1.5, 6.0, d); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }",
    fragmentShader: "varying float vA; uniform float uK, uP; uniform vec3 uCol; void main(){ float a = vA; if (uP > 0.0) { vec2 q = gl_PointCoord * 2.0 - 1.0; a *= smoothstep(1.0, 0.1, dot(q, q)); } gl_FragColor = vec4(uCol * a * uK * 0.42, 1.0); }" });
  const pg = new THREE.BufferGeometry(); { const m = Math.round(n * 0.62), a = new Float32Array(m * 3); for (let i = 0; i < m * 3; i++) a[i] = Math.random(); pg.setAttribute("position", new THREE.BufferAttribute(a, 3)); pg.setAttribute("tip", new THREE.BufferAttribute(new Float32Array(m), 1)); } const dots = new THREE.Points(pg, rm); dots.frustumCulled = false; dots.visible = false; dots.renderOrder = 6; scene.add(dots); const rain = new THREE.LineSegments(rg, rm); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 6; scene.add(rain);
  // 灯塔：平时是黑的。终章才会亮
  const beacon = new THREE.Group(); beacon.position.set(70, 56, 300); beacon.visible = false; scene.add(beacon);
  const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 }, uE: { value: 1.6 } }, vertexShader: "varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }", fragmentShader: "varying float vY; varying vec3 vN, vV; uniform float uK, uE; void main(){ float f = pow(abs(dot(normalize(vN), vV)), uE < 1.0 ? 0.8 : 2.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * f * pow(vY, uE) * 0.5 * uK, 1.0); }" });
  const arms = [1, -1].map((s) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 24, 900, 24, 1, true).translate(0, -450, 0).rotateZ((Math.PI / 2) * s), bm); beacon.add(c); return c; }); beacon.add(new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7, 4.4) })));
  // 光柱照到的地方：水面一片光、目标身后一团光晕
  const gc = document.createElement("canvas"); gc.width = gc.height = 128; { const x = gc.getContext("2d"), r = x.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, "rgba(255,232,190,1)"); r.addColorStop(0.35, "rgba(255,214,150,.45)"); r.addColorStop(1, "rgba(255,200,120,0)"); x.fillStyle = r; x.fillRect(0, 0, 128, 128); } const gt = new THREE.CanvasTexture(gc);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(260, 200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); halo.scale.set(190, 150, 1); pool.visible = halo.visible = false; pool.renderOrder = 5; scene.add(pool, halo);
  const target = new V(0, 30, -400), q = new V();
  return {
    g, beacon, rain, on(b) { on = b; if (!b) { rain.visible = dots.visible = false; } },
    set(name, dur = 0) { to = GRADES[name] || GRADES.sea; fall = FALL[name] || null; if (fall) { const u = rm.uniforms; u.uV.value.set(...fall.v); u.uS.value.set(...fall.s); u.uCol.value.set(...fall.c); u.uP.value = fall.p; u.uW.value = fall.w || 0; } k = dur ? 1.6 / dur : 1e3; }, get name() { return to; },
    /** 灯塔：off | spin（日常转动）| pin（照住目标） */
    lamp(m) { beacon.visible = m !== "off"; pinOn = m === "pin"; arms[1].visible = !pinOn; pin = pinOn ? 0 : 1; },
    update(dt, cam, sunVis) {
      const e = k > 100 ? 1 : ex(dt, k); for (const key in g) if (Array.isArray(g[key])) for (let i = 0; i < 3; i++) g[key][i] += (to[key][i] - g[key][i]) * e; else g[key] += (to[key] - g[key]) * e; if (!on) return;
      fl = Math.max(0, fl - dt * 3.4); if (g.bolt > 0.05 && (boltT -= dt) < 0) { boltT = (5 + Math.random() * 9) / g.bolt; fl = 1; setTimeout(() => audio.play("boom2", 0.35 * g.bolt, Math.random() - 0.5, 0.5), 500 + Math.random() * 900); } const b = fl > 0.72 || (fl < 0.55 && fl > 0.3) ? fl * 1.5 : fl * 0.3;
      W.uSkyV.value.z = g.sky * (1 + b * 1.6); W.uAmb.value = g.amb * (1 + b * 1.2); W.uFog.value.set(g.fog, 0.006, 1, g.disc * g.sun); W.uSunCol.value.setRGB(g.sc[0] * g.sun, g.sc[1] * g.sun, g.sc[2] * g.sun); sky.material.uniforms.uDisc.value = g.disc; fin.uExp.value = g.exp; fin.uCool.value = g.cool; fin.uTint.value.setRGB(...g.tint); fin.uDuo.value = g.duo;
      const m = Math.max(...g.sc), pw = Math.max(0.42, (m * g.sun) / 7.2); sunL.color.setRGB(g.sc[0] / m, (g.sc[1] / m) * 1.29, Math.min(1, (g.sc[2] / m) * 1.9)); sunL.intensity = 6.2 * (0.14 + 0.86 * sunVis) * pw; rimL.intensity = 1.3 + (1 - pw) * 2.2 + b * 3; rimL.color.setRGB(0.42 + 0.44 * g.wh, 0.60 + 0.32 * g.wh, 1); scene.environment = envs.city; scene.environmentIntensity = g.amb * (1 + b);
      const ra = !!fall && g.rain > 0.04; rain.visible = ra && !fall.p; dots.visible = ra && !!fall.p; if (ra) { rm.uniforms.uC.value.copy(cam.position); rm.uniforms.uK.value = g.rain * (1 + b); rm.uniforms.uH.value = cv.height; }
      if (beacon.visible) { if (pinOn) { pin = Math.min(1, pin + dt / 1.6); q.copy(target).sub(beacon.position); beacon.rotation.set(0, Math.atan2(-q.z, q.x), 0); beacon.rotation.order = "YXZ"; arms[0].rotation.z = Math.asin(q.y / q.length()); bm.uniforms.uK.value = 3.2 * pin; bm.uniforms.uE.value = 0.5; pool.visible = true; pool.position.set(target.x, 0.6, target.z); pool.material.opacity = 0.75 * pin; halo.visible = true; halo.position.copy(target); halo.material.opacity = 0.5 * pin; } else { beacon.rotation.set(0, W.uTime.value * 0.5, 0); arms[0].rotation.z = 0; bm.uniforms.uK.value = 1; bm.uniforms.uE.value = 1.6; pool.visible = halo.visible = false; } } else pool.visible = halo.visible = false;
    },
    off() { fin.uDuo.value = 0; fin.uTint.value.setRGB(1, 1, 1); W.uSkyV.value.z = 1; W.uAmb.value = 1; scene.environmentIntensity = 1; sky.material.uniforms.uDisc.value = 1; rain.visible = dots.visible = false; },
  };
}
