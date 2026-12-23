/* 镜花坊 · 影棚环境光：用几块发光板拍出柔光箱、彩色反射，生成一张环境贴图 */
import * as THREE from "three";
/** panels: [[颜色, 强度, x, y, z, 宽, 高], ...]，每块都朝向原点 */
export function studioEnv(renderer, { sky = "#f6e6ea", ground = "#d9b9c0", panels = [], blur = 0.02 } = {}) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(20, 32, 16);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(sky) }, b: { value: new THREE.Color(ground) } }, vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform vec3 a, b; varying vec3 p; void main(){ float k = smoothstep(-0.5, 0.6, normalize(p).y); gl_FragColor = vec4(mix(b, a, k), 1.0); }" });
  s.add(new THREE.Mesh(g, m));
  for (const [c, k, x, y, z, w, h] of panels) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); q.position.set(x, y, z); q.lookAt(0, 0, 0); s.add(q); }
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, blur).texture; pm.dispose();
  s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return t;
}
/** 画布贴图 */
export function canvasTex(w, h, draw, { srgb = true, repeat = 0, aniso = 8 } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); } t.anisotropy = aniso; return t;
}
/** 固定种子的随机数 */
export const rng = (s) => { let a = (typeof s === "string" ? [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) : s) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** 帧率不够时自动降低清晰度 */
export function autoPR(renderer, max = 2) { let pr = Math.min(devicePixelRatio || 1, max), t = 0, n = 0, settle = 2; const set = (v) => { pr = v; renderer.setPixelRatio(pr); }; set(pr); return (dt) => { if (dt > 0.5) return; if ((settle -= dt) > 0) return; t += dt; if (++n < 50) return; const avg = t / n; t = n = 0; if (avg > 0.03 && pr > 0.8) { set(Math.max(0.8, pr * 0.82)); settle = 1; return true; } }; }
