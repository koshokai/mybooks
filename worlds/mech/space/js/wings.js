// 机甲形态的收翼：外段滑进内段，整片翼往下折、贴在背部引擎两侧；鸭翼收进机背。变成飞机时再展开
import * as THREE from "three";
const V = THREE.Vector3, AX = new V(0, 0.42262, 0.90631), X0 = new V(1, 0, 0), U0 = new V(0, 0.90631, -0.42262);
export const FOLD = { d: [0.12, -0.86, -0.5], n: [0.93, 0.02, -0.36], p: [1.7, -0.5, -1.0], slide: [-5.0, 1.5] };
const REST = new THREE.Matrix4().makeBasis(X0, AX, U0).transpose(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), qi = new THREE.Quaternion(), d = new V(), n = new V(), c = new V(), t = new V();
export function foldWings(rig, f) { // 在 anim.update 之后调用；f = 1 收拢，0 展开
  const B = rig.bones; if (!B["wing.L"] || !B["w1.L"]) return;
  d.set(...FOLD.d).normalize(); n.set(...FOLD.n); n.addScaledVector(d, -n.dot(d)).normalize(); c.crossVectors(d, n);
  m.makeBasis(d, c, n).multiply(REST); const Q = q.setFromRotationMatrix(m).clone();
  const e = f * f * (3 - 2 * f), s1 = Math.min(1, f * 1.6); // 先滑进去，再折
  for (const s of ["L", "R"]) { const k = s === "L" ? 1 : -1, w = B["wing." + s], w1 = B["w1." + s], w2 = B["w2." + s], w3 = B["w3." + s]; q.copy(Q); if (k < 0) q.set(q.x, -q.y, -q.z, q.w);
    w.quaternion.slerp(q, e); w.position.copy(w.userData.rest).add(t.set(k * FOLD.p[0], FOLD.p[1], FOLD.p[2]).multiplyScalar(e)); const sc = 1 - 0.24 * e; w.scale.setScalar(sc); /* 收拢时整片往里缩一截，不挡机身 */
    w1.position.copy(w1.userData.rest).add(t.copy(AX).multiplyScalar(FOLD.slide[1]).addScaledVector(X0, FOLD.slide[0] * k).multiplyScalar(s1)); w1.quaternion.slerp(qi.identity(), s1);
    if (w3) { w3.position.copy(w3.userData.rest).addScaledVector(X0, -1.5 * k * e); w3.scale.setScalar(Math.max(0.001, 1 - e)); }
    if (w2) { // 垂尾留在原位竖着，不跟着翼折下去
      qi.copy(w.quaternion).invert(); w2.position.copy(w2.userData.rest).add(w.userData.rest).sub(w.position).applyQuaternion(qi).divideScalar(sc); w2.quaternion.premultiply(qi); } }
}
