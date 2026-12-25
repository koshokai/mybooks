/* 虫巢 nest：蚀扎在星球上的一窝。自己不动，隔一会儿放出一群飞鳞或一台哨母，偶尔喷一圈慢弹。拆掉它，增援就断了 */
import * as THREE from "three";
import { Foe, register } from "../foes.js";
import { propMesh } from "../props.js";
const V = THREE.Vector3, R = Math.random, rr = (a, b) => a + (b - a) * R(), t1 = new V(), t2 = new V();
class Nest extends Foe {
  constructor(G, type, model, o) { const g = propMesh(G.W, "nest"), glow = g.userData.glow; super(G, type, null, o, { shared: { uFlash: { value: 0 }, uScan: { value: 0 } }, group: g, mesh: {}, bones: {}, setGlow(k) { glow.color.setScalar(k); } }); G.scene.add(g); }
  init() { this.weak = 0; this.cd = rr(2, 4); this.n = 0; this.hop = 0; this.rise = 0; this.G.fx.debris && (this.y0 = this.p.y); }
  update(dt) {
    this.base(dt); const G = this.G, P = G.pl, d = this.p.distanceTo(P.p); this.kx = this.kz = 0; this.cd -= dt; let gl = 0.55 + Math.sin(this.t * 2.4) * 0.15 + this.fl * 2;
    if (this.st !== "open" && this.cd <= 0 && d < 330) { this.set("open"); G.sfx("charge", this.p, 0.7); }
    if (this.st === "open") { gl = 0.8 + this.stT * 1.6; if (this.stT > 1.3) { this.set("idle"); this.n++; this.cd = rr(6, 9) / (G.aggr || 1); const heavy = G.heavy().filter((f) => f.type !== "nest" && f.type !== "pylon").length; if (this.n % 3 === 0 && d < 130) { for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + this.t, v = t2.set(Math.sin(a), 0.02, Math.cos(a)).clone(); G.enemyShot(t1.set(this.p.x, 7, this.p.z).addScaledVector(v, 9), v, 40, 1.5, 26, [4.2, 0.9, 0.4]); } G.sfx("eshot", this.p, 1); } else if (this.n % 3 === 1 && heavy < 7) { const a = R() * 6.28, f = G.spawn("jelly", this.p.x + Math.sin(a) * 12, 16, this.p.z + Math.cos(a) * 12, a); f.v.y = 30; } else G.heat.pack(6, "front"); G.fx.boom(t1.set(this.p.x, 12, this.p.z), 0.8, [1.8, 0.4, 0.1]); G.sfx("screech", this.p, 0.7); } }
    const s = Math.min(1, this.t * 1.4) * (this.k || 1); this.g.scale.set(s, s * (1 + Math.sin(this.t * 2.4) * 0.02), s); this.g.rotation.y = this.yaw; if (R() < dt * 3) G.fx.emit(this.p.x + rr(-4, 4), 12, this.p.z + rr(-4, 4), 0, 7, 0, 1.6, 2, 7, 7, 0.10, 0.07, 0.07); this.rig.setGlow(gl); this.upd();
  }
  die() { const G = this.G, c = this.p.clone().setY(7); for (let i = 0; i < 4; i++) G.later(i * 0.12, () => G.fx.boom(c.clone().add(t1.set(rr(-6, 6), rr(-3, 6), rr(-6, 6))), 1.7)); G.fx.debris(c, 34, 44); G.fx.ball(c, 4, 46, 0.6, [1.8, 0.5, 0.15], 0.9, 0.06); G.sfx("boom2", c, 1.1); G.shake(0.9, c); G.onKill(this); this.gone(); }
}
register("nest", { C: Nest, free: true, name: "蚀巢", hp: 1100, r: 9, kb: 0, score: 420, tide: 22, noPush: true, body: [6.5, 11], spheres: [{ o: [0, 7, 0], r: 6.6, mult: 1.25 }, { o: [0, 2.6, 0], r: 7.6 }] });
