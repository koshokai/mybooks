/*
 * 蚀的杂兵 —— 灯站的劳工机器。四十年前搬货、打桩、铆船壳的，现在被蚀穿走了。不聪明、不结实，但是人多。
 * 蚀役 yi   ：搬运机，左臂一把拆船的切割刀。追着你跑，举刀（刀口亮 0.6s）→ 小跳一刀（有时接第二刀）→ 露出破绽；你跑远了就扑过来。两三枪或者一刀就倒。
 * 蚀钉 ding ：同一种机器，右手换成铆钉枪。躲在人堆后面，细红线 → 慢慢的三连钉，走两步就躲开。
 * 蚀锤 chui ：装卸机，两只夯锤。走得慢，双锤举过头顶、地上亮红圈 → 砸下来。跳起来或者走出圈子就没事，砸完要歇很久。
 * 一处来的会从几个方向围上来，你跑它们就追；同一时间最多两到四台出手（按难度）。出场有三种：趴在设施旁边等人走近才醒、从水里 / 沙里站起来、从天上砸下来。
 */
import * as THREE from "three";
import { Foe, register } from "../foes.js";
import { Trooper, KIT, PAINT, MINE } from "./trooper.js";

const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const t1 = new V(), t2 = new V(), t3 = new V();
export const GRUNT = new Set(["yi", "ding", "chui"]);
for (const k of GRUNT) MINE.add(k);
Object.assign(PAINT, { yi: { id: "gy", G: 0xff3a18 }, ding: { id: "gd", G: 0xff3a18 }, chui: { id: "gc", G: 0xff4a18 } });
Object.assign(KIT, {
  yi: { run: 37, cap: 54, ring: 16, leap: [44, 96, 8], reach: 40, wind: 0.62, dash: 0.24, dmg: 30, kb: 0.5, tough: 0.3, rec: 0.85, lane: 3.4, held: 1 },
  ding: { run: 27, ring: 74, reach: 150, wind: 0.85, dmg: 13, tough: 0.3, rec: 0.9, sp: 118, gun: 1, held: 0 },
  chui: { run: 24, cap: 42, ring: 17, leap: [46, 92, 13], reach: 40, wind: 1.05, dash: 0.2, dmg: 62, kb: 1.2, tough: 0.55, rec: 1.55, circle: 14, held: 0 },
});

class Grunt extends Trooper {
  init() {
    const y0 = this.p.y; super.init(); const G = this.G, o = this.opt; this.slot = R() * 6.283; this.cd = rr(0.8, 2.6); this.tilt = 0; if (this.elite) this.g.scale.setScalar(this.k = 1.16); this.g.rotation.x = 0;
    if (o.sleep) { this.st = "sleep"; this.p.y = 0; this.v.set(0, 0, 0); this.gr = true; this.passive0 = 1; this.nap = rr(0, 0.7); }
    else if (o.rise || (G.soft && y0 < 40)) { this.st = "rise"; this.p.y = -19; this.v.set(0, 0, 0); this.gr = true; }
  }
  upd() { Foe.prototype.upd.call(this); }
  open() { return this.st === "rec" || this.st === "stag"; }
  /** 趴着的被叫醒：灯笼闪两下，站起来 */
  wake() { if (this.st !== "sleep" || !this.on) return; this.passive = false; this.go("up"); this.G.sfx("servo", this.p, 0.7); }
  damage(d, p, dir, melee) { if (!this.on || this.dead) return 0; if (this.st === "sleep") this.wake(); if (this.st === "in" || this.st === "rise") d *= 0.5; if (melee && dir) { this.hx = dir.x; this.hz = dir.z; } const r = Foe.prototype.damage.call(this, d, p, dir, melee); if (this.dead) return r; this.bal += melee ? d * 1.5 : d * 0.6; if (this.bal > this.max * this.K.tough && !["stag", "in", "rise"].includes(this.st) && !(this.type === "chui" && this.st === "dash")) this.stagger(melee ? 1.1 : 0.8); return r; }
  /** 同时出手：杂兵加机甲兵一共不超过两台 */
  turnOk() { let n = 0; for (const f of this.G.foes) if (f !== this && f.on && !f.dead && MINE.has(f.type) && (f.st === "wind" || f.st === "dash" || f.st === "leap" || (f.st === "aim" && this.K.gun))) n++; return n < Math.max(2, this.caps(2)); }
  update(dt) {
    this.base(dt); const G = this.G, P = G.pl, K = this.K, an = this.an, w = G.world, fx = G.fx, gun = !!K.gun, ham = this.type === "chui", me = !P.asset, gr = P.asset ? P.asset.r : 0, dx = P.p.x - this.p.x, dz = P.p.z - this.p.z, d = Math.hypot(dx, dz) || 1, dy = P.p.y - this.p.y, ux = dx / d, uz = dz / d, F = 0.85 + 0.15 * G.aggr;
    let tx = 0, tz = 0, ac = 4, face = Math.atan2(ux, uz), boost = false, aim = false, gl = 0.9 + Math.sin(this.t * 7 + this.slot) * 0.12; this.blk = 0; this.bal = Math.max(0, this.bal - this.max * 0.1 * dt); this.cd -= dt * F; this.jc -= dt; this.weak += ((this.open() ? 1 : 0) - this.weak) * Math.min(1, dt * 12);
    switch (this.st) {
      case "sleep": this.passive = true; gl = 0.03; face = this.yaw; if (G.mode === "play" && d < 100 && (this.nap -= dt) < 0) this.wake(); break;
      case "up": gl = this.stT < 0.5 ? (R() < 0.4 ? 1.6 : 0.1) : 1.6; if (this.stT > 0.95) this.go("hunt"); break;
      case "rise": { const k = Math.min(1, this.stT / 0.95), y0 = this.p.y; this.p.y = -19 * (1 - sm(k)); gl = 1.6; if (!this.did) { this.did = 1; fx.splash(t1.set(this.p.x, 0, this.p.z), ham ? 2.6 : 1.8); G.sfx("slam", this.p, 0.5); } if (R() < dt * 26) fx.splash(t1.set(this.p.x + rr(-4, 4), 0, this.p.z + rr(-4, 4)), 0.7); this.yaw = face; this.rise(dt, gl); if (k >= 1) { this.p.y = 0; this.go("hunt"); } return; }
      case "in": gl = 1.6; if (this.gr) { if (this.stT > 0.6) this.go("hunt"); } else { this.stT = 0; if (R() < dt * 40) fx.emit(this.p.x, this.p.y + 5, this.p.z, rr(-3, 3), 26, rr(-3, 3), 0.35, 2.2, 6, 4, 2.4, 0.7, 0.2); } break;
      case "hunt": { // 每台占一个方位，慢慢围成一圈
        const fly = P.jet && me, hold = gun || this.turnOk() ? 0 : 9, far = d > K.ring + (gun ? 26 : 9) + hold + gr; let vm = K.run * (0.85 + 0.15 * G.pace) * (d > 130 ? 1.7 : far ? 1.2 : 0.8); if (far && !gun) vm = this.pace(vm, d); this.slot += this.side * dt * 0.12; const a = this.slot, r = K.ring + hold + gr, gx = P.p.x + Math.sin(a) * r - this.p.x, gz = P.p.z + Math.cos(a) * r - this.p.z, gl2 = Math.hypot(gx, gz) || 1; if (far) { let nx = ux, nz = uz; if (G.guide) { G.guide.chase(this, this.nd); nx = this.nd[0]; nz = this.nd[1]; face = Math.atan2(nx, nz); } tx = nx * vm; tz = nz * vm; boost = !gun && d > 60; } else { const s = Math.min(1, gl2 / 8); tx = (gx / gl2) * vm * s; tz = (gz / gl2) * vm * s; } if (d < K.ring * 0.55 + gr && gun) { tx = -ux * vm; tz = -uz * vm; }
        for (const f of G.foes) if (f !== this && f.on && !f.dead && MINE.has(f.type)) { const ax = this.p.x - f.p.x, az = this.p.z - f.p.z, l = Math.hypot(ax, az), m = ham || f.type === "chui" ? 19 : 14; if (l < m && l > 0.01) { tx += (ax / l) * (m - l) * 2.4; tz += (az / l) * (m - l) * 2.4; } }
        if (G.mode !== "play" || this.cd > 0 || fly) break; if (this.canLeap(d, dy, gr) && G.canAttack() && this.turnOk()) { this.go("leap"); break; } if (dy > (ham ? 14 : 30)) break; if (d < K.reach + gr && G.canAttack() && this.turnOk()) this.go(gun ? "aim" : "wind"); break; }
      case "leap": { const q = this.leap(dt, ux, uz, d); if (!q) return this.fin(dt, 0, 0, 5, face, false, false, 2); [tx, tz, ac, face, gl] = q; boost = this.did === 2; break; }
      case "wind": { const k = Math.min(1, (this.stT * F) / K.wind); ac = 8; gl = 1 + k * 3; if (!ham && d > 26) { tx = ux * 14; tz = uz * 14; }
        if (!this.did) { this.did = 1; this.combo = 0; an.play(ham ? "wave" : K.n++ % 2 ? "slash1" : "slash2"); G.sfx(ham ? "servo" : "charge", this.p, 0.7); if (me) G.threat(this.p); if (ham) { const l = Math.min(d, K.reach + gr); this.tx = this.p.x + ux * l + P.v.x * 0.22; this.tz = this.p.z + uz * l + P.v.z * 0.22; fx.marker(t1.set(this.tx, 0, this.tz), K.circle * this.k, K.wind / F + 0.16); } }
        if (an.st.move) an.st.mt = Math.min(an.st.mt, (ham ? 0.28 : 0.17) * k); if (ham) face = Math.atan2(this.tx - this.p.x, this.tz - this.p.z); else { if (k < 0.7) this.aimAt(d, 1 - k); else face = Math.atan2(this.lx, this.lz); const L = Math.min(d + 8, K.reach + 6); fx.line(t1.set(this.p.x, 1.7, this.p.z), t2.set(this.p.x + this.lx * L, 1.7, this.p.z + this.lz * L), K.lane, K.lane, 0.4 + 0.7 * k, 0.07, 0.03, 0); this.blade(0.3 + k * 0.7); }
        if (k >= 1) { this.go("dash"); this.hitP = 0; this.arc = 0; if (ham) { const l = Math.hypot(this.tx - this.p.x, this.tz - this.p.z) || 1; this.lx = (this.tx - this.p.x) / l; this.lz = (this.tz - this.p.z) / l; this.reach = Math.max(0, l - 9); } else this.reach = clamp(Math.max(d, this.ld || 0) - gr + 5, 8, K.reach); G.sfx(ham ? "whoosh" : "slash", this.p, 0.8); } break; }
      case "dash": { face = Math.atan2(this.lx, this.lz); gl = 4; const u = this.stT; ac = 12; if (u < K.dash) { const v = this.reach / K.dash; this.v.x = this.lx * v; this.v.z = this.lz * v; ac = 0; if (!ham && this.ly > this.p.y + 5) { this.v.y = clamp((this.ly - this.p.y) / 0.2, 0, 70); this.gr = false; } }
        if (ham) { if (!this.arc && u > 0.13) { this.arc = 1; t1.set(this.tx, 0, this.tz); fx.splash(t1, 2.4); fx.boom(t2.set(this.tx, 2, this.tz), 0.9, [1.2, 0.5, 0.2]); fx.ball(t2, 3, K.circle * this.k * 1.3, 0.3, [1.4, 0.6, 0.25], 0.6, 0.05); G.shake(0.8, t1); G.sfx("slam", t1, 1); G.area(t1, K.circle * this.k, K.dmg * 1.3, 8); } }
        else { this.blade(1); if (u > K.dash * 0.45 && !this.arc) { this.arc = 1; fx.arc(this.p, 9, face, [0.22, -1.35][this.n++ % 2], 11, 0.26, 0.08, [3.6, 0.8, 0.35]); } const near = Math.hypot(P.p.x - this.p.x, P.p.z - this.p.z);
          if (!this.hitP && u < K.dash + 0.1 && near < 11 + gr && Math.abs(P.p.y - this.p.y) < 13) { this.hitP = 1; if (me && G.slashing && G.slashing()) { t1.set((P.p.x + this.p.x) / 2, P.p.y + 10, (P.p.z + this.p.z) / 2); fx.hit(t1, [6, 4, 2], 2); fx.spark(t1, 22, 70, [5, 3, 1.2]); G.sfx("parry", null, 0.8); this.kx -= this.lx * 70; this.kz -= this.lz * 70; P.inv = Math.max(P.inv || 0, 0.35); G.clash = (G.clash || 0) + 1; G.unslash(); G.tac && G.tac.clash(this); this.stagger(1.5); return this.fin(dt, 0, 0, 5, face, false, false, 2); }
            if (G.slashed(K.dmg, this.w[0], K.kb)) { fx.hit(t1.set(P.p.x, P.p.y + 9, P.p.z), [5, 1.6, 0.6], 1.5); G.sfx("cleave", P.p, 0.6); } else if (G.parried) { G.parried = false; this.stagger(1.9); return this.fin(dt, 0, 0, 5, face, false, false, 1); } } }
        if (u > K.dash + (ham ? 0.4 : 0.26)) { if (!ham && me && d < 30 && R() < 0.5 && ++this.combo < 2 && (G.lvD ?? 1) > 0 && G.chap > 3) { this.again(1); break; } this.go("rec"); this.v.multiplyScalar(0.3); } break; }
      case "rec": gl = 0.3; ac = 8; if (this.stT > K.rec) { this.go("hunt"); this.cd = ham ? rr(1.1, 2.2) : rr(0.8, 1.9); this.slot += rr(-1, 1); } break;
      case "stag": gl = R() < 0.3 ? 1.5 : 0.12; ac = 6; if (R() < dt * 18) fx.spark(this.w[0], 3, 26, [5, 2, 0.6]); if (this.stT > this.stagT) { this.go("hunt"); this.cd = rr(0.6, 1.6); } break;
      case "aim": { aim = true; ac = 6; const W = K.wind / F, o = this.muz(t3), lock = this.stT > W - 0.3; if (!this.did) { this.did = 1; G.sfx("lock", this.p, 0.5); } if (!lock) this.lo.copy(G.lead(o, K.sp, 0.55)); gl = lock ? 3 : 1.6;
        if (this.stT < W) { const L = w.ray(o, this.lo, 170), c = lock ? 3 : 1.1; fx.line(o, t2.copy(o).addScaledVector(this.lo, L), 0.18, 0.18, c, c * 0.12, c * 0.05, 0); } else if (this.did < 4 && this.stT > W + (this.did - 1) * 0.2) { this.did++; t2.copy(this.lo); t2.x += rr(-1, 1) * 0.03; t2.z += rr(-1, 1) * 0.03; G.enemyShot(o, t2.normalize(), K.sp, 1.0, K.dmg, [4.6, 1.6, 0.4]); fx.hit(o, [4, 1.6, 0.5], 0.7); an.recoil(0.8); G.sfx("eshot", this.p, 0.5); }
        if (this.stT > W + 0.85) { this.go("hunt"); this.cd = rr(2.4, 4.2); this.slot += rr(-0.8, 0.8); } break; }
      case "die": gl = R() < 0.4 ? 2 : 0; ac = this.fling ? 0 : 6; if (R() < dt * 26) fx.spark(this.w[0], 4, 28, [5, 2, 0.6]); if (this.fling) this.tilt = Math.min(1.5, this.tilt + dt * 5); if (this.stT > (this.fling ? 0.75 : 0.5) || (this.fling && this.gr && this.stT > 0.25)) return this.pop(); break;
    }
    this.fin(dt, tx, tz, ac, face, boost, aim, gl); if (this.tilt) { this.g.rotation.x = -this.tilt * Math.sign((this.hx || 0) * Math.sin(this.yaw) + (this.hz || 0) * Math.cos(this.yaw) || 1) * -1; this.g.updateMatrixWorld(true); }
  }
  /** 从水里 / 沙里站起来：不走物理 */
  rise(dt, gl) { const S = this.S; S.vx = S.vz = S.vy = 0; S.grounded = true; S.boost = S.aim = S.blade = S.guard = false; S.down = S.crouch = 1 - Math.min(1, this.stT / 0.9); this.g.rotation.set(0, this.yaw, 0); this.g.updateMatrixWorld(true); this.an.update(dt, S); this.hold(); this.g.updateMatrixWorld(true); this.rig.setGlow(gl); this.upd(); }
  die(m) { const G = this.G; G.onKill(this); if (G.target === this) G.target = null; this.an.stop(); this.an.hurt(2, 0, 1); G.fx.hit(this.w[0], [5, 2, 0.7], 1.6); G.sfx("break", this.p, 0.6); this.fling = m && this.type !== "chui" && this.hx !== undefined; if (this.fling) { this.v.set(this.hx * 46, 26, this.hz * 46); this.gr = false; } else this.v.multiplyScalar(0.3); this.go("die"); }
  pop() { const G = this.G, c = this.w[0].clone(), h = this.type === "chui"; G.fx.boom(c, h ? 1.5 : 1); G.fx.debris(c, h ? 14 : 8, 30); G.sfx(h ? "boom2" : "boom", c, 0.7); G.shake(h ? 0.5 : 0.28, c); if (this.gr) G.fx.splash(this.p, h ? 1.6 : 1); this.tilt = 0; this.g.rotation.x = 0; this.gone(); }
}
KIT.yi.n = 0;
const BODY = [{ o: [0, 12.6, 0], r: 3.6 }, { o: [0, 16.4, 0.6], r: 1.9, mult: 1.6 }, { o: [0, 6, 0], r: 3 }], BIG = [{ o: [0, 12.4, 0], r: 5.4 }, { o: [0, 12.4, -3], r: 3, weak: 1 }, { o: [0, 5.5, 0], r: 4.6 }];
register("yi", { C: Grunt, model: "xyi", name: "蚀役", hp: 130, r: 4, kb: 0.32, score: 120, tide: 7, body: [2.4, 16], spheres: BODY });
register("ding", { C: Grunt, model: "xyi", name: "蚀钉", hp: 110, r: 4, kb: 0.32, score: 130, tide: 7, body: [2.4, 16], spheres: BODY });
register("chui", { C: Grunt, model: "xchui", name: "蚀锤", hp: 420, r: 6.5, kb: 0.03, score: 320, tide: 15, body: [4.6, 16], spheres: BIG });
