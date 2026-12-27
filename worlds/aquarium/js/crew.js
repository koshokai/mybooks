/* 有腿、有触角、有触手的动物：虾、蟹、鲎、三叶虫、鹦鹉螺……
   一种一个实例网格，全部共用一份着色器程序。部件的 aB：5 步足，6 触角和触手，7 桨叶和泳足，8 螯臂，9 带柄的眼，10 尾刺，11 能折的腹部，
   关节位置写在 aJ（髋的 xyz 和相位）里。aGr 是站在圆木头上时脚往两边弯下去多少（大于零时腿也收拢一点）。每只两组数：
   aSw = [步子的相位, 腹部弯折, 迈步幅度, 桨叶幅度]，aEx = [左臂或尾刺俯仰, 右臂或尾刺左右, 左眼, 右眼]（头足类：第三个是触手张开） */
import * as THREE from "three";
import { sea } from "./corals.js";
import { build } from "./fauna.js";
import { SHAPES } from "./fauna-shapes.js";
import { tex } from "./real.js";
import { solid } from "./gfx.js";
export const CREW = /* glsl */ `
  uniform vec4 uC1, uC2, uC3; attribute vec4 aSw, aEx, aJ; attribute float aGr;
  void rX(inout vec3 v, float a){ float c = cos(a), s = sin(a); v.yz = vec2(c * v.y - s * v.z, s * v.y + c * v.z); }
  void rY(inout vec3 v, float a){ float c = cos(a), s = sin(a); v.xz = vec2(c * v.x + s * v.z, c * v.z - s * v.x); }
  void rZ(inout vec3 v, float a){ float c = cos(a), s = sin(a); v.xy = vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
  void crew(inout vec3 p, inout vec3 n, vec4 s, vec4 e, float A, float B){
    if (B < 4.5) return; float sg = aJ.z < 0.0 ? -1.0 : 1.0; vec3 q = p - aJ.xyz;
    if (B < 5.5) { float f = s.x + aJ.w, a = sin(f) * uC1.x * s.z * sg, l = -max(0.0, cos(f)) * uC1.y * s.z * sg; rX(q, l); rX(n, l); rY(q, a); rY(n, a); if (aGr > 0.0) { float zz = (q.z + aJ.z) * 0.62; q.z = mix(q.z, zz - aJ.z, clamp(-q.y * 9.0 + 0.25, 0.0, 1.0)); zz = q.z + aJ.z; q.y -= aGr * zz * zz * clamp(-q.y * 12.0, 0.0, 1.0); } }
    else if (B < 6.5) { float w = uTime * uC2.y + aJ.w; q.yz *= 1.0 + uC3.x * e.z * A; q += A * A * uC1.z * vec3(0.3 * sin(w * 0.7 + A * 2.0), sin(w - A * 1.6), cos(w * 0.83 - A * 1.3 + aJ.w)); }
    else if (B < 7.5) { float a = sin(s.x * uC2.x + aJ.w) * uC1.w * s.w; if (uC3.y > 0.5) { rZ(q, a); rZ(n, a); } else { rX(q, -a * sg); rX(n, -a * sg); } }
    else if (B < 8.5) { float a = sg > 0.0 ? e.x : e.y; rZ(q, a); rZ(n, a); }
    else if (B < 9.5) { float a = sg > 0.0 ? e.z : e.w, b = 0.35 * sin(a * 1.7 + sg); rY(q, a); rY(n, a); rZ(q, b); rZ(n, b); }
    else if (B < 10.5) { rZ(q, e.x); rZ(n, e.x); rY(q, e.y); rY(n, e.y); }
    p = q + aJ.xyz; if (B > 9.5) { vec3 h = vec3(uC2.zw, 0.0); p -= h; rZ(p, s.y); rZ(n, s.y); p += h; }
  }`;
/** 复原动物身上的一圈暖金色轮廓光：和活着的分得开 */
export const rim = (k = 0.5) => (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n { float rf = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0); totalEmissiveRadiance += vec3(1.0, 0.70, 0.28) * rf * rf * rf * ${k.toFixed(2)}; }`); };
export function crewMat(map, S, { rough = 0.5, env = 0.35, key = "", hook = null, trans = 0, coat = 0, bump = 0 } = {}) {
  const C = S.crew, u = { uC1: { value: new THREE.Vector4(...C[0]) }, uC2: { value: new THREE.Vector4(...C[1]) }, uC3: { value: new THREE.Vector4(...(C[2] || [0, 0, 0, 0])) } };
  const m = sea(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: rough, envMapIntensity: env, side: THREE.DoubleSide, ...(bump ? { bumpMap: map, bumpScale: bump } : {}) }), { key: "crew", trans }), b = m.onBeforeCompile; void coat;
  m.onBeforeCompile = (s) => { b(s); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace("void main() {", CREW + "\nvoid main() {").replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n vec3 swP = position; crew(swP, objectNormal, aSw, aEx, aA, aB);").replace("transformed += sw * aA * 0.09 * uSway;", "transformed = swP;").replace("vec4 aqw = modelMatrix * vec4(transformed, 1.0);", "vec4 aqw = modelMatrix * instanceMatrix * vec4(transformed, 1.0);").replace("mat3(modelMatrix) * objectNormal", "mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal");
    s.fragmentShader = solid(s.fragmentShader, "true").replace("vB * (uFluo", "0.0 * (uFluo").replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n if ((vB > 3.5 && vB < 4.5) || (vB > 8.5 && vB < 9.5)) roughnessFactor = 0.12;"); hook && hook(s); };
  m.customProgramCacheKey = () => "sea-crew" + key; m.userData.u = u; return m;
}
const _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, "YZX"), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
/** 一只：位置、姿态（四元数），和上面那两组数 */
export class Bug {
  constructor(id, size) { this.id = id; this.size = size; this.pos = new THREE.Vector3(0, -99, 0); this.q = new THREE.Quaternion(); this.yaw = 0; this.ph = Math.random() * 6; this.flex = 0; this.walk = 0; this.flap = 0; this.e = [0, 0, 0, 0]; this.gr = 0; this.on = true; }
  pose(yaw, pitch = 0, roll = 0) { this.yaw = yaw; this.q.setFromEuler(_e.set(roll, yaw, pitch, "YZX")); return this; }
  /** 站在坡上：n 是地面法线，头朝 yaw */
  stand(yaw, nx, ny, nz) { this.yaw = yaw; _y.set(nx, ny, nz).normalize(); _x.set(Math.cos(yaw), 0, -Math.sin(yaw)); _x.addScaledVector(_y, -_x.dot(_y)).normalize(); _z.crossVectors(_x, _y); this.q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); return this; }
  matrix(out) { return out.compose(this.pos, this.q, _s.setScalar(this.size)); }
  point(x, y, z, out) { return out.set(x, y, z).multiplyScalar(this.size).applyQuaternion(this.q).add(this.pos); }
}
const geos = {};
export const crewGeo = (id, q = 1) => (geos[id + q] ||= build(SHAPES[id].parts(), { q }));
/** 从模型上量出来的外轮廓：feet 每只脚尖，tips 触角、钳子、尾巴俯视的最外圈（连高低），用来踩实和避开石头 */
const OUT = {}; export function outline(id, q = 1) { const k0 = id + q; if (OUT[k0]) return OUT[k0]; const A = crewGeo(id, q).attributes, P = A.position, B = A.aB, J = A.aJ, F = new Map(), pt = (i) => [P.getX(i), P.getY(i), P.getZ(i)]; for (let i = 0; i < P.count; i++) if (B.getX(i) === 5) { const k = J.getX(i).toFixed(3) + J.getZ(i).toFixed(3), o = F.get(k); if (!o || P.getY(i) < o[1]) F.set(k, pt(i)); } const T = new Set(), up = (f) => { for (let k = 0; k < 24; k++) { const u = Math.cos(k * 0.2618), v = Math.sin(k * 0.2618); let m = -9, o = -1; for (let i = 0; i < P.count; i++) { if (!f(B.getX(i))) continue; const d = P.getX(i) * u + P.getZ(i) * v; if (d > m) { m = d; o = i; } } if (o >= 0) T.add(o); } }; up((b) => b === 6); up((b) => b === 8); up((b) => b === 10 || b === 11 || b === 0); return (OUT[k0] = { feet: [...F.values()], tips: [...T].map(pt) }); }
export class Crew {
  constructor(scene, id, n, { q = 1, size = 1, mat = {} } = {}) { const S = (this.S = SHAPES[id]), b = crewGeo(id, q), g = new THREE.BufferGeometry(); g.index = b.index; for (const k of ["position", "normal", "uv", "color", "aA", "aB", "aJ"]) g.setAttribute(k, b.attributes[k]); this.sw = new Float32Array(n * 4); this.ex = new Float32Array(n * 4); g.setAttribute("aSw", (this.a1 = new THREE.InstancedBufferAttribute(this.sw, 4).setUsage(THREE.DynamicDrawUsage))); g.setAttribute("aEx", (this.a2 = new THREE.InstancedBufferAttribute(this.ex, 4).setUsage(THREE.DynamicDrawUsage))); g.setAttribute("aGr", (this.a3 = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage)));
    this.id = id; this.mat = crewMat(tex((S.dir || "ocean") + "/" + id), S, { ...S.mat, ...mat }); this.mesh = new THREE.InstancedMesh(g, this.mat, n); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.L = Array.from({ length: n }, () => new Bug(id, S.size * size)); scene.add(this.mesh); }
  flush() { let k = 0; for (const a of this.L) { if (!a.on) continue; a.matrix(_m); _m.toArray(this.mesh.instanceMatrix.array, k * 16); const o = k * 4; this.sw[o] = a.ph; this.sw[o + 1] = a.flex; this.sw[o + 2] = a.walk; this.sw[o + 3] = a.flap; for (let i = 0; i < 4; i++) this.ex[o + i] = a.e[i]; this.a3.array[k] = a.gr; k++; } this.mesh.count = k; this.mesh.visible = k > 0; this.mesh.instanceMatrix.needsUpdate = this.a1.needsUpdate = this.a2.needsUpdate = this.a3.needsUpdate = true; }
}
void _q;
