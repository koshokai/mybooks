/*
 * 场景底座：共用着色片段、镜面、波纹、水面、地面倒影。机库在 deck.js，星球在 planet.js。
 */
import * as THREE from "three";
export { loadHangar } from "./deck.js";

export const SUN = new THREE.Vector3(0.608, 0.156, 0.778).normalize();
export const WATER_Y = 0.85;
export const SKY_TOP = 0.5; // 天空贴图只存了地平线以上

const tl = new THREE.TextureLoader();
export function tex(u, { srgb = false, repeat = false, aniso = 4, mip = true } = {}, on) {
  return new Promise((ok, no) => tl.load(u, (t) => {
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } on && on(u); ok(t);
  }, undefined, () => no(new Error("load " + u))));
}

export const SKY_GLSL = `
uniform sampler2D tSky; uniform vec4 uSkyV, uSkyT; // uSkyV: v0(地平线) , v1(天顶), 亮度, _
vec3 dec(vec3 e){ e = pow(clamp(e, 0.0, 0.985), vec3(2.2)); e = e / (1.0 - e); return mix(e, dot(e, vec3(0.3, 0.6, 0.1)) * uSkyT.rgb, uSkyT.w); } // uSkyT：换色（夜、雨、雾），.w = 程度
vec2 skyUV(vec3 d){ return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, clamp((asin(clamp(d.y, -1.0, 1.0)) * 0.63661977 - uSkyV.x) / (1.0 - uSkyV.x), 0.003, 0.997)); }
vec3 skyLod(vec3 d, float lod){ return dec(textureLod(tSky, skyUV(d), lod).rgb) * uSkyV.z; }
`;
export const FOG_GLSL = `
uniform vec4 uFog; uniform vec3 uCam; uniform vec3 uSun, uSunCol; // uFog: 密度, 高度衰减, 强度, 太阳光晕
vec3 applyFog(vec3 c, vec3 wp){
  if (uFog.z < 0.001) return c;
  vec3 v = wp - uCam; float d = length(v); vec3 dir = v / max(d, 0.001);
  float f = 1.0 - exp(-pow(d * uFog.x, 1.35)); f *= mix(1.0, exp(-max(wp.y, 0.0) * uFog.y), 0.6);
  vec3 fc = skyLod(normalize(vec3(dir.x, 0.055, dir.z)), 5.0);
  float s = max(dot(dir, uSun), 0.0); fc += uSunCol * 0.14 * pow(s, 12.0) * 0.30 * uFog.w;
  return mix(c, fc, clamp(f, 0.0, 1.0) * uFog.z);
}`;

export function createWorldUniforms() {
  return {
    tSky: { value: null }, uSkyV: { value: new THREE.Vector4(-0.06, 1, 1, 0) }, uSkyT: { value: new THREE.Vector4(1, 1, 1, 0) }, uFog: { value: new THREE.Vector4(0.00135, 0.006, 1, 1) }, uAmb: { value: 1 }, uCam: { value: new THREE.Vector3() }, uMe: { value: new THREE.Vector4(0, 0, 0, 0) }, uSun: { value: SUN.clone() },
    uSunCol: { value: new THREE.Color(7.2, 3.35, 1.25) }, uTime: { value: 0 }, uGlow: { value: 0 }, uGlowP: { value: new THREE.Vector4(0, 0, 0, 30) }, uGlowC: { value: new THREE.Color(1, 0.5, 0.2) },
  };
}

/** 平面镜像：水面、机库地面共用 */
export function createMirror(renderer, scale) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true }), cam = new THREE.PerspectiveCamera(), mtx = new THREE.Matrix4();
  const plane = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4(), n = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), t = new THREE.Vector3(), rot = new THREE.Matrix4();
  return {
    rt, mtx, cam, setSize(w, h) { rt.setSize(Math.max(8, Math.round(w * scale)), Math.max(8, Math.round(h * scale))); },
    render(scene, camera, y, hide) {
      if (camera.position.y <= y + 0.05) return;
      camera.updateMatrixWorld(); cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = camera.near; cam.far = camera.far;
      v.setFromMatrixPosition(camera.matrixWorld); v.y = 2 * y - v.y; rot.extractRotation(camera.matrixWorld);
      t.set(0, 0, -1).applyMatrix4(rot); t.y *= -1; t.add(v); cam.position.copy(v); cam.up.set(0, 1, 0).applyMatrix4(rot); cam.up.y *= -1; cam.up.negate(); cam.lookAt(t); cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
      mtx.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      plane.setFromNormalAndCoplanarPoint(n, t.set(0, y - 0.02, 0)).applyMatrix4(cam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const p = cam.projectionMatrix.elements; q.set((Math.sign(cp.x) + p[8]) / p[0], (Math.sign(cp.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); cp.multiplyScalar(2 / cp.dot(q)); p[2] = cp.x; p[6] = cp.y; p[10] = cp.z + 1; p[14] = cp.w;
      const vis = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false));
      renderer.setRenderTarget(rt); renderer.setClearColor(0x05070a, 1); renderer.clear(true, true, false); renderer.render(scene, cam); renderer.setRenderTarget(null);
      hide.forEach((o, i) => (o.visible = vis[i]));
    },
  };
}

/** 波纹模拟：跟着机甲移动的一小块高度场，踩水、滑行都会推开真正的波纹 */
export function createRipples(renderer, size = 256, span = 170) {
  const mk = () => new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  let a = mk(), b = mk(); const texel = span / size, drops = []; for (let i = 0; i < 8; i++) drops.push(new THREE.Vector4(0, 0, 0.001, 0));
  const u = { t: { value: null }, off: { value: new THREE.Vector2() }, d: { value: drops }, px: { value: 1 / size } };
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 off; uniform float px; uniform vec4 d[8];
      void main(){ vec2 p = vUv + off; vec4 c = texture2D(t, p); float s = (texture2D(t, p + vec2(px, 0.0)).r + texture2D(t, p - vec2(px, 0.0)).r + texture2D(t, p + vec2(0.0, px)).r + texture2D(t, p - vec2(0.0, px)).r) * 0.25;
        float v = c.g + (s - c.r) * 1.1; v *= 0.986; float h = (c.r + v) * 0.997;
        for (int i = 0; i < 8; i++) { float r = length(vUv - d[i].xy) / d[i].z; h += d[i].w * exp(-r * r) ; }
        float e = smoothstep(0.0, 0.08, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y))); if ((floatBitsToUint(h) & 0x7f800000u) == 0x7f800000u) h = 0.0; if ((floatBitsToUint(v) & 0x7f800000u) == 0x7f800000u) v = 0.0;
        float foam = max(c.b * 0.975, smoothstep(0.10, 0.5, abs(v) + abs(h) * 0.35)); gl_FragColor = vec4(clamp(h, -3.0, 3.0) * e, clamp(v, -3.0, 3.0) * e, foam * e, 1.0); }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(), c = new THREE.Camera(); q.frustumCulled = false; s.add(q);
  const api = { center: new THREE.Vector2(), span, list: [], get texture() { return a.texture; }, uRip: { value: null }, uRipC: { value: new THREE.Vector3(0, 0, span) }, acc: 0,
    drop(x, z, r, k) { if (api.list.length < 32) api.list.push([x, z, r, k]); },
    update(dt, x, z) {
      const nx = Math.round(x / texel) * texel, nz = Math.round(z / texel) * texel; let ox = (nx - api.center.x) / span, oz = (nz - api.center.y) / span; api.center.set(nx, nz);
      api.acc = Math.min(api.acc + dt, 0.05); let first = true;
      while (api.acc >= 1 / 60 || (first && (ox || oz))) {
        u.off.value.set(first ? ox : 0, first ? oz : 0); u.t.value = a.texture;
        for (let i = 0; i < 8; i++) { const p = api.list.shift(); if (p) drops[i].set((p[0] - nx) / span + 0.5, (p[1] - nz) / span + 0.5, Math.max(p[2], texel * 1.2) / span, p[3]); else drops[i].set(0, 0, 0.001, 0); }
        renderer.setRenderTarget(b); renderer.render(s, c); [a, b] = [b, a]; api.acc -= 1 / 60; first = false; if (api.acc < 0) api.acc = 0;
      }
      renderer.setRenderTarget(null); api.uRip.value = a.texture; api.uRipC.value.set(nx, nz, span);
    } };
  return api;
}

export function createWater(W, mirror, wave, rip) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...W, tM: { value: mirror.rt.texture }, uM: { value: mirror.mtx }, tW: { value: wave }, uRip: rip.uRip, uRipC: rip.uRipC, uDp1: { value: new THREE.Vector3(0.010, 0.040, 0.052) }, uDp2: { value: new THREE.Vector3(0.020, 0.085, 0.088) }, uFloe: { value: 0 } },
    vertexShader: "varying vec3 vP; varying vec4 vM; uniform mat4 uM; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vM = uM * w; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vP; varying vec4 vM; uniform sampler2D tM, tW, uRip; uniform vec3 uRipC, uGlowC, uDp1, uDp2; uniform float uFloe; uniform vec4 uGlowP; uniform float uTime; vec2 fh2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); } ${SKY_GLSL}${FOG_GLSL}
      void main(){
        vec3 V = uCam - vP; float d = length(V); V /= d; vec2 p = vP.xz; float fade = 1.0 / (1.0 + d * 0.012);
        vec2 n = (texture2D(tW, p * 0.021 + uTime * vec2(0.010, 0.006)).rg - 0.5) * 0.55 + (texture2D(tW, p.yx * 0.057 - uTime * vec2(0.012, 0.017)).rg - 0.5) * 0.40 + (texture2D(tW, p * 0.17 + uTime * vec2(-0.03, 0.022)).rg - 0.5) * 0.22 * fade;
        n *= 0.55; float foam = 0.0;
        vec2 ru = (p - uRipC.xy) / uRipC.z + 0.5; vec2 e = 1.0 / vec2(textureSize(uRip, 0));
        if (ru.x > 0.0 && ru.x < 1.0 && ru.y > 0.0 && ru.y < 1.0) {
          float hl = texture2D(uRip, ru - vec2(e.x, 0.0)).r, hr = texture2D(uRip, ru + vec2(e.x, 0.0)).r, hd = texture2D(uRip, ru - vec2(0.0, e.y)).r, hu = texture2D(uRip, ru + vec2(0.0, e.y)).r;
          n += clamp(vec2(hl - hr, hd - hu) * 1.3, -1.2, 1.2); foam = texture2D(uRip, ru).b;
        }
        vec3 N = normalize(vec3(n.x, 1.0, n.y));
        float fr = 0.03 + 0.97 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.2); fr = clamp(fr, 0.0, 1.0);
        vec2 mu = vM.xy / vM.w; vec2 ds = vec2(n.x, abs(n.y) + n.y * 0.4) * (0.05 + 0.32 * fade) * 0.55; mu = clamp(mu + ds, 0.002, 0.998);
        vec3 rf = texture2D(tM, mu).rgb * 0.6 + texture2D(tM, clamp(mu + ds * 0.6, 0.002, 0.998)).rgb * 0.4; if (!(rf.r + rf.g + rf.b < 1e4)) rf = vec3(0.0); rf = min(rf, vec3(14.0));
        vec3 deep = mix(uDp1, uDp2, clamp(0.5 + n.x + n.y, 0.0, 1.0));
        vec3 c = deep + rf * mix(0.10, 1.0, fr) ;
        float lum = dot(rf, vec3(0.3, 0.6, 0.1)); vec3 R = reflect(-V, N); c += uSunCol * pow(max(dot(R, uSun), 0.0), 380.0) * 3.0 * smoothstep(0.35, 1.2, lum);
        float ft = texture2D(tW, p * 0.23 + n * 0.1).b * 0.6 + texture2D(tW, p * 0.61 - uTime * 0.02).b * 0.4; foam = smoothstep(0.42, 0.80, min(foam, 1.15) * (0.12 + ft * 1.15)); // 泡沫要碎成一片一片，不能是一整块白板

        c = mix(c, mix(vec3(0.62, 0.52, 0.52), vec3(0.55), uSkyT.w) * (0.22 + 0.78 * min(uSkyV.z, 1.0)) + uSunCol * 0.03, foam * 0.62);
        if (uFloe > 0.5) { /* 浮冰：一块一块，被踩过、炸过的地方碎开露出海水 */ vec2 g = p / 34.0 + (texture2D(tW, p * 0.004).rg - 0.5) * 0.9 + uTime * vec2(0.0016, 0.0009), ip = floor(g), fp = fract(g), id = ip; float f1 = 9.0, f2 = 9.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), r = o + fh2(ip + o) * 0.9 - fp; float q = dot(r, r); if (q < f1) { f2 = f1; f1 = q; id = ip + o; } else if (q < f2) f2 = q; }
          float e = sqrt(f2) - sqrt(f1), on = step(0.34, fh2(id + 7.0).x), far = clamp(d * 0.0007, 0.0, 0.3), m = smoothstep(0.07 + far * 0.2, 0.10 + far, e) * on * (1.0 - smoothstep(0.10, 0.45, foam)), tx = texture2D(tW, p * 0.045).b * 0.6 + texture2D(tW, p * 0.19).b * 0.4; vec3 ic = mix(vec3(0.36, 0.50, 0.60), vec3(0.80, 0.86, 0.92), smoothstep(0.25, 0.7, tx + fh2(id).y * 0.3)); ic *= skyLod(vec3(0.0, 1.0, 0.0), 6.0) * 1.5 + skyLod(vec3(uSun.x, 0.2, uSun.z), 6.0) * 0.5 + uSunCol * max(uSun.y, 0.0) * 0.35; ic += rf * (0.04 + 0.35 * fr) * (1.0 - tx); ic = mix(ic * vec3(0.55, 0.8, 0.95), ic, smoothstep(0.10, 0.2, e)); c = mix(c * (1.0 - 0.4 * on * smoothstep(0.0, 0.08, e)), ic, m); }
        { vec3 q = uGlowP.xyz - vP; float dd = length(q); vec3 H = normalize(q / max(dd, 0.01) + V); c += uGlowC * (pow(max(dot(N, H), 0.0), 40.0) * 0.5 + 0.02) * exp(-dd * dd / (uGlowP.w * uGlowP.w * 2.0)); }
        gl_FragColor = vec4(applyFog(c, vP), 1.0); }`,
  });
  const w = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), m); w.position.y = WATER_Y; w.frustumCulled = false; w.renderOrder = 2; return w;
}

/** 机库地面倒影：叠在地板上方，粗糙处糊、油亮处清楚 */
export function createFloorGloss(W, mirror, tFloor) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tM: { value: mirror.rt.texture }, uM: { value: mirror.mtx }, tF: { value: tFloor }, uCam: W.uCam },
    vertexShader: "varying vec3 vP; varying vec4 vM; uniform mat4 uM; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vM = uM * w; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vP; varying vec4 vM; uniform sampler2D tM, tF; uniform vec3 uCam;
      void main(){ vec3 V = normalize(uCam - vP); float fr = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0); float w = texture2D(tF, vP.xz * 0.043).g; float wet = smoothstep(0.62, 0.78, w); vec2 u = vM.xy / vM.w; float r = mix(0.016, 0.003, wet); vec3 c = vec3(0.0);
        for (int i = 0; i < 8; i++) { float a = float(i) * 2.399; float q = sqrt((float(i) + 0.5) / 8.0); vec2 o = vec2(cos(a), sin(a) * 2.2) * q * r; vec3 s = texture2D(tM, clamp(u + o, 0.002, 0.998)).rgb; c += min(s, vec3(9.0)); }
        c /= 8.0; if (!(c.r + c.g + c.b < 1e4)) c = vec3(0.0); float k = mix(0.10, 0.34, wet) + fr * mix(0.32, 0.55, wet); gl_FragColor = vec4(c * k, k * 0.55); }` });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(60, 86).rotateX(-Math.PI / 2), m); f.position.set(0, 0.012, 3); f.renderOrder = 1; return f;
}
