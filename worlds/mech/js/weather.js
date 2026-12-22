/* 天色与天气：同一座城，用曝光 / 换色 / 雾 / 太阳强度做出黄昏、正午、浓雾、暴雨、深夜、黎明；还有雨、闪电、灯塔的光束。 */
import * as THREE from "three";
const V = THREE.Vector3, ex = (dt, k) => 1 - Math.exp(-dt * k);
export const GRADES = {
  dusk: { exp: 0.92, cool: 1, tint: [1, 1, 1], duo: 0, sky: 1, sun: 1, amb: 1, fog: 0.00135, disc: 1, rain: 0, bolt: 0 },
  noon: { exp: 1.0, cool: 0.6, tint: [0.96, 1.03, 1.08], duo: 0.6, sky: 1.0, sun: 1.05, amb: 1.25, fog: 0.0012, disc: 0.35, rain: 0, bolt: 0 },
  fog: { exp: 0.95, cool: 1, tint: [0.86, 1.02, 1.10], duo: 0.72, sky: 0.55, sun: 0.28, amb: 0.85, fog: 0.0042, disc: 0, rain: 0, bolt: 0 },
  storm: { exp: 1.0, cool: 1, tint: [0.80, 0.99, 1.18], duo: 0.78, sky: 0.36, sun: 0.26, amb: 0.62, fog: 0.0028, disc: 0, rain: 1, bolt: 1 },
  night: { exp: 1.05, cool: 1, tint: [0.72, 0.94, 1.30], duo: 0.74, sky: 0.22, sun: 0.24, amb: 0.46, fog: 0.0019, disc: 0, rain: 0.45, bolt: 0.3 },
  dawn: { exp: 1.06, cool: 0.7, tint: [1.12, 0.99, 0.90], duo: 0.18, sky: 1.25, sun: 1.25, amb: 1.3, fog: 0.0011, disc: 1, rain: 0, bolt: 0 },
};
export function createWeather({ scene, W, fin, sky, sunL, rimL, audio, tier }) {
  let g = { ...GRADES.dusk, tint: [1, 1, 1] }, to = GRADES.dusk, k = 1, boltT = 6, fl = 0, on = false, pin = 0, pinOn = false; const f0 = new THREE.Vector4();
  // 雨：跟着镜头的一盒子线段，全部在显卡上动
  const n = Math.round(2600 * tier.particles), pos = new Float32Array(n * 6), tip = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); pos.set([x, y, z, x, y, z], i * 6); tip[i * 2 + 1] = 1; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); rg.setAttribute("tip", new THREE.BufferAttribute(tip, 1));
  const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: W.uTime, uC: { value: new V() }, uK: { value: 0 } },
    vertexShader: "attribute float tip; uniform float uTime; uniform vec3 uC; varying float vA; void main(){ vec3 b = vec3(90.0, 60.0, 90.0); vec3 p = position * b; p.y -= uTime * (95.0 + position.x * 40.0); p.x += uTime * 14.0; p = mod(p - uC, b) - b * 0.5 + uC; float d = length(p.xz - uC.xz); p += vec3(-0.35, 2.6, 0.0) * tip; vA = (1.0 - tip * 0.8) * smoothstep(45.0, 22.0, d) * smoothstep(1.5, 6.0, d); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }",
    fragmentShader: "varying float vA; uniform float uK; void main(){ gl_FragColor = vec4(vec3(0.55, 0.68, 0.80) * vA * uK * 0.34, 1.0); }" });
  const rain = new THREE.LineSegments(rg, rm); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 6; scene.add(rain);
  // 灯塔：平时是黑的。终章才会亮
  const beacon = new THREE.Group(); beacon.position.set(70, 56, 300); beacon.visible = false; scene.add(beacon);
  const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 } }, vertexShader: "varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }", fragmentShader: "varying float vY; varying vec3 vN, vV; uniform float uK; void main(){ float f = pow(abs(dot(normalize(vN), vV)), 2.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * f * pow(vY, 1.6) * 0.5 * uK, 1.0); }" });
  const arms = [1, -1].map((s) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 24, 900, 24, 1, true).translate(0, -450, 0).rotateZ((Math.PI / 2) * s), bm); beacon.add(c); return c; }); beacon.add(new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7, 4.4) })));
  const target = new V(0, 30, -400), q = new V();
  return {
    g, beacon, rain, on(b) { on = b; if (!b) { rain.visible = false; } },
    set(name, dur = 0) { to = GRADES[name] || GRADES.dusk; k = dur ? 1.6 / dur : 1e3; }, get name() { return to; },
    /** 灯塔：off | spin（日常转动）| pin（照住目标） */
    lamp(m) { beacon.visible = m !== "off"; pinOn = m === "pin"; arms[1].visible = !pinOn; pin = pinOn ? 0 : 1; },
    update(dt, cam, sunVis) {
      const e = k > 100 ? 1 : ex(dt, k); for (const key in g) if (key === "tint") for (let i = 0; i < 3; i++) g.tint[i] += (to.tint[i] - g.tint[i]) * e; else g[key] += (to[key] - g[key]) * e; if (!on) return;
      fl = Math.max(0, fl - dt * 3.4); if (g.bolt > 0.05 && (boltT -= dt) < 0) { boltT = (5 + Math.random() * 9) / g.bolt; fl = 1; setTimeout(() => audio.play("boom2", 0.35 * g.bolt, Math.random() - 0.5, 0.5), 500 + Math.random() * 900); } const b = fl > 0.72 || (fl < 0.55 && fl > 0.3) ? fl * 1.5 : fl * 0.3;
      W.uSkyV.value.z = g.sky * (1 + b * 1.6); W.uAmb.value = g.amb * (1 + b * 1.2); W.uFog.value.set(g.fog, 0.006, 1, g.disc * g.sun); W.uSunCol.value.setRGB(7.2 * g.sun, 3.35 * g.sun, 1.25 * g.sun); sky.material.uniforms.uDisc.value = g.disc; fin.uExp.value = g.exp; fin.uCool.value = g.cool; fin.uTint.value.setRGB(...g.tint); fin.uDuo.value = g.duo;
      sunL.intensity = 6.2 * (0.14 + 0.86 * sunVis) * (0.35 + 0.65 * g.sun) * Math.min(1, 0.3 + g.sun); rimL.intensity = 1.3 + (1 - g.sun) * 1.7 + b * 3; scene.environmentIntensity = Math.max(0.34, Math.pow(g.sky, 0.7)) * (1 + b);
      rain.visible = g.rain > 0.04; if (rain.visible) { rm.uniforms.uC.value.copy(cam.position); rm.uniforms.uK.value = g.rain * (1 + b * 2); }
      if (beacon.visible) { if (pinOn) { pin = Math.min(1, pin + dt / 1.6); q.copy(target).sub(beacon.position); beacon.rotation.set(0, Math.atan2(-q.z, q.x), 0); beacon.rotation.order = "YXZ"; arms[0].rotation.z = Math.asin(q.y / q.length()); bm.uniforms.uK.value = 3.4 * pin; } else { beacon.rotation.set(0, W.uTime.value * 0.5, 0); arms[0].rotation.z = 0; bm.uniforms.uK.value = 1; } }
    },
    off() { fin.uDuo.value = 0; fin.uTint.value.setRGB(1, 1, 1); W.uSkyV.value.z = 1; W.uAmb.value = 1; scene.environmentIntensity = 1; sky.material.uniforms.uDisc.value = 1; rain.visible = false; },
  };
}
