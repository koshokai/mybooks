// 海龟：绿海龟、玳瑁、蠵龟。形体见 turtle-shape.js，皮肤与盾片是烘焙好的贴图，鳍肢在顶点着色器里划水
import * as THREE from "three";
import { Geo, U, solid, outward } from "./gfx.js";
import { sea, tube } from "./corals.js";
import { pre, tex } from "./real.js";
import { TURTLE, PAD, patches, ox, oz, domeY } from "./turtle-shape.js";
export { TURTLE, domeY };

const V = (x, y, z) => new THREE.Vector3(x, y, z), W1 = [1, 1, 1], cache = {};
export const preTurtle = (id) => pre(`t-${id}-c`, `t-${id}-n`);
export function turtleGeo(id) {
  if (cache[id]) return cache[id]; const D = TURTLE[id], g = new Geo(), h = D.head;
  for (const p of patches(id)) { const [x0, y0, x1, y1] = p.rect, sd = p.sd || 1; g.grid(p.nu, p.nv, (u, v) => { const q = p.pos(u, v); return { p: [q[0], q[1], q[2] * sd], c: W1, A: (p.A || 0) * u, B: p.B || 0, u: x0 + (x1 - x0) * (PAD + u * (1 - 2 * PAD)), w: 1 - (y0 + (y1 - y0) * (PAD + v * (1 - 2 * PAD))) }; }); }
  // 眼睛：深色、湿亮，嵌在眼睑里
  for (const sd of [1, -1]) g.grid(12, 20, (u, v) => { const th = u * Math.PI * 0.5, ph = v * 6.28318, r = 0.0215, n = Math.cos(th), q = Math.sin(th); return { p: [0.69 + q * Math.cos(ph) * r * 1.12, 0.0625 * h * 0.97 + q * Math.sin(ph) * r * 0.86, sd * (0.0755 * h + n * r * 0.52)], c: u < 0.55 ? [0.003, 0.003, 0.004] : [0.03, 0.02, 0.012], B: 2 }; });
  tube(g, [V(-0.5, -0.02, 0), V(-0.57, -0.03, 0), V(-0.63, -0.045, 0)], (s) => 0.028 * (1 - s * 0.85), () => [0.09, 0.075, 0.05], { sides: 10, B: () => 3 });
  return (cache[id] = outward(g.build()));
}
export class Turtle {
  constructor(scene, id, size = 1.7) {
    this.id = id; this.size = size; this.u = { uPh: { value: 0 }, uAmp: { value: 0.6 }, uDirt: { value: 0 }, uDull: { value: 0 }, uTurnH: { value: new THREE.Vector2() } }; this.g = new THREE.Group();
    const m = sea(new THREE.MeshPhysicalMaterial({ map: tex(`t-${id}-c`), normalMap: tex(`t-${id}-n`), normalScale: new THREE.Vector2(1.5, 1.5), vertexColors: true, roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.5, envMapIntensity: 0.5, side: THREE.DoubleSide }), { key: "turtle" }), b = m.onBeforeCompile, u = this.u;
    m.onBeforeCompile = (s) => { b(s); Object.assign(s.uniforms, u);
      s.vertexShader = "uniform float uPh, uAmp; uniform vec2 uTurnH; attribute float aSol; varying float vSol; varying vec3 vTP;\n" + s.vertexShader.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n if (aA > 0.0) { float sl = sin(uPh - aA * 1.15) * pow(aA, 0.25) * uAmp; objectNormal = normalize(objectNormal + vec3(0.0, 0.0, -sign(position.z) * sl * objectNormal.y)); }").replace("transformed += sw * aA * 0.09 * uSway;", `vTP = position; vSol = aSol; float sd = sign(position.z); if (aA > 0.0) { float q = sin(uPh - aA * 1.15), w = pow(aA, 1.25); transformed.y += q * w * 0.46 * uAmp; transformed.x += (cos(uPh - aA * 0.8) * 0.16 * w) * uAmp; transformed.z -= sd * abs(q) * w * 0.12 * uAmp; } else if (aA < 0.0) { float w = -aA; transformed.y += sin(uPh * 0.5 + sd) * w * w * 0.07 * uAmp; transformed.z += sin(uPh * 0.5) * w * 0.03; } float hk = smoothstep(0.4, 0.75, position.x) * step(abs(aA), 0.001) * step(0.25, abs(aB - 1.0)); transformed.y += hk * uTurnH.y; transformed.z += hk * uTurnH.x;`);
      s.fragmentShader = "uniform float uDirt, uDull; varying vec3 vTP;\n" + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      if (vB > 1.5) diffuseColor.rgb = vColor.rgb; else { float f1 = fb3(vTP * 5.0), f3 = fb3(vTP * 34.0); float mk = smoothstep(1.02 - uDirt, 1.14 - uDirt, f1 + (f3 - 0.5) * 0.7 + 0.25 * smoothstep(-0.1, 0.2, vTP.y)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.045, 0.06, 0.018), vec3(0.12, 0.13, 0.05), f3), mk * 0.9 * step(0.01, uDirt)); float gy = dot(diffuseColor.rgb, vec3(0.33)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(gy) * vec3(1.0, 0.98, 0.92), uDull * 0.4); }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n if (vB > 1.5 && vB < 2.5) roughnessFactor = 0.06;").replace("vB * (uFluo", "0.0 * (uFluo"); s.fragmentShader = "varying float vSol;\n" + solid(s.fragmentShader, "vSol > 0.5"); }; m.customProgramCacheKey = () => "sea-turtle7";
    this.m = new THREE.Mesh(turtleGeo(id), m); this.m.castShadow = true; this.m.receiveShadow = true; this.m.frustumCulled = false; this.g.add(this.m); this.g.scale.setScalar(size); scene.add(this.g); this.pos = V(0, 3, 0); this.yaw = 0; this.pitch = 0; this.roll = 0; this.speed = 1;
  }
  update(dt) { this.u.uPh.value += dt * 2.1 * this.speed; const q = Math.sin(this.u.uPh.value); this.g.position.copy(this.pos); this.g.position.y -= q * 0.03 * this.u.uAmp.value * this.size; this.g.rotation.set(this.roll, this.yaw, this.pitch, "YZX"); }
  mouth(o) { return o.set(0.8, 0, 0).multiplyScalar(this.size).applyQuaternion(this.g.quaternion).add(this.g.position); }
  /** 背甲上的点（r、角度）→ 局部坐标 */
  static on(r, a, h = 0) { return V(ox(a) * r, domeY(r) + h, oz(a) * r); }
}
void U;
