/* 镜花坊 · 实景：真实房间的光与背景、扫描材质（Poly Haven，CC0，署名见 real/CREDITS.md） */
import * as THREE from "three";
{ const L = THREE.ShaderLib.physical; L.fragmentShader = L.fragmentShader.replace("float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );", "float dotNVcc = clamp( dot( geometryClearcoatNormal, geometryViewDir ), .22, 1. );"); } // 清漆轮廓处不再出现黑点
const URL0 = new URL("./real/", import.meta.url).href;
/** 读 .hdr（RGBE，行程编码），返回线性浮点环境贴图 */
async function hdr(url) {
  const b = new Uint8Array(await (await fetch(url)).arrayBuffer()); let p = 0; const line = () => { let s = ""; while (b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s; };
  let l; while (!/^-Y/.test((l = line()))); const [, h, w] = l.match(/-Y (\d+) \+X (\d+)/).map(Number), out = new Uint16Array(w * h * 4), row = new Uint8Array(w * 4), H = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < h; y++) {
    p += 4; for (let c = 0; c < 4; c++) for (let i = 0; i < w; ) { let n = b[p++]; if (n > 128) { n -= 128; const v = b[p++]; while (n--) row[c * w + i++] = v; } else while (n--) row[c * w + i++] = b[p++]; }
    const o = (h - 1 - y) * w * 4; for (let x = 0; x < w; x++) { const e = Math.pow(2, row[3 * w + x] - 136); for (let c = 0; c < 3; c++) out[o + x * 4 + c] = H(row[c * w + x] * e); out[o + x * 4 + 3] = 15360; }
  }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true; return t;
}
const TL = new THREE.TextureLoader(), img = (u) => TL.loadAsync(u);
/** 一间真实的房间：env 是真实光照；back 是铺满画面的实景远景。
 *  at：照片里 v 这一行对准世界坐标 at 那一点，镜头移动时自然有视差；u 为照片横向中心；zoom>1 拉近 */
export async function roomOf(R, name, { at = [0, 0, -12], u = 0.5, v = 0.1, zoom = 1, dim = 1 } = {}) {
  const [h, t] = await Promise.all([hdr(URL0 + name + ".hdr"), img(URL0 + name + ".webp")]);
  const pm = new THREE.PMREMGenerator(R), env = pm.fromEquirectangular(h).texture; pm.dispose(); h.dispose();
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; const U = { t: { value: t }, o: { value: new THREE.Vector4() }, d: { value: dim } }, P = new THREE.Vector3(...at), q = new THREE.Vector3(), ia = t.image.width / t.image.height;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "uniform vec4 o; varying vec2 k; void main(){ k = o.xy + position.xy * o.zw; gl_Position = vec4(position.xy, 1., 1.); }", fragmentShader: "uniform sampler2D t; uniform float d; varying vec2 k; void main(){ gl_FragColor = vec4(texture2D(t, k).rgb * d, 1.);\n#include <colorspace_fragment>\n}" }));
  back.frustumCulled = false; back.renderOrder = -100;
  back.onBeforeRender = (_r, _s, cam) => { q.copy(P).project(cam); const e = cam.projectionMatrix.elements, as = e[5] / e[0], y = Math.min(0.9, Math.max(-0.95, q.y)), sy = Math.min((1 - v) / (1 - y), 0.5 * ia / as) / zoom, sx = sy * as / ia; let cx = u - q.x * sx * 0.35; cx = Math.min(1 - sx, Math.max(sx, cx)); U.o.value.set(cx, v - y * sy, sx, sy); back.material.uniformsNeedUpdate = true; };
  return { env, back, U };
}
/** 扫描材质贴图：map / normalMap / roughnessMap，rep 为重复次数 */
export function scan(name, rep = [1, 1], aniso = 8) {
  const t = (s, srgb) => { const x = TL.load(URL0 + `${name}_${s}.webp`); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(...rep); x.anisotropy = aniso; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  return name === "carrara" ? { map: t("diff", 1) } : { map: t("diff", 1), normalMap: t("nor"), roughnessMap: t("arm") };
}
/** 把远处边缘虚化进背景，像浅景深里的桌沿。axis 用世界坐标 z，从 a 到 b 渐隐 */
export function fadeFar(mat, a, b) {
  mat.transparent = true; const old = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => { old && old.call(mat, s, r); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vFz;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFz = (modelMatrix * vec4(position, 1.)).z;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vFz;").replace("#include <dithering_fragment>", `#include <dithering_fragment>\ngl_FragColor.a *= smoothstep(${b.toFixed(2)}, ${a.toFixed(2)}, vFz);`); };
  return mat;
}
/** 物体与桌面相接处的柔和暗影 */
let blobT; export function contact(x, y, z, rx, rz = rx, a = 0.5, color = "#1a0f0c") { if (!blobT) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [0.35, 0.8], [0.6, 0.36], [0.8, 0.1], [1, 0]].forEach(([k, v]) => q.addColorStop(k, `rgba(255,255,255,${v})`)); g.fillStyle = q; g.fillRect(0, 0, 128, 128); blobT = new THREE.CanvasTexture(c); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ color, alphaMap: null, map: blobT, transparent: true, opacity: a, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.004, z); m.scale.set(rx, rz, 1); m.renderOrder = 1; return m; }
/** 扫描实物：返回 { geo, top, mats }；mats 与几何分组一一对应 */
export async function prop(name, tex = name, aniso = 8) {
  const b = await (await fetch(URL0 + name + ".mesh")).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n; const P = new Int16Array(b, o, h.nv * 3), f = new Float32Array(h.nv * 3); for (let i = 0; i < f.length; i++) f[i] = P[i] / 32767 * h.s; o += h.nv * 6; o += (4 - (o - 4 - n) % 4) % 4;
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(f, 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(b, o, h.nv * 4), 4, true)); o += h.nv * 4; const U = new Uint16Array(b, o, h.nv * 2), u = new Float32Array(h.nv * 2); for (let i = 0; i < u.length; i++) u[i] = U[i] / 65535 * h.uv[1] + h.uv[0]; g.setAttribute("uv", new THREE.BufferAttribute(u, 2)); o += h.nv * 4; g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o, h.ni), 1)); h.g.forEach(([a, c], i) => g.addGroup(a, c, i));
  const s = scan(tex, [1, 1], aniso), m = new THREE.MeshStandardMaterial({ ...s, metalnessMap: s.roughnessMap, metalness: 1, roughness: 1 }); return { geo: g, top: h.top, mats: h.g.map(([, , k]) => (/flame/.test(k) ? new THREE.MeshBasicMaterial({ visible: false }) : /candles$/.test(k) ? new THREE.MeshPhysicalMaterial({ color: "#efe3cf", roughness: 0.45, emissive: "#ff8a35", emissiveIntensity: 0.12 }) : m)) };
}
/** 影子隔帧更新：看不出差别，手机省电。busy：2 每帧，真 每 2 帧，假 每 8 帧 */
export function lazyShadow(R) { let n = 0; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true; return (busy) => { if (busy === 2 || ++n % (busy ? 2 : 8) === 0 || n < 4) R.shadowMap.needsUpdate = true; }; }
