// 一种动物一个实例网格：几只、十几只都只画一次。全部共用一份着色器程序，摆动参数走 uniform
import * as THREE from "three";
import { sea } from "./corals.js";
import { SWIM, build, swimJS } from "./fauna.js";
import { SHAPES } from "./fauna-shapes.js";
import { pre, tex } from "./real.js";
import { solid } from "./gfx.js";
import { isPhoto, photoGeo } from "./photofish.js";

const geos = {}, parts = {};
export const partsOf = (id) => (parts[id] ||= SHAPES[id].parts());
export const geoOf = (id, q = 1, ua = null) => (geos[id + q] ||= isPhoto(id) ? photoGeo(id, Math.max(0.6, q) * 1.15) : build(partsOf(id), { q, ua }));
/** 皮肤贴图的名字：有真鱼照片的用照片 */
const nameOf = (id, map = SHAPES[id].map || id) => (isPhoto(id) ? "fish/" + id : (SHAPES[id].dir || "ocean") + "/" + map);
export const preFauna = (ids) => pre(...ids.map((i) => (i.includes("/") ? i : SHAPES[i] ? nameOf(i) : "ocean/" + i))), skin = (id, map) => tex(nameOf(id, map));

/** 会游的皮肤材质：在 sea() 的焦散和水色上，换掉摆动；眼睛更湿亮 */
export function swimMat(map, S, { rough = 0.55, alpha = 0, metal = 0, env = 0.35, key = "", hook = null, bump = 0, under = 0.78, lit = 1 } = {}) {
  const u = { uSw: { value: new THREE.Vector4(...S.sw) }, uFl: { value: new THREE.Vector4(...S.fl) }, uUnd: { value: under }, uLit: { value: lit } };
  const m = sea(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: rough, metalness: metal, envMapIntensity: env, side: THREE.DoubleSide, alphaTest: alpha, ...(bump ? { bumpMap: map, bumpScale: bump } : {}) }), { key: "swim" }), b = m.onBeforeCompile;
  m.onBeforeCompile = (s) => { b(s); Object.assign(s.uniforms, u);
    s.vertexShader = "attribute vec4 aSw;\n" + s.vertexShader.replace("void main() {", SWIM + "\nvoid main() {").replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n vec3 swP = position; swim(swP, objectNormal, aSw, aA, aB);")
      .replace("transformed += sw * aA * 0.09 * uSway;", "transformed = swP;")
      .replace("vec4 aqw = modelMatrix * vec4(transformed, 1.0);", "vec4 aqw = modelMatrix * instanceMatrix * vec4(transformed, 1.0);").replace("mat3(modelMatrix) * objectNormal", "mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal");
    s.fragmentShader = "uniform float uUnd, uLit;\n" + solid(s.fragmentShader, "vB < 0.5 || vB > 2.5").replace("vB * (uFluo", "0.0 * (uFluo").replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n /* 光从上面来：肚皮下面是暗的 */ diffuseColor.rgb *= mix(uUnd, 1.0, smoothstep(-0.9, 0.35, vCNy)); /* 鳍薄，透着光 */ if (vB > 1.5 && vB < 2.5) diffuseColor.rgb *= uLit; if (vB > 3.5) roughnessFactor = 0.08; else if (vB > 0.5 && vB < 2.5) roughnessFactor = max(roughnessFactor, 0.75);"); hook && hook(s); };
  m.customProgramCacheKey = () => "sea-swim5" + key + (alpha ? "a" : ""); m.userData.u = u; return m;
}
/* 照片鱼的皮肤：鳞片的明暗当起伏，湿亮一点 */
const PH = { rough: 0.4, metal: 0.06, env: 0.6, bump: 1.6, under: 0.7, lit: 1.35 };
const _e = new THREE.Euler(0, 0, 0, "YZX"), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _o = [0, 0, 0];
/** 一只动物的姿态：位置、朝向、抬头、侧倾，和摆动的相位、弯身 */
export class Beast {
  constructor(id, size) { this.id = id; this.size = size; this.pos = new THREE.Vector3(0, -99, 0); this.yaw = 0; this.pitch = 0; this.roll = 0; this.ph = Math.random() * 6; this.bend = 0; this.amp = 1; this.fr = SHAPES[id].fl[2] < -0.5 ? 0 : SHAPES[id].pf || 0.5; this.on = true; }
  matrix(out) { return out.compose(this.pos, _q.setFromEuler(_e.set(this.roll, this.yaw, this.pitch, "YZX")), _s.setScalar(this.size)); }
  /** 身上一点（局部坐标，全长为 1）此刻的世界位置，含摆动 */
  point(x, y, z, out, A = 0, B = 0) { const S = SHAPES[this.id]; swimJS(_o, x, y, z, S.sw, S.fl, this.ph, this.bend, this.amp, this.fr, A, B); return out.set(_o[0], _o[1], _o[2]).applyMatrix4(this.matrix(_m)); }
}
export class Pod {
  constructor(scene, id, n, { q = 1, size = 1, mat = {}, map, mir = null } = {}) {
    const S = SHAPES[id], b = geoOf(id, q), g = new THREE.BufferGeometry(); g.index = b.index; for (const k of ["position", "normal", "uv", "color", "aA", "aB"]) g.setAttribute(k, b.attributes[k]); const N = mir ? n * 2 : n; this.mir = mir; this.sw = new Float32Array(N * 4); g.setAttribute("aSw", (this.at = new THREE.InstancedBufferAttribute(this.sw, 4).setUsage(THREE.DynamicDrawUsage)));
    this.id = id; this.S = S; this.mat = swimMat(skin(id, map), S, { ...S.mat, ...mat, ...(isPhoto(id) ? { ...PH, ...S.ph } : {}) }); this.mesh = new THREE.InstancedMesh(g, this.mat, N); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.L = Array.from({ length: n }, (_, i) => new Beast(id, S.size * size * (1 - 0.06 * (i % 3)))); scene.add(this.mesh);
  }
  /** 把姿态写进显存；看不见的不画。mir = { y 水面高度, k 视线抬高的斜率 }：水面底下像镜子，离水面近的再画一个倒影 */
  flush() { let k = 0; for (const a of this.L) { if (!a.on) continue; a.matrix(_m); _m.toArray(this.mesh.instanceMatrix.array, k * 16); this.sw[k * 4] = a.ph; this.sw[k * 4 + 1] = a.bend; this.sw[k * 4 + 2] = a.amp; this.sw[k * 4 + 3] = a.fr; k++; } if (this.mir) { const M = this.mesh.instanceMatrix.array, W = this.mir.y * 2, n = k; for (let i = 0; i < n; i++) { const a = i * 16; if (this.mir.y - M[a + 13] - Math.abs(M[a]) * 0.4 > this.mir.k * (3 - M[a + 14])) continue; /* 倒影会被水线挡住 */ const b = k * 16; M.copyWithin(b, a, a + 16); M[b + 1] *= -1; M[b + 5] *= -1; M[b + 9] *= -1; M[b + 13] = W - M[b + 13]; this.sw.copyWithin(k * 4, i * 4, i * 4 + 4); k++; } } this.mesh.count = k; this.mesh.visible = k > 0; this.mesh.instanceMatrix.needsUpdate = true; this.at.needsUpdate = true; }
}
