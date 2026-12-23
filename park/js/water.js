/*
 * 万象乐园 · 水面
 * 高画质：three.js 的 Water（实时平面反射：湖边的建筑、灯光都会倒映在湖里）。
 * 中 / 低：PBR 水面 —— 两层滚动的法线贴图 + 环境反射（菲涅耳），很便宜，手机上也好看。
 * 两种都遵守「不对负数取 pow、不除零」。
 */
import * as THREE from "three";
import { Water } from "three/addons/objects/Water.js";

const NORMALS = "shared/vendor/three/textures/waternormals.jpg";

function flatNormal() {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}

/** 便宜的 PBR 水面材质 */
function pbrWater(normalTex, { color = "#0e5a6a", scale = 1 } = {}) {
  const off = { value: new THREE.Vector2() }, off2 = { value: new THREE.Vector2() };
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.06, metalness: 0, normalMap: normalTex, normalScale: new THREE.Vector2(0.32, 0.32), envMapIntensity: 1.25 });
  m.userData.off = off; m.userData.off2 = off2; m.userData.scale = scale;
  m.onBeforeCompile = (s) => {
    s.uniforms.uOff = off; s.uniforms.uOff2 = off2;
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", "uniform vec2 uOff, uOff2;\nvoid main() {")
      .replace("#include <normal_fragment_maps>", `
        vec3 wn1 = texture2D(normalMap, vNormalMapUv + uOff).xyz * 2.0 - 1.0;
        vec3 wn2 = texture2D(normalMap, vNormalMapUv * 0.43 + uOff2).xyz * 2.0 - 1.0;
        vec3 mapN = normalize(vec3((wn1.xy + wn2.xy) * normalScale, 1.0));
        normal = normalize(tbn * mapN);`);
  };
  m.customProgramCacheKey = () => "wxwater";
  return m;
}

export function createWater(scene, { reflect, rtSize, lagoonR, poolPos, mirrors = [] }) {
  const tl = new THREE.TextureLoader();
  const nTex = flatNormal();
  nTex.wrapS = nTex.wrapT = THREE.RepeatWrapping;
  const out = { meshes: [] };

  // 湖
  let lagoon, lagoonMat;
  if (reflect) {
    const geo = new THREE.CircleGeometry(lagoonR + 0.4, 96);
    lagoon = new Water(geo, {
      textureWidth: rtSize, textureHeight: rtSize, waterNormals: nTex, sunDirection: new THREE.Vector3(0, 1, 0),
      sunColor: 0xffffff, waterColor: 0x0b5566, distortionScale: 1.1, fog: true, alpha: 1,
    });
    const m = lagoon.material;
    const from = "vec2 distortion = surfaceNormal.xz * ( 0.001 + 1.0 / distance ) * distortionScale;";
    if (!m.fragmentShader.includes(from)) throw new Error("Water.js patch");
    m.fragmentShader = m.fragmentShader.replace(from, "vec2 distortion = surfaceNormal.xz * ( 0.001 + 1.0 / max( distance, 0.05 ) ) * distortionScale;");
    m.uniforms.size.value = 3.2;
    // 反射贴图用半浮点（暗处不出色带）
    if (m.uniforms.mirrorSampler.value) m.uniforms.mirrorSampler.value.type = THREE.HalfFloatType;
    lagoon.rotation.x = -Math.PI / 2;
    lagoonMat = m;
  } else {
    const geo = new THREE.CircleGeometry(lagoonR + 0.4, 96).rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv, p = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 9, p.getZ(i) / 9);
    lagoonMat = pbrWater(nTex, { color: "#0c5363" });
    lagoon = new THREE.Mesh(geo, lagoonMat);
  }
  lagoon.position.y = -0.45;
  lagoon.receiveShadow = !reflect;
  scene.add(lagoon);
  out.lagoon = lagoon;

  // 喷泉水池
  const pg = new THREE.CircleGeometry(7.05, 64).rotateX(-Math.PI / 2);
  { const uv = pg.attributes.uv, p = pg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4); }
  const poolMat = pbrWater(nTex, { color: "#2a7f8a" });
  const pool = new THREE.Mesh(pg, poolMat);
  pool.position.copy(poolPos);
  pool.receiveShadow = true;
  scene.add(pool);
  // 大门前的镜池：深色、几乎不起波，映着天空
  const mirMat = pbrWater(nTex, { color: "#0a1416" }); mirMat.normalScale.set(0.05, 0.05); mirMat.roughness = 0.03; mirMat.envMapIntensity = 1.5;
  for (const m of mirrors) { const g = new THREE.PlaneGeometry(m.w, m.d).rotateX(-Math.PI / 2), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < 4; i++) uv.setXY(i, p.getX(i) / 5, p.getZ(i) / 5); const me = new THREE.Mesh(g, mirMat); me.position.copy(m.p); me.receiveShadow = true; scene.add(me); }

  tl.load(NORMALS, (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (reflect) lagoonMat.uniforms.normalSampler.value = t;
    else lagoonMat.normalMap = t;
    poolMat.normalMap = mirMat.normalMap = t;
    lagoonMat.needsUpdate = poolMat.needsUpdate = mirMat.needsUpdate = true;
  });

  return {
    lagoon, pool,
    update(dt, t) {
      if (reflect) lagoonMat.uniforms.time.value = t * 0.6;
      else { lagoonMat.userData.off.value.set(t * 0.011, t * 0.007); lagoonMat.userData.off2.value.set(-t * 0.006, t * 0.009); }
      poolMat.userData.off.value.set(t * 0.03, t * 0.02); poolMat.userData.off2.value.set(-t * 0.02, t * 0.025);
    },
    setTime(p) {
      if (reflect) {
        lagoonMat.uniforms.sunDirection.value.copy(p.sunDir);
        lagoonMat.uniforms.sunColor.value.copy(p.sun).multiplyScalar(Math.max(0.05, 1 - p.night * 0.9));
        lagoonMat.uniforms.waterColor.value.set("#0b5566").lerp(new THREE.Color("#04121c"), p.night);
      } else lagoonMat.color.set("#0c5363").lerp(new THREE.Color("#061824"), p.night * 0.8);
    },
  };
}
