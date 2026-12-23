/*
 * 万象乐园 · 环境光照（IBL）
 * 直接用头顶那张天空照片烘成 PMREM：反射里看到的云，就是头顶的云。
 * 照片还没下载完时，只用渐变顶着。
 */
import * as THREE from "three";
import { lerp } from "./util.js";

const vert = /* glsl */ `
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const frag = /* glsl */ `
uniform sampler2D uHdr;
uniform float uHdrGain, uGradGain, uRot, uClamp, uHas;
uniform vec3 uTint, uTop, uHor, uBot;
varying vec3 vDir;
const float PI = 3.141592653589793;
void main() {
  vec3 d = normalize(vDir);
  float el = asin(clamp(d.y, -1.0, 1.0));
  vec2 uv = vec2(fract(atan(d.z, d.x) / (2.0 * PI) + 0.5 + uRot), clamp(1.0 - (PI * 0.5 - el) / PI * 1.77777777, 0.004, 0.999));
  vec3 t = texture2D(uHdr, uv).rgb; vec3 hdr = min(t * t * 4.0, vec3(uClamp)) * uHas; hdr = mix(uBot, hdr * uHdrGain, smoothstep(-0.06, 0.04, d.y));
  float h = d.y;
  vec3 grad = h > 0.0 ? mix(uHor, uTop, sqrt(clamp(h, 0.0, 1.0))) : mix(uHor, uBot, clamp(-h * 4.0, 0.0, 1.0));
  gl_FragColor = vec4(uHas > 0.5 ? hdr * uTint : grad, 1.0);
}`;

export function createEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const u = {
    uHdr: { value: null }, uHas: { value: 0 }, uHdrGain: { value: 1 }, uGradGain: { value: 1 }, uRot: { value: 0 }, uClamp: { value: 3 },
    uTint: { value: new THREE.Color(1, 1, 1) }, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
  };
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  u.uHdr.value = blank;
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false }));
  scene.add(mesh);
  let rt = null, lastKey = "";
  let target = null, pal = null;

  function bake() {
    const old = rt;
    rt = pmrem.fromScene(scene, 0, 0.1, 100);
    if (target) target.environment = rt.texture;
    if (old) old.dispose();
  }

  /** p: palette(h)；sceneSunAz: 场景太阳的方位（弧度，atan2(x, -z)） */
  function update(p, force = false) {
    pal = p;
    const key = `${Math.round(p.hour * 10)}|${u.uHas.value}`; // 每 6 分钟最多重烘一次
    if (!force && key === lastKey) return;
    lastKey = key;
    u.uTop.value.copy(p.top); u.uHor.value.copy(p.hor); u.uBot.value.copy(p.hg).multiplyScalar(u.uHas.value ? lerp(0.42, 0.12, p.night) : 0.6);
    bake();
  }
  /** 换上天空照片：ph = sky.ph（贴图、转角、亮度） */
  function setSky(ph) { u.uHdr.value = ph.uMap.value; u.uHas.value = 1; u.uRot.value = ph.uRot.value; u.uHdrGain.value = ph.uGain.value * 1.0; if (pal) update(pal, true); }

  return {
    update, setSky,
    attach(sceneTarget) { target = sceneTarget; if (rt) target.environment = rt.texture; },
    get texture() { return rt && rt.texture; },
    get hasHDR() { return !!u.uHas.value; },
  };
}
