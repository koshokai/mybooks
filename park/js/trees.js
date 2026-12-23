/*
 * 万象乐园 · 树
 * 两种照片扫描的真树（Poly Haven「Jacaranda Tree」「Tree Small 02」，CC0），减面后：
 *   近处：树干网格 + 一片片羽状复叶（带透明的叶片，会随风晃）
 *   远处：开场时把同一棵树拍成一张照片，用永远朝向你的面片代替
 * 绿篱表面也撒上同样的叶子，不再是光滑的绿盒子。
 */
import * as THREE from "three";
import { rng, clamp } from "./util.js";

const BASE = "park/assets/tree/";
const tl = new THREE.TextureLoader();
const loadTex = (u, srgb = true) => new Promise((ok, no) => tl.load(BASE + u, (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; ok(t); }, undefined, no));

export async function loadTrees() {
  const [head, buf, leaf, bark] = await Promise.all([fetch(BASE + "trees.json").then((r) => r.json()), fetch(BASE + "trees.bin").then((r) => { if (!r.ok) throw new Error("trees"); return r.arrayBuffer(); }), loadTex("leaf.webp"), loadTex("bark.webp")]);
  const geo = (e) => {
    const n = e.n, g = new THREE.BufferGeometry(), q = new Int16Array(buf, e.o, n * 3), p = new Float32Array(n * 3), k = e.s / 32767; for (let i = 0; i < p.length; i++) p[i] = q[i] * k;
    const nr = new Int8Array(buf, e.o + n * 6, n * 3), ao = new Uint8Array(buf, e.o + n * 9, n), c = new Uint8Array(n * 3); for (let i = 0; i < n; i++) c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = ao[i];
    const u = new Int16Array(buf, e.u, n * 2), uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = u[i * 2] / 4096; uv[i * 2 + 1] = 1 - u[i * 2 + 1] / 4096; }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nr, 3, true)); g.setAttribute("color", new THREE.BufferAttribute(c, 3, true)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g;
  };
  return { sp: head.map((h) => ({ ...h, wood: geo(h.wood), leaf: h.leaf.map(geo) })), leaf, bark };
}

const TINT = `attribute vec4 aTint; varying vec4 vTint;`;
const applyTint = `{ float tl = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb * vTint.rgb, vTint.rgb * tl * 4.2, vTint.a); }`;

export function createTrees(renderer, scene, list, hedges, data, { tier = "medium", density = 1, msaa = 0 } = {}) {
  const uTime = { value: 0 }, uGlow = { value: 0.1 }, R = rng(4242), group = new THREE.Group(); group.name = "trees"; scene.add(group);
  /* ---------- 材质 ---------- */
  const leafMat = new THREE.MeshStandardMaterial({ map: data.leaf, vertexColors: true, roughness: 0.78, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.36, envMapIntensity: 0.75 }); leafMat.alphaToCoverage = msaa > 0;
  const leafPatch = (s) => {
    s.uniforms.uTime = uTime; s.uniforms.uGlow = uGlow;
    s.vertexShader = s.vertexShader.replace("void main() {", `${TINT} uniform float uTime;\nvoid main() { vTint = aTint;`)
      .replace("#include <begin_vertex>", `vec3 transformed = position; { vec3 wp = instanceMatrix[3].xyz; float ph = wp.x * 0.7 + wp.z * 0.9; float k = clamp(position.y * 0.12, 0.0, 1.0); transformed.x += (sin(uTime * 1.1 + ph + position.y * 0.6) * 0.05 + sin(uTime * 2.7 + ph + position.x * 2.1) * 0.022) * k; transformed.z += cos(uTime * 1.3 + ph + position.z * 1.7) * 0.03 * k; }`);
    s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec4 vTint; uniform float uGlow;\nvoid main() {")
      .replace("#include <alphatest_fragment>", `diffuseColor.a *= 1.0 + max(0.0, length(fwidth(vMapUv)) * 34.0); ${applyTint}\n#include <alphatest_fragment>`)
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 1.06, 0.6) * uGlow;");
  };
  leafMat.onBeforeCompile = leafPatch; leafMat.customProgramCacheKey = () => "wxleaf2";
  const barkMat = new THREE.MeshStandardMaterial({ map: data.bark, vertexColors: true, roughness: 0.95, metalness: 0, color: 0xd8cfc4 });

  /* ---------- 远景面片：把两种树各拍两个角度 ---------- */
  const CELL = 512, rt = new THREE.WebGLRenderTarget(CELL * 2, CELL * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 }); rt.texture.anisotropy = 4;
  {
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
    const mk = (map, cut) => new THREE.ShaderMaterial({ uniforms: { map: { value: map } }, side: THREE.DoubleSide, vertexShader: "varying vec2 vU; varying float vA; attribute vec3 color; void main(){ vU = uv; vA = color.r; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: `uniform sampler2D map; varying vec2 vU; varying float vA; void main(){ vec4 c = texture2D(map, vU); ${cut ? "if (c.a < 0.35) discard;" : ""} gl_FragColor = vec4(sqrt(c.rgb * vA), 1.0); }` });
    const lm = mk(data.leaf, true), wm = mk(data.bark, false), old = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), ac = renderer.autoClear;
    renderer.setRenderTarget(rt); renderer.setClearColor(new THREE.Color(0.24, 0.3, 0.14), 0); renderer.clear(); renderer.autoClear = false;
    data.sp.forEach((s, i) => { const h = s.H * 1.06, w = h * 0.62; s.bw = w; s.bh = h; for (let v = 0; v < 2; v++) { const a = new THREE.Mesh(s.leaf[0], lm), b = new THREE.Mesh(s.wood, wm); sc.clear(); sc.add(a, b); const an = v * 1.57 + 0.4; cam.left = -w; cam.right = w; cam.top = h; cam.bottom = 0; cam.position.set(Math.sin(an) * 25, 0, Math.cos(an) * 25); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); rt.viewport.set(v * CELL, i * CELL, CELL, CELL); rt.scissor.copy(rt.viewport); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(sc, cam); } });
    rt.scissorTest = false; rt.viewport.set(0, 0, CELL * 2, CELL * 2); renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); renderer.autoClear = ac;
  }
  const bbGeo = new THREE.PlaneGeometry(1, 1); bbGeo.translate(0, 0.5, 0);
  const bbMat = new THREE.MeshStandardMaterial({ map: rt.texture, roughness: 0.85, metalness: 0, alphaTest: 0.42, envMapIntensity: 0.75, side: THREE.DoubleSide });
  bbMat.onBeforeCompile = (s) => {
    s.uniforms.uGlow = uGlow;
    s.vertexShader = s.vertexShader.replace("void main() {", `${TINT} attribute vec4 aCell; varying vec2 vQ;\nvoid main() { vTint = aTint; vQ = position.xy * vec2(2.0, 1.0);`)
      .replace("#include <uv_vertex>", "#include <uv_vertex>\n vMapUv = (vec2(aCell.z > 0.0 ? uv.x : 1.0 - uv.x, uv.y) * 0.992 + 0.004) * 0.5 + aCell.xy;")
      .replace("#include <beginnormal_vertex>", "vec3 bC = instanceMatrix[3].xyz; vec3 bD = normalize(vec3(cameraPosition.x - bC.x, 0.0, cameraPosition.z - bC.z) + vec3(1e-4)); vec3 bR = vec3(bD.z, 0.0, -bD.x); vec3 objectNormal = normalize(bD * 0.7 + bR * position.x * 1.5 + vec3(0.0, 0.25 + position.y * 0.7, 0.0));")
      .replace("#include <defaultnormal_vertex>", "vec3 transformedNormal = normalMatrix * objectNormal;")
      .replace("#include <begin_vertex>", "vec3 transformed = bR * position.x * length(instanceMatrix[0].xyz) + vec3(0.0, position.y * length(instanceMatrix[1].xyz), 0.0);")
      .replace("#include <project_vertex>", "vec4 mvPosition = viewMatrix * vec4(bC + transformed, 1.0); gl_Position = projectionMatrix * mvPosition;")
      .replace("#include <worldpos_vertex>", "#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\n vec4 worldPosition = vec4(bC + transformed, 1.0);\n#endif");
    s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec4 vTint; varying vec2 vQ; uniform float uGlow;\nvoid main() {")
      .replace("#include <map_fragment>", "vec4 bt = texture2D(map, vMapUv); diffuseColor = vec4(bt.rgb * bt.rgb, bt.a);")
      .replace("#include <alphatest_fragment>", `if (vQ.y > 0.22) ${applyTint}\n#include <alphatest_fragment>`)
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uGlow;");
  };
  bbMat.customProgramCacheKey = () => "wxbb1";

  /* ---------- 实例 ---------- */
  const T = []; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s3 = new THREE.Vector3();
  for (const t of list) {
    if (t.far && R() > density) continue; const sp = t.type === 1 ? 1 : R() < 0.16 && t.type !== 2 ? 1 : 0, s = t.s * (sp ? 1.12 : t.far ? 1.0 : 0.78) * (0.9 + R() * 0.24), lum = 0.82 + R() * 0.32, w = R();
    const tint = t.type === 2 ? [0.62 * lum, 0.40 * lum, 0.86 * lum, 0.86] : [lum * (0.92 + w * 0.22), lum, lum * (0.72 + (1 - w) * 0.3), 0];
    T.push({ x: t.x, y: t.y || 0, z: t.z, sp, s, ry: t.ry ?? R() * 6.283, tint, v: R() < 0.5 ? 0 : 1, fl: R() < 0.5 ? 1 : -1, sy: 0.94 + R() * 0.14 });
  }
  const inst = (geo, mat, n, cast) => { const g = geo.clone(); g.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); const im = new THREE.InstancedMesh(g, mat, n); im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = true; im.count = 0; group.add(im); return im; };
  const LV = { high: { d0: 34, d1: 66, n0: 44, n1: 90 }, medium: { d0: 25, d1: 46, n0: 22, n1: 50 }, low: { d0: 0, d1: 24, n0: 0, n1: 22 } }[tier] || { d0: 14, d1: 40, n0: 12, n1: 50 };
  const near = data.sp.map((s) => ({ l0: LV.n0 ? inst(s.leaf[0], leafMat, LV.n0, true) : null, l1: inst(s.leaf[1], leafMat, LV.n1, true), w: inst(s.wood, barkMat, LV.n0 + LV.n1, true) }));
  const bb = inst(bbGeo, bbMat, T.length, false); bb.geometry.setAttribute("aCell", new THREE.InstancedBufferAttribute(new Float32Array(T.length * 4), 4).setUsage(THREE.DynamicDrawUsage)); bb.receiveShadow = false; bb.matrixAutoUpdate = false;
  const put = (im, t, tint) => { const i = im.count++; m.compose(p.set(t.x, t.y, t.z), q.setFromEuler(e.set(0, t.ry, 0)), s3.set(t.s, t.s * t.sy, t.s)); im.setMatrixAt(i, m); im.geometry.attributes.aTint.array.set(tint, i * 4); };
  const flush = (im) => { im.instanceMatrix.needsUpdate = true; im.geometry.attributes.aTint.needsUpdate = true; };

  /* ---------- 绿篱叶子 ---------- */
  const HB = []; const hv = new THREE.Vector3(), HN = { high: 14000, medium: 8000, low: 2200 }[tier] || 5000, HD = { high: 46, medium: 36, low: 20 }[tier] || 20;
  for (const h of hedges) { hv.setFromMatrixPosition(h.m); HB.push({ ...h, x: hv.x, z: hv.z }); }
  const fr = new THREE.PlaneGeometry(1, 0.62); { const uv = fr.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, 0.16 + uv.getX(i) * 0.82, 0.54 + uv.getY(i) * 0.44); const c = new Uint8Array(12).fill(235); fr.setAttribute("color", new THREE.BufferAttribute(c, 3, true)); }
  const hf = HB.length ? inst(fr, leafMat, HN, false) : null;
  function leafHedges(x, z) {
    if (!hf) return; hf.count = 0; const N = HB.filter((h) => (h.d2 = Math.hypot(h.x - x, h.z - z)) < HD).sort((a, b) => a.d2 - b.d2), a = new THREE.Matrix4();
    for (const h of N) {
      const r = rng(Math.round(h.x * 91 + h.z * 37) >>> 0), A = 2 * (h.w * h.h + h.d * h.h) + h.w * h.d, n = Math.round(A * 30 * clamp(1.1 - h.d2 / HD, 0.22, 1)); const at = [h.w * h.d, h.w * h.h * 2, h.d * h.h * 2], sum = at[0] + at[1] + at[2];
      for (let i = 0; i < n && hf.count < HN; i++) {
        let f = r() * sum, px, py, pz, nx = 0, ny = 0, nz = 0; const u = r() - 0.5, v = r(); if ((f -= at[0]) < 0) { px = u * h.w; pz = (v - 0.5) * h.d; py = h.h * 0.97; ny = 1; } else if ((f -= at[1]) < 0) { nz = r() < 0.5 ? 1 : -1; px = u * h.w; py = v * h.h; pz = nz * h.d * 0.47; } else { nx = r() < 0.5 ? 1 : -1; pz = u * h.d; py = v * h.h; px = nx * h.w * 0.47; }
        const sc = (0.2 + r() * 0.2) * (1 + h.d2 / 40); q.setFromUnitVectors(p.set(0, 0, 1), hv.set(nx + (r() - 0.5) * 1.1, ny + (r() - 0.2) * 0.9, nz + (r() - 0.5) * 1.1).normalize()); q.multiply(new THREE.Quaternion().setFromAxisAngle(p.set(0, 0, 1), r() * 6.28)); a.compose(p.set(px, py, pz), q, s3.set(sc, sc, sc)).premultiply(h.m); hf.setMatrixAt(hf.count, a); const l = (0.55 + 0.6 * (py / h.h)) * (0.8 + r() * 0.35); hf.geometry.attributes.aTint.array.set([l * 0.95, l * 1.02, l * 0.75, 0], hf.count * 4); hf.count++;
      }
    } flush(hf);
  }

  let lx = 1e9, lz = 1e9, hx = 1e9, hz = 1e9;
  function lod(x, z) {
    for (const n of near) { if (n.l0) n.l0.count = 0; n.l1.count = 0; n.w.count = 0; } bb.count = 0; const cell = bb.geometry.attributes.aCell.array;
    for (const t of T) t.d = Math.hypot(t.x - x, t.z - z); T.sort((a, b) => a.d - b.d);
    for (const t of T) {
      const n = near[t.sp]; if (n.l0 && t.d < LV.d0 && n.l0.count < LV.n0) { put(n.l0, t, t.tint); put(n.w, t, [1, 1, 1, 0]); } else if (t.d < LV.d1 && n.l1.count < LV.n1) { put(n.l1, t, t.tint); put(n.w, t, [1, 1, 1, 0]); } else {
        const s = data.sp[t.sp], i = bb.count++; m.makeScale(s.bw * 2 * t.s, s.bh * t.s * t.sy, 1).setPosition(t.x, t.y, t.z); bb.setMatrixAt(i, m); bb.geometry.attributes.aTint.array.set(t.tint, i * 4); cell[i * 4] = t.v * 0.5; cell[i * 4 + 1] = t.sp * 0.5; cell[i * 4 + 2] = t.fl;
      }
    }
    for (const n of near) { if (n.l0) flush(n.l0); flush(n.l1); flush(n.w); } flush(bb); bb.geometry.attributes.aCell.needsUpdate = true;
  }
  return {
    group, count: T.length,
    update(time, x, z) { uTime.value = time; let ch = false; if (Math.hypot(x - lx, z - lz) > 3) { lx = x; lz = z; lod(x, z); ch = true; } if (Math.hypot(x - hx, z - hz) > 4) { hx = x; hz = z; leafHedges(x, z); } return ch; },
    setNight(n) { uGlow.value = 0.1 * (1 - n) + 0.012; },
  };
}
