/*
 * 入场：每次出击只有这一段。
 *   破空 —— 裹着再入的火从天上扎下来
 *   开火 —— 半空翻正，用自己的主炮把落点上空的机群打散
 *   砸地 —— 贴地的机位，慢动作；三台机体砸出来的东西不一样
 *   亮相 —— 从烟里站起来，眼灯亮，枪端起来，机位顺势转到背后，直接开打
 * 打输了重来、换阶段时只放“砸地”和收尾，不让人等。
 */
import * as THREE from "three";
const V = THREE.Vector3, UP = new V(0, 1, 0);
const lerp = (a, b, k) => a + (b - a) * k, cl = (x) => Math.max(0, Math.min(1, x)), sm = (x) => ((x = cl(x)), x * x * (3 - 2 * x)), out = (x) => 1 - (1 - cl(x)) ** 3, rr = (a, b) => a + Math.random() * (b - a);

/** 落点上空那一群：只用这一关本来就有的飞行机 */
const FLY = ["jelly", "urchin", "ray"];

/**
 * @param c { G, rig, anim, fx, cam, fin, tier, O 落点, yaw, types, short, land 陆地?, big(), models, plume(k) }
 * @returns {{shots: object[], stop: () => void}}
 */
export function entrance(c) {
  const { G, rig, anim, fx, cam, fin, O, yaw } = c, p = G.pl, st = anim.st, K = c.tier.particles, id = (rig.gunset && rig.gunset.id) || "lan";
  const fw = new V(Math.sin(yaw), 0, Math.cos(yaw)), sd = new V(Math.cos(yaw), 0, -Math.sin(yaw)), a1 = new V(), a2 = new V(), hd = new V();
  const at = (a, s, y) => [O.x + fw.x * a + sd.x * s, y, O.z + fw.z * a + sd.z * s], put = (a, y) => { p.p.set(...at(a, 0, y)); p.grounded = false; p.body = yaw; };
  const from = (f, s, y) => [p.p.x + fw.x * f + sd.x * s, p.p.y + y, p.p.z + fw.z * f + sd.z * s];
  let heat = 0, landed = false, q = 0, foes = [], fi = 0; const once = (n, f) => { if (q < n) { q = n; f(); } };

  /* 再入的火：弓形激波在脚前面，火和火星被甩到身后（向上） */
  const sheath = (k) => {
    const n = Math.round((2 + 5 * K) * k), vx = p.v.x, vy = p.v.y, vz = p.v.z; a1.set(p.p.x, p.p.y + 8, p.p.z);
    for (let i = 0; i < n; i++) { const a = rr(0, 6.283), r = rr(4.4, 6.6), h = rr(-11, 1); fx.emit(a1.x + Math.cos(a) * r, a1.y + h, a1.z + Math.sin(a) * r, vx * 0.7 + Math.cos(a) * 9, vy * 0.2, vz * 0.7 + Math.sin(a) * 9, rr(0.2, 0.45), rr(0.5, 1.1), 0.15, 0, 2.6 * k, rr(0.8, 1.3) * k, 0.2 * k, { drag: 0.4 }); }
    for (let i = 0; i < 8 + 18 * K; i++) { const a = rr(0, 6.283), r = rr(4.2, 8.5), y = a1.y + rr(-11, 7), L = rr(14, 40), h = rr(0.5, 1); fx.line(a2.set(a1.x + Math.cos(a) * r, y, a1.z + Math.sin(a) * r), hd.set(a2.x - vx * L / 70 + Math.cos(a) * 2, y + L, a2.z - vz * L / 70 + Math.sin(a) * 2), rr(0.12, 0.5) * k, 0, 4.2 * k * h, 1.25 * k * h, 0.26 * k * h); }
    for (let i = 0; i < 9; i++) { const A = (i / 9) * 6.283, B = ((i + 1) / 9) * 6.283, R = 4.6; a2.set(a1.x + Math.cos(A) * R + vx * 0.03, a1.y - 11, a1.z + Math.sin(A) * R + vz * 0.03); hd.set(a1.x + Math.cos(B) * R + vx * 0.03, a1.y - 11, a1.z + Math.sin(B) * R + vz * 0.03); fx.line(a2, hd, 0.5 * k, 0.5 * k, 3.4 * k, 1.5 * k, 0.5 * k); hd.set(a1.x + Math.cos(A) * 7.4, a1.y - 3, a1.z + Math.sin(A) * 7.4); fx.line(a2, hd, 0.5 * k, 0, 2.6 * k, 0.9 * k, 0.25 * k); } /* 脚前面那圈激波 */
  };

  /* 三台机体砸地的样子 */
  const slam = () => {
    const x = p.p.x, z = p.p.z, g = c.land;
    G.sfx("slam", null, 1); G.sfx("boom2", null, id === "lan" ? 0.55 : 0.95); G.wave(p.p, 80, 70, 0); fx.ripples && fx.ripples.drop(x, z, 7, -1.1); fx.thud(a1.set(x, 0.2, z), g ? 2.6 : 1.4);
    if (g) { fx.dust(a1.set(x, 0, z), 2.2); fx.debris(a1.set(x, 2, z), 16, 34, 0.8); } else { fx.splash(a1.set(x - fw.x * 7, 0, z - fw.z * 7), 1.9); crown(); }
    if (id === "lan") { /* 澜：一圈冷光贴着地面推出去，电弧往外爬 */
      fx.ball(a1.set(x, 1.5, z), 3, 30, 0.42, [0.16, 0.7, 1.2], 0.3, 0.02); for (let i = 0; i < 3; i++) fx.emit(x, 1.2, z, 0, 0, 0, 0.45 + i * 0.16, 4, 30 + i * 13, 5, 0.6, 2.3, 3.6, { delay: i * 0.07 });
      for (let j = 0; j < 4; j++) G.later(j * 0.07, () => { for (let i = 0; i < 7; i++) { let a = rr(0, 6.283), r = 5; a1.set(x + Math.cos(a) * r, 0.9, z + Math.sin(a) * r); for (let s = 0; s < 6; s++) { a += rr(-0.22, 0.22); r += rr(3, 6); a2.set(x + Math.cos(a) * r, rr(0.4, 2.8), z + Math.sin(a) * r); fx.line(a1, a2, 0.34, 0.26, 1.4, 4.4, 6.4); a1.copy(a2); } } });
    } else if (id === "sui") { /* 燧：地面被烧穿，火墙翻出去，碎石往天上飞 */
      fx.boom(a1.set(x - fw.x * 9, 2, z - fw.z * 9), 1.7, [1.5, 0.4, 0.08], { quiet: true }); fx.debris(a1.set(x, 2, z), 26, 52, 1.3); fx.molten(a1.set(x, 2, z), 44, 70, null, 0.7);
      const n = Math.round(46 * K) + 10; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, v = rr(26, 44); fx.emit(x + Math.cos(a) * 5, 1.4, z + Math.sin(a) * 5, Math.cos(a) * v, rr(3, 13), Math.sin(a) * v, rr(0.5, 0.95), rr(2, 3), rr(5, 7.5), 1, 1.9, 0.48, 0.08, { drag: 2.1, grav: -4 }); }
      G.later(0.2, () => { fx.boom(a1.set(x + sd.x * 13, 1, z + sd.z * 13), 1.3); fx.boom(a1.set(x - sd.x * 12 + fw.x * 6, 1, z - sd.z * 12 + fw.z * 6), 1.5); });
    } else { /* 霆：最重。两圈尘浪，烟柱，热弹壳哗啦啦掉一地 */
      fx.thud(a1.set(x, 0.2, z), 3.4); G.later(0.09, () => fx.thud(a1.set(x, 0.2, z), 2.2)); fx.debris(a1.set(x, 2, z), 20, 30, 1.6); const L = fx.land || [0.75, 0.74, 0.72];
      for (let i = 0; i < 12 + 22 * K; i++) { const a = rr(0, 6.283), v = rr(4, 17); fx.emit(x + Math.cos(a) * 4, 1, z + Math.sin(a) * 4, Math.cos(a) * v, rr(8, 30), Math.sin(a) * v, rr(1.2, 2.2), rr(2, 3), rr(6, 10), 7, L[0] * 0.5, L[1] * 0.5, L[2] * 0.5, { drag: 1.5, grav: 6 }); }
      for (let i = 0; i < 26; i++) G.later(i * 0.022, () => { a2.set(rr(-1, 1), rr(-0.2, 0.4), rr(-1, 1)).normalize(); G.fire.casing(a1.set(p.p.x + rr(-3, 3), 12 + rr(-1, 3), p.p.z + rr(-3, 3)), a2, 0.42, 15); });
    }
    fx.flash(a1.set(x, 5, z), id === "lan" ? [0.5, 1.2, 1.8] : [1.6, 0.75, 0.25], 60, 0.35, 0.9);
  };
  /* 水冠：水墙往外翻，慢动作里悬在半空 */
  const crown = () => { const n = Math.round(130 * K), op = Math.atan2(fw.z * 19 + sd.z * 8, fw.x * 19 + sd.x * 8); for (let i = 0; i < n; i++) { const a = op + 0.85 + Math.random() * 4.583, u = Math.random(), s = 0.75 + Math.random() * 0.5, h = (16 + u * 34) * 1.1, o = (9 + (1 - u) * 15) * 1.1 * s; fx.emit(p.p.x + Math.cos(a) * 10 * s, 1 + u * 2, p.p.z + Math.sin(a) * 10 * s, Math.cos(a) * o, h * s, Math.sin(a) * o, 1.5 + u * 0.9, 0.9 + (1 - u) * 1.2, 1.8 + (1 - u) * 2.8, 3, 1, 1, 1, { grav: 34, drag: 0.35 }); } };

  const hit = () => { landed = true; heat = 0; G.S.dive = 0; p.v.set(0, 0, 0); G.S.boostO = 1; anim.play("touch"); Object.assign(st, { lnd: 0, vdy: 0, dy: -1.6, air: 0.2, mt: 0.02, mw: 1 }); G.shake(id === "lan" ? 1.5 : 2); G.S.spreadO = 1.25; slam(); };
  const slide = () => { const v = (id === "ting" ? 17 : 26) * Math.max(0, 1 - st.mt / 0.75); p.v.set(fw.x * v, 0, fw.z * v); c.plume(v > 2 ? 0.7 : 0); G.S.boostO = v > 1 ? 1 : 0; if (v > 6) for (const s of ["L", "R"]) { rig.bones["foot." + s].getWorldPosition(a1); fx.spray(a1, -fw.x * v * 1.4, -fw.z * v * 1.4, v / 18); if (c.land && Math.random() < 0.6) fx.molten(a1, 3, 26, { x: -fw.x, y: 0.4, z: -fw.z }, 0.3); } };
  const swarm = () => { const T = c.types.filter((t) => FLY.includes(t) && c.models["x" + t]), n = 6; if (!T.length) return; for (let i = 0; i < n; i++) { const w = at(rr(26, 40) + i * 9, (i % 2 ? 1 : -1) * rr(6, 26), 118 - i * 6 + rr(-8, 8)); const f = G.spawn(T[i % T.length], w[0], w[1], w[2], yaw + Math.PI, {}); f.cinY = w[1]; foes.push(f); } };
  const kill = (f) => { if (!f || f.dead || !f.on) return; f.center(a1); fx.boom(a1, 1.7); fx.debris(a1, 7, 40, 0.8); f.gone(); G.sfx("boom", a1, 0.9); };

  const fall = [
    { d: 1.55, in: () => { put(-150, 470); G.S.dive = 1; Object.assign(st, { dv: 1, air: 1, pitch: 1.05, vpitch: 0 }); G.cineSpeed = 0.75; G.sfx("launch", null, 0.7); G.shake(0.5); },
      at: (k) => { p.v.set(fw.x * 34, -70, fw.z * 34); p.body = yaw; c.plume(0.5); heat = sm(k * 3) * (1 - 0.4 * sm((k - 0.7) / 0.3)); G.shake(0.22); const u = lerp(24, 13, sm(k)), v = lerp(11, -7, sm(k)); cam(from(u, v, lerp(-15, 2, sm(k))), from(1, 0, 8), lerp(62, 50, k), lerp(0.34, -0.12, k)); } },
    { d: 1.75, in: () => { put(-72, 178); G.S.dive = 0; st.dv = 0; st.pitch = 0.2; G.cineSpeed = 0.3; G.S.spreadO = 0; swarm(); G.sfx("whoosh", null, 0.9); st.aim = 1; fi = 0; },
      at: (k, t) => { heat = 0; p.v.set(fw.x * 27, -46, fw.z * 27); c.plume(0.55); const F = foes[fi]; if (F && !F.dead && F.on) F.center(hd); else hd.set(...at(70, Math.sin(t * 5) * 18, 6)); a1.copy(p.p).setY(p.p.y + 13); (p.show ||= new V()).copy(hd).sub(a1).normalize(); if (p.show.y < -0.84) p.show.y = -0.84; p.show.normalize();
        for (const f of foes) if (f.on && !f.dead) f.p.y = Math.max(f.p.y, 30); if (foes.length && t > 0.42 + fi * 0.2 && fi < foes.length) kill(foes[fi++]);
        cam(from(lerp(-25, -20, k), lerp(-17, -12, k), lerp(29, 24, k)), from(42, 6, -30), lerp(62, 56, k), lerp(0.12, -0.05, k)); } },
  ];
  const drop = { d: 0.9, in: () => { p.show = null; for (const f of foes) f.on && f.gone(); foes = []; put(-27, 66); G.S.dive = 2; st.flr = 1; G.cineSpeed = 0; G.S.spreadO = 0.9; G.sfx("whoosh", null, 1); }, end: () => landed,
    at: () => { c.plume(p.p.y < 34 && !p.grounded ? 1.3 : 0.2); if (!p.grounded) { p.v.set(fw.x * 21, -80, fw.z * 21); heat = 0.4; } if (p.grounded && !landed) hit(); cam(at(17, 8, 2.3), [p.p.x, Math.max(7.4, p.p.y * 0.8 + 3), p.p.z], 62, 0.09); } };
  const skid = { d: 1.6, end: () => st.mt > (c.short ? 0.95 : 0.72), at: (k, t) => { slide(); if (st.mt > 0.10) once(0.5, () => { G.slow(0.16, c.short ? 0.25 : 0.55); fin.uImpact.value = 1; }); const e = out(t / 1.4); cam([p.p.x + fw.x * lerp(20, 15, e) + sd.x * lerp(9, 6.5, e), lerp(2.2, 3.0, e), p.p.z + fw.z * lerp(20, 15, e) + sd.z * lerp(9, 6.5, e)], [p.p.x + sd.x * 0.8, 7.2, p.p.z + sd.z * 0.8], lerp(60, 52, e), 0.09 - e * 0.05); } };
  const eyes = { d: 0.85, end: () => st.mt > 1.36, at: (k, t) => { slide(); once(1, () => { G.sfx("boot", null, 0.8); G.shake(0.3); fin.uCA.value = 1; }); rig.setGlow(1 + 2.6 * Math.exp(-t * 4.5)); rig.bones.head.getWorldPosition(hd); once(2, () => fx.emit(hd.x + fw.x * 1.8, hd.y + 1.1, hd.z + fw.z * 1.8, 0, 0, 0, 0.2, 1.2, 4.6, 6, ...G.pc(0.9))); const [ef, es, ey] = id === "lan" ? [9.5, -0.6, 2.4] : [11, 4.6, -2.2]; cam([hd.x + fw.x * lerp(ef, ef - 1.6, k) + sd.x * es * lerp(1, 0.7, k), hd.y + ey, hd.z + fw.z * lerp(ef, ef - 1.6, k) + sd.z * es * lerp(1, 0.7, k)], [hd.x, hd.y - 0.4, hd.z], 46, -0.06); } };
  const turn = { d: c.short ? 1.15 : 1.5, in: () => { rig.setGlow(1); c.big(); G.sfx("servo", null, 0.7); G.S.spreadO = 1; }, at: (k) => { slide(); if (st.mt > 1.5) p.aimT = 0.5; const u = sm(k), a = lerp(0.55, 3.0, u), r = lerp(20, 29, u); cam([p.p.x + (fw.x * Math.cos(a) + sd.x * Math.sin(a)) * r, lerp(4.5, 14.5, u), p.p.z + (fw.z * Math.cos(a) + sd.z * Math.sin(a)) * r], [p.p.x + fw.x * 6 * u, lerp(9, 13, u), p.p.z + fw.z * 6 * u], lerp(48, 54, u)); } };
  for (const s of [...fall, drop]) { const f = s.in; s.in = () => { f(); s.at(0, 0); }; } /* 机体换了位置就立刻把镜头也切过去，不留错位的一帧 */
  return { shots: c.short ? [drop, skid, turn] : [...fall, drop, skid, eyes, turn], start: () => { G.draw = () => heat > 0.02 && !landed && sheath(heat); put(c.short ? -27 : -150, c.short ? 66 : 470); }, stop() { p.show = null; G.draw = null; heat = 0; for (const f of foes) f.on && f.gone(); foes = []; p.p.copy(O); p.v.set(0, 0, 0); p.grounded = true; p.body = yaw; anim.stop(); anim.reset(); G.S.boostO = 0; rig.setGlow(1); } };
}
