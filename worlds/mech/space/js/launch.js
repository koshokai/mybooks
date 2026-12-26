/*
 * 弹射：每次出击只有这一段，四秒出头，开火键或点屏幕可以跳过。
 *   滑梭 —— 贴着甲板仰拍，机体压低重心，尾焰一点点起来
 *   点火 —— 头部特写，眼灯亮
 *   出膛 —— 机位钉在轨道边，人从镜头前面甩过去
 *   亮枪 —— 镜头追上来，机体翻一圈，枪端平，镜头落到背后，直接接战斗
 */
import * as THREE from "three";
const V = THREE.Vector3, cl = (x) => Math.max(0, Math.min(1, x)), sm = (x) => ((x = cl(x)), x * x * (3 - 2 * x)), lerp = (a, b, k) => a + (b - a) * k, rr = (a, b) => a + Math.random() * (b - a);
export const CAT = { T: 4.3, fire: 2.1 }; /* 全长；剩多少秒的时候弹出去 */

export function createLaunch({ P, view, fin, sfx, shake, T, tier }) {
  const fx = view.fx, p0 = P.p.clone(), a = new V(), b = new V(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), fire = CAT.T - CAT.fire, side = 1; let step = 0, last = 0; const once = (n, f) => { if (step < n) { step = n; f(); } };
  const col = view.me.rig.glowColor, look = (cam, x, y, z, tx, ty, tz, roll = 0) => { cam.position.set(x, y, z); cam.up.set(0, 1, 0); cam.lookAt(tx, ty, tz); if (roll) cam.rotateZ(roll); };
  P.crouch = 1; P.quiet = 1;
  const end = () => { P.crouch = P.quiet = P.spin = P.lit = 0; };
  return { t: 0, d: CAT.T, end, fov: 0,
    fn(cam, k, raw) {
      const t = k * CAT.T, dt = Math.max(0, t - last); last = t; const x = P.p.x, y = P.p.y, z = P.p.z, u = sm(t / 1.3); this.fov = 0;
      if (t < 1.3) { /* 甲板灯一格一格往前跑；脚下冒白汽 */
        look(cam, p0.x + lerp(7.5, 5.2, u) * side, p0.y - lerp(9.2, 8.4, u), p0.z + lerp(25, 17, u), p0.x, p0.y + 1.2, p0.z, 0.05); this.fov = 52;
        if (Math.random() < raw * 60) { const s = Math.random() < 0.5 ? 1 : -1; fx.emit(p0.x + s * rr(2, 4), p0.y - 10, p0.z - rr(2, 7), s * rr(6, 16), rr(1, 5), -rr(4, 14), rr(0.6, 1.1), 1, rr(3.4, 5.6), T.MIST, 0.8, 0.85, 0.9); }
        once(1, () => sfx("clamp", 0.7));
      } else if (t < fire) { /* 点火 */
        const e = sm((t - 1.3) / (fire - 1.3)); once(2, () => { sfx("ignite", 0.9); fin.uCA.value = 0.8; }); shake((0.8 + 2.4 * e) * raw);
        view.me.rig.bones.head.getWorldPosition(a); look(cam, a.x + lerp(6.2, 4.6, e) * (view.me.unit === "sui" ? -0.8 : 1), a.y - lerp(3.2, 2.2, e), a.z + lerp(12.5, 9.6, e), a.x, a.y - 0.2, a.z, -0.07); this.fov = 44; P.lit = e;
        for (let i = 0; i < 2 + 3 * tier.particles; i++) { const s = i % 2 ? 1 : -1; fx.emit(x + s * rr(1, 3), y - rr(1, 6), z - rr(4, 8), s * rr(3, 14), rr(-9, 3), -rr(50, 120), rr(0.16, 0.4), rr(1, 1.8), rr(2, 3.6), T.GLOW, col.r * 1.6 * e, col.g * 1.6 * e, col.b * 1.6 * e); }
      } else if (t < fire + 0.92) { /* 钉在轨道边，机体冲过来、甩过去 */
        once(3, () => { sfx("launch", 1); sfx("burst", 0.7); fin.uRadial.value = 1; fin.uImpact.value = 1; shake(1); P.crouch = 0; P.lit = 0.6; fx.flash(a.set(p0.x, p0.y - 4, p0.z - 6), [col.r * 2, col.g * 2, col.b * 2], 70, 0.4, 1.2); for (let i = 0; i < 26 * tier.particles + 6; i++) { const w = rr(0, 6.283), v = rr(20, 60); fx.emit(p0.x, p0.y - 9, p0.z - 6, Math.cos(w) * v, rr(0, 12), Math.sin(w) * v, rr(0.5, 1), 2, rr(5, 8), T.MIST, 0.8, 0.86, 0.92, { drag: 2 }); } });
        const c = p0.z + 60, d = cl((z - c + 34) / 60); look(cam, p0.x + 9.5, p0.y - 6.2, c, x, y + lerp(0, 2, d), z, lerp(0.06, -0.16, d)); this.fov = lerp(66, 50, d);
        for (const s of [1, -1]) { fx.line(a.set(x + s * 3, y - 10, z - 2), b.set(x + s * 3.4, y - 10.2, z - 20), 0.4, 0, 4.4, 2.2, 0.8); if (z - p0.z < 100) for (let i = 0; i < 2; i++) fx.emit(a.x, a.y, a.z, s * rr(4, 22), rr(2, 18), P.v.z * 0.3 + rr(-20, 20), rr(0.25, 0.6), rr(0.3, 0.6), 0.04, T.SPARK, 4.4, 2.2, 0.8, { drag: 1 }); }
        fin.uRadial.value = Math.max(fin.uRadial.value, 0.35);
      } else { /* 追上来，翻一圈，落到背后 */
        once(4, () => { sfx("dash", 1); }); const s0 = fire + 0.92, e = sm((t - s0) / (CAT.T - s0)), w = cl((t - s0) / 0.8); P.spin = sm(w) * 6.283; a.copy(cam.position); q.copy(cam.quaternion);
        const an = lerp(0.55, 2.75, e), r = lerp(19, 25, e); b.set(x + Math.sin(an) * r, y + lerp(-5, 7, e), z + Math.cos(an) * r); cam.position.copy(b); cam.up.set(0, 1, 0); cam.lookAt(x, y + 1, z + 6 * e); const h = sm((e - 0.35) / 0.65); cam.position.lerp(a, h); cam.quaternion.slerp(q, h); this.fov = lerp(60, 0, h > 0.98 ? 1 : 0); if (this.fov) this.fov = lerp(60, 58, e);
        fin.uRadial.value = Math.max(fin.uRadial.value, 0.3 * (1 - e));
      }
    } };
}
