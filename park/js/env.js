/*
 * 万象乐园 · 环境光照（IBL）
 * 一张 CC0 晴天 HDRI（Poly Haven「Kloofendal 43d Clear」）+ 按时间的天色渐变，一起烘成 PMREM：
 * - HDRI 先转到和场景太阳同一个方位，再把太阳本身削平（太阳由平行光负责，避免反射里出现亮斑噪点）
 * - 白天以 HDRI 为主；黄昏染上暖色；夜里 HDRI 几乎熄灭，只剩深蓝的天光
 * HDRI 还没下载完时，只用渐变（和以前一样），下载完自动换上。
 */
import * as THREE from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { clamp, lerp } from "./util.js";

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
  float c = cos(uRot), s = sin(uRot);
  vec3 r = vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z);
  vec2 uv = vec2(atan(r.z, r.x) / (2.0 * PI) + 0.5, asin(clamp(r.y, -1.0, 1.0)) / PI + 0.5);
  vec3 hdr = min(max(texture2D(uHdr, uv).rgb, vec3(0.0)), vec3(uClamp)) * uHas;
  float h = d.y;
  vec3 grad = h > 0.0 ? mix(uHor, uTop, sqrt(clamp(h, 0.0, 1.0))) : mix(uHor, uBot, clamp(-h * 4.0, 0.0, 1.0));
  gl_FragColor = vec4(hdr * uTint * uHdrGain + grad * uGradGain, 1.0);
}`;

export function createEnvironment(renderer, { hdrUrl } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const u = {
    uHdr: { value: null }, uHas: { value: 0 }, uHdrGain: { value: 1 }, uGradGain: { value: 1 }, uRot: { value: 0 }, uClamp: { value: 6 },
    uTint: { value: new THREE.Color(1, 1, 1) }, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
  };
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  u.uHdr.value = blank;
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false }));
  scene.add(mesh);
  let rt = null, hdrSunAz = 0, lastKey = "";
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
    const n = p.night;
    const day = clamp(1 - n * 1.15, 0, 1);
    // 黄昏：用太阳颜色把天光染暖
    const warm = clamp(1 - Math.abs(p.sunDir.y) * 3.2, 0, 1) * day;
    u.uTint.value.setRGB(1, 1, 1).lerp(p.sun.clone().multiplyScalar(1.15), warm * 0.75);
    u.uHdrGain.value = u.uHas.value ? lerp(0.025, 0.85, day * day) : 0;
    u.uGradGain.value = u.uHas.value ? lerp(0.85, 0.18, day) : 1;
    u.uTop.value.copy(p.top); u.uHor.value.copy(p.hor); u.uBot.value.copy(p.hg).multiplyScalar(0.6);
    // 让 HDRI 的太阳和场景的太阳在同一个方位
    const sceneAz = Math.atan2(p.sunDir.x, p.sunDir.z);
    u.uRot.value = sceneAz - hdrSunAz; // 着色器里 θ(r) = θ(d) − uRot
    bake();
  }

  function loadHDR() {
    if (!hdrUrl) return Promise.resolve();
    return new Promise((res) => {
      new RGBELoader().setDataType(THREE.HalfFloatType).load(hdrUrl, (tex) => {
        try {
          // 找到 HDRI 里最亮的像素 = 太阳方位
          const { data, width, height } = tex.image;
          let best = -1, bi = 0;
          for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) {
            const i = (y * width + x) * 4;
            const l = THREE.DataUtils.fromHalfFloat(data[i]) + THREE.DataUtils.fromHalfFloat(data[i + 1]);
            if (l > best) { best = l; bi = y * width + x; }
          }
          const px = bi % width, py = Math.floor(bi / width);
          // RGBELoader 的图是上下翻转的（flipY），v=py/height 对应 asin(y) 的那一行；方位只看 u
          const uu = (px + 0.5) / width;
          const phi = (uu - 0.5) * 2 * Math.PI; // atan(r.z, r.x)
          // 着色器里 r = rotY(d)，r 的方位 phi；我们要把它转到场景太阳的方位
          // d 的方位角（atan2(x, z)）与 phi 的关系：atan2(x,z) = PI/2 - phi
          hdrSunAz = Math.PI / 2 - phi;
          void py;
        } catch { hdrSunAz = 0; }
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        u.uHdr.value = tex;
        u.uHas.value = 1;
        if (pal) update(pal, true);
        res();
      }, undefined, () => res());
    });
  }

  return {
    update, loadHDR,
    attach(sceneTarget) { target = sceneTarget; if (rt) target.environment = rt.texture; },
    get texture() { return rt && rt.texture; },
    get hasHDR() { return !!u.uHas.value; },
  };
}
