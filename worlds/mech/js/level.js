/*
 * 场景：城市 / 机库（Blender 建模 + 烘焙光照）、天空、水面、地面倒影
 * 顶点里带颜色，贴图只负责细节；间接光来自烘焙贴图，太阳光 = 烘焙好的可见度 × 动态机甲阴影。
 */
import * as THREE from "three";

export const SUN = new THREE.Vector3(0.608, 0.156, 0.778).normalize();
export const WATER_Y = 0.85;
const BASE = "assets/level/";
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
uniform vec4 uFog; uniform vec3 uCam; uniform vec3 uSun; // uFog: 密度, 高度衰减, 强度, 太阳光晕
vec3 applyFog(vec3 c, vec3 wp){
  if (uFog.z < 0.001) return c;
  vec3 v = wp - uCam; float d = length(v); vec3 dir = v / max(d, 0.001);
  float f = 1.0 - exp(-pow(d * uFog.x, 1.35)); f *= mix(1.0, exp(-max(wp.y, 0.0) * uFog.y), 0.6);
  vec3 fc = skyLod(normalize(vec3(dir.x, 0.055, dir.z)), 5.0);
  float s = max(dot(dir, uSun), 0.0); fc += mix(vec3(1.0, 0.52, 0.20), uSkyT.rgb * 0.5, uSkyT.w) * pow(s, 12.0) * 0.30 * uFog.w;
  return mix(c, fc, clamp(f, 0.0, 1.0) * uFog.z);
}`;

export function createWorldUniforms() {
  return {
    tSky: { value: null }, uSkyV: { value: new THREE.Vector4(-0.06, 1, 1, 0) }, uSkyT: { value: new THREE.Vector4(1, 1, 1, 0) }, uFog: { value: new THREE.Vector4(0.00135, 0.006, 1, 1) }, uAmb: { value: 1 }, uCam: { value: new THREE.Vector3() }, uSun: { value: SUN.clone() },
    uSunCol: { value: new THREE.Color(7.2, 3.35, 1.25) }, uTime: { value: 0 }, uGlow: { value: 0 }, uGlowP: { value: new THREE.Vector4(0, 0, 0, 30) }, uGlowC: { value: new THREE.Color(1, 0.5, 0.2) },
  };
}

const LEVEL_VS = `
#include <common>
#include <shadowmap_pars_vertex>
attribute vec2 lmuv; attribute vec4 tint; varying vec2 vUv0; varying vec2 vUv1; varying vec4 vTint; varying vec3 vN; varying vec3 vP;
#include <fog_pars_vertex>
void main(){
  vec3 objectNormal = normal; vec3 transformedNormal = normalMatrix * normal; vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vUv0 = uv; vUv1 = lmuv; vTint = tint; vN = normalize(mat3(modelMatrix) * normal); vP = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  #include <shadowmap_vertex>
}`;
const LEVEL_FS = `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec2 vUv0; varying vec2 vUv1; varying vec4 vTint; varying vec3 vN; varying vec3 vP;
uniform sampler2D tMap, tNor, tLM, tSunV; uniform vec3 uSunCol, uGlowC; uniform vec4 uGlowP; uniform float uBase, uLMk, uSunK, uTime, uEmit, uRef, uWet, uNk, uAmb; uniform vec3 uEmitC;
${SKY_GLSL}${FOG_GLSL}
void main(){
  vec4 tx = vec4(1.0);
  #ifdef MAP
    tx = texture2D(tMap, vUv0);
    #if MAP == 2
      if (tx.a < 0.45) discard;
    #endif
  #endif
  vec3 alb = tx.rgb * vTint.rgb * uBase;
  #ifdef EMIT
    gl_FragColor = vec4(applyFog(mix(alb, tx.rgb, float(EMIT - 1)) * uEmitC * uEmit, vP), tx.a);
    return;
  #endif
  vec3 N = normalize(vN), V = normalize(uCam - vP); float glass = 0.0, spec = 0.0;
  #ifdef FACADE
    vec3 nt = texture2D(tNor, vUv0).rgb; glass = nt.b; vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-4)); float rs = 1.0;
    if (abs(N.y) < 0.7) N = normalize(N + (T * (nt.r - 0.5) + vec3(0.0, 1.0, 0.0) * (nt.g - 0.5)) * 1.6);
    alb = abs(vN.y) > 0.7 ? vec3(0.16, 0.155, 0.15) * vTint.rgb : alb;
    glass *= step(abs(vN.y), 0.7);
  #endif
  #ifdef NOR
    vec3 nn = texture2D(tNor, vUv0).rgb - 0.5; vec3 T2 = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-4, 0.0, 1e-4)); vec3 B2 = cross(N, T2); N = normalize(N + (T2 * nn.r + B2 * nn.g) * uNk);
  #endif
  float up = clamp(N.y, 0.0, 1.0);
  #ifdef WETLINE
    float wl = smoothstep(4.6, 0.6, vP.y + sin(vP.x * 1.7 + vP.z) * 0.35); alb *= mix(vec3(1.0), vec3(0.34, 0.38, 0.30), wl); // 水线以上的潮湿和青苔
  #endif
  vec3 ind; float sv;
  #if LM == 1
    vec3 e = texture2D(tLM, vUv1).rgb; ind = e * e * uLMk; sv = 0.0;
    vec3 s2 = texture2D(tSunV, vUv1).rgb; ind += s2 * s2 * uLMk * uSunK;
  #elif LM == 2
    vec3 e = texture2D(tLM, vUv1).rgb; ind = e * e * uLMk * uAmb; ind = mix(ind, dot(ind, vec3(0.3, 0.6, 0.1)) * uSkyT.rgb, uSkyT.w * 0.85); sv = texture2D(tSunV, vUv1).r;
  #else
    ind = mix(vec3(0.30, 0.20, 0.26), vec3(0.34, 0.40, 0.62), N.y * 0.5 + 0.5) * 0.9 * uAmb; ind = mix(ind, dot(ind, vec3(0.3, 0.6, 0.1)) * uSkyT.rgb, uSkyT.w * 0.85); sv = vTint.a;
  #endif
  float dyn = getShadowMask();
  #ifdef LEAF
    float nl = 0.55 + 0.45 * dot(N, uSun); float tr = pow(max(dot(-V, uSun), 0.0), 4.0) * 0.9;
    ind = mix(vec3(0.16, 0.13, 0.16), vec3(0.30, 0.34, 0.46), up) * uAmb; vec3 c = alb * (ind + uSunCol * 0.42 * vTint.a * dyn * (nl + tr));
  #else
    float nl = max(dot(N, uSun), 0.0);
    #if LM == 1
      vec3 c = alb * ind * mix(1.0, dyn, uSunK * 0.75) * mix(1.0, dyn, 0.45);
    #else
      vec3 c = alb * (ind * mix(1.0, dyn, 0.35 * up) + uSunCol * 0.318 * nl * sv * dyn);
    #endif
    vec3 R = reflect(-V, N); float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
    #ifdef FACADE
      vec3 wob = vec3(sin(floor(vUv0.x * 8.0) * 12.9 + floor(vUv0.y * 4.0) * 7.1), 0.0, cos(floor(vUv0.y * 4.0) * 5.3)) * 0.035;
      vec3 rf = R.y > -0.25 ? skyLod(normalize(vec3(R.x, max(R.y, 0.015), R.z) + wob), 2.0) : vec3(0.05, 0.05, 0.07);
      c = mix(c, c * 0.35 + rf * (0.16 + 0.84 * fr) * (0.55 + 0.45 * sv), glass);
      c += uSunCol * glass * sv * dyn * pow(max(dot(R, uSun), 0.0), 220.0) * mix(5.0, 0.7, uSkyT.w);
    #elif LM == 2
      c += uSunCol * uRef * sv * dyn * pow(max(dot(R, uSun), 0.0), 26.0) * 0.6 + uRef * fr * skyLod(normalize(vec3(R.x, abs(R.y) + 0.02, R.z)), 4.0) * 0.5;
    #endif
  #endif
  { vec3 q = uGlowP.xyz - vP; float d2 = dot(q, q); c += alb * uGlowC * max(dot(N, normalize(q)), 0.0) * exp(-d2 / (uGlowP.w * uGlowP.w)); } // 爆炸 / 枪口闪光
  gl_FragColor = vec4(applyFog(c, vP), tx.a);
}`;

const cache = new Map();
async function getBin(name) { const [m, b] = await Promise.all([fetch(BASE + name + ".json").then((r) => r.json()), fetch(BASE + name + ".bin").then((r) => r.arrayBuffer())]); return [m, b]; }
export function levelGeometry(m, buf) {
  const nv = m.nv, g = new THREE.BufferGeometry(), P = new Int16Array(buf, m.off.pos, nv * 3), pos = new Float32Array(nv * 3), k = m.scale / 32767;
  for (let i = 0; i < pos.length; i++) pos[i] = P[i] * k;
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(buf, m.off.nor, nv * 3), 3, true));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(buf, m.off.uv, nv * 2), 2)); g.setAttribute("lmuv", new THREE.BufferAttribute(new Uint16Array(buf, m.off.uv2, nv * 2), 2, true));
  const C = new Uint8Array(buf, m.off.col, nv * 4), col = new Float32Array(nv * 4); for (let i = 0; i < col.length; i++) col[i] = (C[i] / 255) * 1.25;
  g.setAttribute("tint", new THREE.BufferAttribute(col, 4));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, m.off.idx, m.ni), 1)); return g;
}

export function levelMaterial(W, o = {}) {
  const defines = { LM: o.lm ?? 2 }; if (o.map) defines.MAP = o.alphaTest ? 2 : 1; if (o.facade) defines.FACADE = 1; if (o.nor && !o.facade) defines.NOR = 1; if (o.leaf) defines.LEAF = 1; if (o.emit) defines.EMIT = o.emit; if (o.wetline) defines.WETLINE = 1;
  const lights = THREE.UniformsUtils.clone(THREE.UniformsLib.lights);
  const m = new THREE.ShaderMaterial({
    vertexShader: LEVEL_VS, fragmentShader: LEVEL_FS, defines, lights: true, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: !o.transparent,
    uniforms: { ...lights, ...W, tMap: { value: o.map || null }, tNor: { value: o.nor || null }, tLM: { value: o.tLM || null }, tSunV: { value: o.tSun || null }, uBase: { value: o.base ?? 1 }, uLMk: { value: o.lmk ?? 2 }, uSunK: o.sunK || { value: 0 }, uEmit: o.emitK || { value: 1 }, uEmitC: { value: new THREE.Color(...(o.emitC || [1, 1, 1])) }, uRef: { value: o.ref ?? 0.2 }, uWet: { value: 0 }, uNk: { value: o.nk ?? 1.2 } },
  });
  if (o.transparent) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
  return m;
}

/** 天空球 + 太阳 */
export function createSky(W) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...W, uDisc: { value: 1 } },
    vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform float uDisc, uTime; ${SKY_GLSL}
      void main(){ vec3 d = normalize(vD); vec3 c; vec2 u = skyUV(d); c = dec(texture2D(tSky, u, abs(u.x - 0.5) > 0.495 ? -8.0 : 0.0).rgb) * uSkyV.z;
        float s = dot(d, uSun), a = acos(clamp(s, -1.0, 1.0)); float occ = smoothstep(0.75, 0.35, 0.0);
        c += vec3(1.0, 0.62, 0.30) * (smoothstep(0.030, 0.022, a) * 26.0 + exp(-a * 26.0) * 2.4 + exp(-a * 7.0) * 0.45) * uDisc;
        c = mix(c, skyLod(vec3(d.x, 0.01, d.z), 4.0) * vec3(0.55, 0.6, 0.7), smoothstep(0.0, -0.06, d.y));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const s = new THREE.Mesh(new THREE.BoxGeometry(100, 100, 100), m); s.frustumCulled = false; s.renderOrder = -10; return s;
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
        float e = smoothstep(0.0, 0.08, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y))); if (!(abs(h) < 50.0)) h = 0.0; if (!(abs(v) < 50.0)) v = 0.0;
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
    uniforms: { ...W, tM: { value: mirror.rt.texture }, uM: { value: mirror.mtx }, tW: { value: wave }, uRip: rip.uRip, uRipC: rip.uRipC, uFl: { value: 0 } },
    vertexShader: "varying vec3 vP; varying vec4 vM; uniform mat4 uM; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vM = uM * w; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vP; varying vec4 vM; uniform sampler2D tM, tW, uRip; uniform vec3 uRipC, uSunCol, uGlowC; uniform vec4 uGlowP; uniform float uTime; ${SKY_GLSL}${FOG_GLSL}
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
        vec3 deep = mix(vec3(0.010, 0.040, 0.052), vec3(0.020, 0.085, 0.088), clamp(0.5 + n.x + n.y, 0.0, 1.0));
        vec3 c = deep + rf * mix(0.10, 1.0, fr) ;
        float lum = dot(rf, vec3(0.3, 0.6, 0.1)); vec3 R = reflect(-V, N); c += uSunCol * pow(max(dot(R, uSun), 0.0), 380.0) * 3.0 * smoothstep(0.35, 1.2, lum);
        float ft = texture2D(tW, p * 0.23 + n * 0.1).b * 0.6 + texture2D(tW, p * 0.61 - uTime * 0.02).b * 0.4; foam = smoothstep(0.42, 0.80, min(foam, 1.15) * (0.12 + ft * 1.15)); // 泡沫要碎成一片一片，不能是一整块白板

        c = mix(c, mix(vec3(0.62, 0.52, 0.52), vec3(0.55), uSkyT.w) * (0.22 + 0.78 * min(uSkyV.z, 1.0)) + uSunCol * 0.03, foam * 0.62);
        { vec3 q = uGlowP.xyz - vP; float dd = length(q); vec3 H = normalize(q / max(dd, 0.01) + V); c += uGlowC * (pow(max(dot(N, H), 0.0), 40.0) * 0.5 + 0.02) * exp(-dd * dd / (uGlowP.w * uGlowP.w * 2.0)); }
        gl_FragColor = vec4(applyFog(c, vP), 1.0); }`,
  });
  const w = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), m); w.position.y = WATER_Y; w.frustumCulled = false; w.renderOrder = 2; return w;
}

const FAC = { F1: "F1", F2: "F2", F3: "F3", F4: "F4" };
/** 废墟城市 */
export async function loadCity(W, tier, T) {
  const A = { repeat: true, aniso: tier.aniso, srgb: true }, N = { repeat: true, aniso: tier.aniso };
  const [near, far, meta, lm, sun, conc, asph, corr, cont, concN, corrN, contN, sign, leaf, ...f] = await Promise.all([
    fetch(BASE + "city_near.bin").then((r) => r.arrayBuffer()).then((b) => (T && T(), b)), fetch(BASE + "city_far.bin").then((r) => r.arrayBuffer()), fetch(BASE + "city.json").then((r) => r.json()),
    tex(BASE + `city_lm${tier.lm}.webp`, {}, T), tex(BASE + `city_sun${tier.lm}.webp`, {}, T),
    tex(BASE + "conc.webp", A, T), tex(BASE + "asph.webp", A, T), tex(BASE + "corr.webp", A, T), tex(BASE + "cont.webp", A, T), tex("assets/tex/concrete_wall_008_nor.jpg", N, T), tex("assets/tex/corrugated_iron_nor.jpg", N, T), tex("assets/tex/container_side_nor.jpg", N, T),
    tex(BASE + "signs.webp", { srgb: true, aniso: tier.aniso }, T), tex(BASE + "leaf.webp", { srgb: true }, T),
    ...["F1", "F2", "F3", "F4"].flatMap((k) => [tex(BASE + k + "_c.webp", A, T), tex(BASE + k + "_n.webp", N, T)]),
  ]);
  const fx = {}; ["F1", "F2", "F3", "F4"].forEach((k, i) => (fx[k] = [f[i * 2], f[i * 2 + 1]]));
  const c = { tLM: lm, tSun: sun, lmk: 2, wetline: true };
  const mk = (s, farM) => {
    const o = farM ? { lm: 0 } : c;
    if (FAC[s]) return levelMaterial(W, { ...o, map: fx[s][0], nor: fx[s][1], facade: true });
    if (s === "CONC") return levelMaterial(W, { ...o, map: conc, nor: concN, base: 0.86, ref: 0.05 });
    if (s === "ASPH") return levelMaterial(W, { ...o, map: asph, base: 0.34, ref: 0.15 });
    if (s === "CORR") return levelMaterial(W, { ...o, map: corr, nor: corrN, base: 1.1, ref: 0.15 });
    if (s === "CONT") return levelMaterial(W, { ...o, map: cont, nor: contN, base: 2.0, ref: 0.2 });
    if (s === "SIGN") return levelMaterial(W, { ...o, map: sign, ref: 0.1 });
    if (s === "LEAF") return levelMaterial(W, { ...o, map: leaf, alphaTest: true, leaf: true, side: THREE.DoubleSide, base: 1.0 });
    return levelMaterial(W, { ...o, ref: 0.28, base: 1.0 });
  };
  const g = new THREE.Group();
  for (const [m, buf, fr] of [[meta.near, near, false], [meta.far, far, true]]) {
    const geo = levelGeometry(m, buf); const mats = m.groups.map(([s]) => mk(s, fr)); m.groups.forEach(([, a, n], i) => geo.addGroup(a, n, i));
    const me = new THREE.Mesh(geo, mats); me.frustumCulled = false; me.receiveShadow = !fr; g.add(me);
  }
  g.userData.cols = meta.cols; return g;
}

/** 机库 */
export async function loadHangar(W, tier, T) {
  const A = { repeat: true, aniso: tier.aniso, srgb: true };
  const [[meta, buf], lm, sun, floor, panel, corr, sign, floorN, panelN] = await Promise.all([getBin("hangar"), tex(BASE + `hangar_lm${tier.lm}.webp`, {}, T), tex(BASE + `hangar_sun${tier.lm}.webp`, {}, T), tex(BASE + "floor.webp", A, T), tex(BASE + "panel.webp", A, T), tex(BASE + "corr.webp", A, T), tex(BASE + "hsigns.webp", { srgb: true, aniso: tier.aniso }, T), tex("assets/tex/damaged_concrete_floor_nor.jpg", { repeat: true, aniso: tier.aniso }, T), tex("assets/tex/metal_plate_02_nor.jpg", { repeat: true, aniso: tier.aniso }, T)]);
  const uDoor = { value: 0 }, uLamp = { value: 1 }, c = { lm: 1, tLM: lm, tSun: sun, lmk: 2.9, sunK: uDoor }, geo = levelGeometry(meta, buf), H = { cols: [], uDoor, uLamp, parts: {}, floor: null };
  const mats = {
    FLOOR: levelMaterial(W, { ...c, map: floor, nor: floorN, base: 0.60, nk: 0.7 }), PANEL: levelMaterial(W, { ...c, map: panel, nor: panelN, base: 1.24, nk: 0.6 }), CORR: levelMaterial(W, { ...c, map: corr, base: 1.4 }), MET: levelMaterial(W, c), DARK: levelMaterial(W, c),
    DEC: levelMaterial(W, { ...c, map: sign, transparent: true }), SCR: levelMaterial(W, { ...c, map: sign, emit: 2, emitC: [1.5, 1.9, 2.1], emitK: uLamp }), LIT: levelMaterial(W, { ...c, emit: 1, emitC: [2.7, 3.3, 3.8], emitK: uLamp }), LITO: levelMaterial(W, { ...c, emit: 1, emitC: [7, 2.4, 0.5], emitK: uLamp }),
  };
  const group = new THREE.Group(), by = {};
  for (const [k, a, n] of meta.groups) { const [slot, part = "hall"] = k.split("@"); (by[part] ||= []).push([slot, a, n]); }
  for (const p in by) {
    const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); const ms = by[p].map(([s, a, n], i) => (g.addGroup(a, n, i), mats[s]));
    const me = new THREE.Mesh(g, ms); me.frustumCulled = false; me.receiveShadow = true; me.name = p; H.parts[p] = me; group.add(me);
  }
  return Object.assign(H, { group, mats });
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
