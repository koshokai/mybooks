/* 读取离线烘焙的灯光：atlas 是墙、地、画面的光照图，vert 是陈设每个顶点的亮度。颜色按 (v / M)^(1/2.2) 压进 8 位 */
import * as THREE from "three";
const base = (f) => new URL(`../../bake/${f}`, import.meta.url).href, memo = new Map();
const pixels = async (f) => { const im = new Image(); im.src = base(f); await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d", { willReadFrequently: true, colorSpace: "srgb" }); x.drawImage(im, 0, 0); return { w: c.width, d: x.getImageData(0, 0, c.width, c.height).data }; };
export async function loadBake(id) {
  if (memo.has(id)) return memo.get(id); let B = null;
  try { const r = await fetch(base(id + ".json")); if (!r.ok) throw 0; const J = await r.json(), [A, V] = await Promise.all([pixels(id + "_m.webp"), pixels(id + "_v.webp")]); B = { ...J, A, V }; const L = (B.lut = new Float32Array(256)); for (let i = 0; i < 256; i++) L[i] = Math.pow(i / 255, 2.2) * J.M; } catch {}
  if (memo.size > 2) memo.delete(memo.keys().next().value); if (B) memo.set(id, B); return B;
}
/** 取出一块光照图；add(texel 序号, 列, 行, 输出) 可以再叠加别的光 */
export function patch(B, name, add) {
  const p = B.patches[name]; if (!p) return null; const [x0, y0, w, h] = p, a = new Uint16Array(w * h * 4), F = THREE.DataUtils.toHalfFloat, one = F(1), { A, lut } = B, o = [0, 0, 0];
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++) { const q = ((y0 + j) * A.w + x0 + k) * 4; o[0] = lut[A.d[q]]; o[1] = lut[A.d[q + 1]]; o[2] = lut[A.d[q + 2]]; if (add) add(k, j, w, h, o); a[i++] = F(o[0]); a[i++] = F(o[1]); a[i++] = F(o[2]); a[i++] = one; }
  const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.channel = 1; t.needsUpdate = true; return t;
}
/** 顶点亮度：第 i 组几何体；数量对不上时返回 false，改用实时算法 */
export function verts(B, i, geo) { const q = B.verts[i], n = geo.attributes.position.count; if (!q || q[1] !== n) return false; const a = new Float32Array(n * 3), { V, lut } = B; for (let k = 0; k < n; k++) { const s = (q[0] + k) * 4; a[k * 3] = lut[V.d[s]]; a[k * 3 + 1] = lut[V.d[s + 1]]; a[k * 3 + 2] = lut[V.d[s + 2]]; } geo.setAttribute("aL", new THREE.BufferAttribute(a, 3)); return true; }
