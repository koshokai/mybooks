/* 天色与天气：同一座城，用曝光 / 换色 / 雾 / 太阳强度做出黄昏、正午、浓雾、暴雨、深夜、黎明；还有雨、闪电、灯塔的光束。 */
import * as THREE from "three";
const V = THREE.Vector3, ex = (dt, k) => 1 - Math.exp(-dt * k);
// sc = 太阳（月亮）颜色，st = 天空换成的颜色，sd = 换色程度；duo 只是最后一点点统一色调，太大机体会发灰
export const GRADES = {
  dusk: { exp: 0.92, cool: 1, tint: [1, 1, 1], duo: 0, st: [1, 1, 1], sd: 0, sc: [7.2, 3.35, 1.25], sky: 1, sun: 1, amb: 1, fog: 0.00135, disc: 1, rain: 0, bolt: 0 },
  noon: { exp: 0.98, cool: 0.5, tint: [0.97, 1.02, 1.06], duo: 0.12, st: [0.74, 1.0, 1.34], sd: 0.86, sc: [6.4, 5.7, 4.6], sky: 0.98, sun: 1, amb: 1.2, fog: 0.0012, disc: 0.12, rain: 0, bolt: 0 },
  fog: { exp: 0.98, cool: 1, tint: [0.86, 1.02, 1.10], duo: 0.22, st: [0.74, 1.02, 1.12], sd: 0.94, sc: [2.4, 2.9, 3.1], sky: 0.52, sun: 0.7, amb: 0.8, fog: 0.0040, disc: 0, rain: 0, bolt: 0 },
  storm: { exp: 1.0, cool: 1, tint: [0.80, 0.99, 1.18], duo: 0.2, st: [0.62, 0.98, 1.28], sd: 0.95, sc: [1.5, 2.1, 2.8], sky: 0.34, sun: 0.8, amb: 0.6, fog: 0.0026, disc: 0, rain: 1, bolt: 1 },
  night: { exp: 1.06, cool: 1, tint: [0.72, 0.94, 1.30], duo: 0.16, st: [0.48, 0.88, 1.50], sd: 0.95, sc: [1.1, 1.8, 3.0], sky: 0.22, sun: 0.9, amb: 0.44, fog: 0.0018, disc: 0, rain: 0.45, bolt: 0.3 },
  dawn: { exp: 1.04, cool: 0.7, tint: [1.12, 0.99, 0.90], duo: 0.08, st: [1.1, 0.95, 0.9], sd: 0.12, sc: [8.0, 4.4, 2.0], sky: 1.25, sun: 1.1, amb: 1.3, fog: 0.0011, disc: 1, rain: 0, bolt: 0 },
};
export function createWeather({ scene, W, fin, sky, sunL, rimL, audio, tier, envs }) {
  const cp = (q) => ({ ...q, tint: [...q.tint], st: [...q.st], sc: [...q.sc] }); let g = cp(GRADES.dusk), to = GRADES.dusk, k = 1, boltT = 6, fl = 0, on = false, pin = 0, pinOn = false; const f0 = new THREE.Vector4();
  // 雨：跟着镜头的一盒子线段，全部在显卡上动
  const n = Math.round(2600 * tier.particles), pos = new Float32Array(n * 6), tip = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); pos.set([x, y, z, x, y, z], i * 6); tip[i * 2 + 1] = 1; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); rg.setAttribute("tip", new THREE.BufferAttribute(tip, 1));
  const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: W.uTime, uC: { value: new V() }, uK: { value: 0 } },
    vertexShader: "attribute float tip; uniform float uTime; uniform vec3 uC; varying float vA; void main(){ vec3 b = vec3(90.0, 60.0, 90.0); vec3 p = position * b; p.y -= uTime * (95.0 + position.x * 40.0); p.x += uTime * 14.0; p = mod(p - uC, b) - b * 0.5 + uC; float d = length(p.xz - uC.xz); p += vec3(-0.35, 2.6, 0.0) * tip; vA = (1.0 - tip * 0.8) * smoothstep(45.0, 22.0, d) * smoothstep(1.5, 6.0, d); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }",
    fragmentShader: "varying float vA; uniform float uK; void main(){ gl_FragColor = vec4(vec3(0.55, 0.68, 0.80) * vA * uK * 0.34, 1.0); }" });
  const rain = new THREE.LineSegments(rg, rm); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 6; scene.add(rain);
  // 灯塔：平时是黑的。终章才会亮
  const beacon = new THREE.Group(); beacon.position.set(70, 56, 300); beacon.visible = false; scene.add(beacon);
  const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 }, uE: { value: 1.6 } }, vertexShader: "varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }", fragmentShader: "varying float vY; varying vec3 vN, vV; uniform float uK, uE; void main(){ float f = pow(abs(dot(normalize(vN), vV)), uE < 1.0 ? 0.8 : 2.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * f * pow(vY, uE) * 0.5 * uK, 1.0); }" });
  const arms = [1, -1].map((s) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 24, 900, 24, 1, true).translate(0, -450, 0).rotateZ((Math.PI / 2) * s), bm); beacon.add(c); return c; }); beacon.add(new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7, 4.4) })));
  // 光柱照到的地方：水面一片光、目标身后一团光晕
  const gc = document.createElement("canvas"); gc.width = gc.height = 128; { const x = gc.getContext("2d"), r = x.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, "rgba(255,232,190,1)"); r.addColorStop(0.35, "rgba(255,214,150,.45)"); r.addColorStop(1, "rgba(255,200,120,0)"); x.fillStyle = r; x.fillRect(0, 0, 128, 128); } const gt = new THREE.CanvasTexture(gc);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(260, 200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); halo.scale.set(190, 150, 1); pool.visible = halo.visible = false; pool.renderOrder = 5; scene.add(pool, halo);
  const target = new V(0, 30, -400), q = new V();
  return {
    g, beacon, rain, on(b) { on = b; if (!b) { rain.visible = false; } },
    set(name, dur = 0) { to = GRADES[name] || GRADES.dusk; k = dur ? 1.6 / dur : 1e3; }, get name() { return to; },
    /** 灯塔：off | spin（日常转动）| pin（照住目标） */
    lamp(m) { beacon.visible = m !== "off"; pinOn = m === "pin"; arms[1].visible = !pinOn; pin = pinOn ? 0 : 1; },
    update(dt, cam, sunVis) {
      const e = k > 100 ? 1 : ex(dt, k); for (const key in g) if (Array.isArray(g[key])) for (let i = 0; i < 3; i++) g[key][i] += (to[key][i] - g[key][i]) * e; else g[key] += (to[key] - g[key]) * e; if (!on) return;
      fl = Math.max(0, fl - dt * 3.4); if (g.bolt > 0.05 && (boltT -= dt) < 0) { boltT = (5 + Math.random() * 9) / g.bolt; fl = 1; setTimeout(() => audio.play("boom2", 0.35 * g.bolt, Math.random() - 0.5, 0.5), 500 + Math.random() * 900); } const b = fl > 0.72 || (fl < 0.55 && fl > 0.3) ? fl * 1.5 : fl * 0.3;
      W.uSkyV.value.z = g.sky * (1 + b * 1.6); W.uAmb.value = g.amb * (1 + b * 1.2); W.uFog.value.set(g.fog, 0.006, 1, g.disc * g.sun); W.uSkyT.value.set(...g.st, g.sd); W.uSunCol.value.setRGB(g.sc[0] * g.sun, g.sc[1] * g.sun, g.sc[2] * g.sun); sky.material.uniforms.uDisc.value = g.disc; fin.uExp.value = g.exp; fin.uCool.value = g.cool; fin.uTint.value.setRGB(...g.tint); fin.uDuo.value = g.duo;
      const m = Math.max(...g.sc), pw = Math.max(0.42, (m * g.sun) / 7.2); sunL.color.setRGB(g.sc[0] / m, (g.sc[1] / m) * 1.29, Math.min(1, (g.sc[2] / m) * 1.9)); sunL.intensity = 6.2 * (0.14 + 0.86 * sunVis) * pw; rimL.intensity = 1.3 + (1 - pw) * 2.2 + b * 3; scene.environment = g.sd > 0.5 ? envs.cool : envs.city; scene.environmentIntensity = Math.max(0.40, Math.pow(g.sky, 0.6)) * (1 + b);
      rain.visible = g.rain > 0.04; if (rain.visible) { rm.uniforms.uC.value.copy(cam.position); rm.uniforms.uK.value = g.rain * (1 + b * 2); }
      if (beacon.visible) { if (pinOn) { pin = Math.min(1, pin + dt / 1.6); q.copy(target).sub(beacon.position); beacon.rotation.set(0, Math.atan2(-q.z, q.x), 0); beacon.rotation.order = "YXZ"; arms[0].rotation.z = Math.asin(q.y / q.length()); bm.uniforms.uK.value = 3.2 * pin; bm.uniforms.uE.value = 0.5; pool.visible = true; pool.position.set(target.x, 0.6, target.z); pool.material.opacity = 0.75 * pin; halo.visible = true; halo.position.copy(target); halo.material.opacity = 0.5 * pin; } else { beacon.rotation.set(0, W.uTime.value * 0.5, 0); arms[0].rotation.z = 0; bm.uniforms.uK.value = 1; bm.uniforms.uE.value = 1.6; pool.visible = halo.visible = false; } } else pool.visible = halo.visible = false;
    },
    off() { fin.uDuo.value = 0; fin.uTint.value.setRGB(1, 1, 1); W.uSkyV.value.z = 1; W.uSkyT.value.w = 0; W.uAmb.value = 1; scene.environmentIntensity = 1; sky.material.uniforms.uDisc.value = 1; rain.visible = false; },
  };
}
