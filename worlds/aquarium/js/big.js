// 鲸鲨
import { run } from "./slice.js";
import * as THREE from "three";
import { pre, tex } from "./real.js";
import { whalePatches, PAD } from "./whale-shape.js";
import { Geo, solid, outward } from "./gfx.js";
import { sea } from "./corals.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/* ---------------- 鲸鲨 ---------------- */
export const preWhale = () => pre("w-1-c", "w-2-c", "w-3-c", "w-n");
let wg = null;
export const whaleGeo = () => wg || run(whaleG());
export function* whaleG() { if (wg) return wg; const g = new Geo(); for (const p of whalePatches(1)) { yield; const [x0, y0, x1, y1] = p.rect, sd = p.sd || 1; g.grid(p.nu, p.nv, (u, v) => { const q = p.pos(u, v); return { p: [q[0], q[1], q[2] * sd], c: [1, 1, 1], u: x0 + (x1 - x0) * (PAD + u * (1 - 2 * PAD)), w: 1 - (y0 + (y1 - y0) * (PAD + v * (1 - 2 * PAD))) }; }); }
  { const b = whalePatches(1)[0]; g.grid(7, 48, (u, v) => { const q = b.pos(0, v), k = 1 - 0.35 * u - 0.65 * Math.pow(u, 6), d = 0.2 * Math.pow(1 - u, 2.2) + 0.012, r = u > 0.25 && u < 0.8 ? 0.7 + 0.5 * Math.abs(Math.sin(u * 40)) : 1; return { p: [q[0] - u * 0.075, 0.001 + (q[1] - 0.001) * k, q[2] * k], c: [d * 0.95 * r, d * 0.78 * r, d * 0.8 * r], u: 0.3, w: 1 - 0.74 * 0.02 }; }); } /* 口腔：暗，隐约看得见一道道鳃弓 */
  yield; const b = g.build(); yield; return (wg = outward(b)); }
export class WhaleShark {
  constructor(scene, id, size = 9) {
    this.id = id; this.size = size; this.u = { uPh: { value: 0 }, uTurn: { value: 0 } };
    const m = sea(new THREE.MeshStandardMaterial({ map: tex(`w-${id}-c`), normalMap: tex("w-n"), normalScale: new THREE.Vector2(1.2, 1.2), vertexColors: true, roughness: 0.62, envMapIntensity: 0.35, side: THREE.DoubleSide }), { key: "whale" }), b = m.onBeforeCompile;
    m.onBeforeCompile = (s) => { b(s); Object.assign(s.uniforms, this.u); s.vertexShader = "uniform float uPh, uTurn; attribute float aSol; varying float vSol;\n" + s.vertexShader.replace("transformed += sw * aA * 0.09 * uSway;", "vSol = aSol; float k = clamp(0.5 - position.x, 0.0, 1.05); float am = 0.004 + 0.058 * k * k * k; float w = uPh - k * 4.4; transformed.z += sin(w) * am + uTurn * k * k; transformed.x += cos(w) * am * 4.4 * position.z * 0.6; if (abs(position.z) > 0.075 && position.x < 0.36 && position.x > 0.0) transformed.y += sin(uPh * 0.5 + 1.0) * (abs(position.z) - 0.075) * 0.10;"); s.fragmentShader = "varying float vSol;\n" + solid(s.fragmentShader, "vSol > 0.5"); }; m.customProgramCacheKey = () => "sea-whale5";
    this.obj = new THREE.Mesh(whaleGeo(), m); this.obj.scale.setScalar(size); this.obj.frustumCulled = false; scene.add(this.obj); this.pos = V(0, 0, 0); this.yaw = 0; this.obj.visible = false;
  }
  update(dt, sp = 1) { this.u.uPh.value += dt * 1.35 * sp; this.obj.position.copy(this.pos); this.obj.rotation.set(0, this.yaw, this.pitch || 0, "YZX"); }
  /** 鳃后方的识别区（世界坐标） */
  mark(out) { return out.set(0.26, 0.02, 0).multiplyScalar(this.size).applyAxisAngle(_y, this.yaw).add(this.pos); }
}
const _y = V(0, 1, 0);
