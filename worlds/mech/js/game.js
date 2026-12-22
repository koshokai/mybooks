/*
 * 战斗：驾驶手感、镜头、武器、敌方弹药、波次与剧情
 */
import * as THREE from "three";
import { WATER_Y, SUN } from "./level.js";
import { MOVES } from "./anim.js";
import { makeFoe, SPECS } from "./foes.js";

const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, ex = (dt, k) => 1 - Math.exp(-dt * k);
const wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const a1 = new V(), a2 = new V(), a3 = new V(), a4 = new V(), UP = new V(0, 1, 0), qa = new THREE.Quaternion(), M = new THREE.Matrix4();
export const ARENA = 205;

/** 碰撞世界：一堆带朝向的盒子 + 一段高架路 */
export function createWorld(cols) {
  const C = cols.map(([x, z, hx, hz, rot, h]) => ({ x, z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), h: h - 0.7, r: Math.hypot(hx, hz) }));
  const DECK = [[-330, -34], [38, 330]], loc = (b, x, z) => { const dx = x - b.x, dz = z - b.z; return [dx * b.c - dz * b.s, dx * b.s + dz * b.c]; };
  return {
    C,
    floor(x, z, y, m = 0) { let f = 0; for (const b of C) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > (b.r + m) ** 2 || b.h > y + 1.6 || b.h < f) continue; const [lx, lz] = loc(b, x, z); if (Math.abs(lx) < b.hx + m && Math.abs(lz) < b.hz + m) f = b.h; } if (y > 23.5 && Math.abs(z - 130) < 10.5) for (const [p, q] of DECK) if (x > p && x < q) f = Math.max(f, 25.75); return f; },
    push(p, r, y = p.y) { let hit = false; for (const b of C) { if (y > b.h - 1.2) continue; const dx = p.x - b.x, dz = p.z - b.z; if (dx * dx + dz * dz > (b.r + r) ** 2) continue; let [lx, lz] = loc(b, p.x, p.z); const cx = clamp(lx, -b.hx, b.hx), cz = clamp(lz, -b.hz, b.hz); let ox = lx - cx, oz = lz - cz, d = Math.hypot(ox, oz); if (d >= r) continue; if (d < 1e-4) { const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz); if (px < pz) { ox = Math.sign(lx) || 1; oz = 0; lx += ox * px; } else { ox = 0; oz = Math.sign(lz) || 1; lz += oz * pz; } d = 0; } else { ox /= d; oz /= d; } lx += ox * (r - d); lz += oz * (r - d); p.x = b.x + lx * b.c + lz * b.s; p.z = b.z - lx * b.s + lz * b.c; hit = true; } return hit; },
    ray(o, d, L) { let best = L; for (const b of C) { const [ox, oz] = loc(b, o.x, o.z), dx = d.x * b.c - d.z * b.s, dz = d.x * b.s + d.z * b.c; let t0 = 0, t1 = best; const sl = (p, q, lo, hi) => { if (Math.abs(q) < 1e-6) { if (p < lo || p > hi) t0 = 1e9; return; } let a = (lo - p) / q, c = (hi - p) / q; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); }; sl(ox, dx, -b.hx, b.hx); sl(oz, dz, -b.hz, b.hz); sl(o.y, d.y, -5, b.h); if (t0 < t1 && t0 < best) best = t0; } return best; },
    under(x, z) { if (Math.abs(z - 130) < 11) for (const [p, q] of DECK) if (x > p && x < q) return true; return false; },
  };
}

export function createGame(E) { // E: scene, camera, fx, rig, anim, hud, audio, input, ripples, models, fin, sun, W
  const { fx, rig, anim, hud, input, fin } = E;
  const pl = { p: new V(0, 0, 0), v: new V(), body: 0, hp: 1000, en: 100, enLock: 0, mag: 32, reload: 0, tide: 0, grounded: true, dash: 0, inv: 0, fireT: 0, combo: 0, comboT: 0, aimT: 0, boost: false, hurtT: 0, stepK: 0, jumpHold: 0, dead: 0, look: new V(0, 0, 1) };
  const cam = { yaw: 0, pitch: -0.06, dist: 27, fov: 56, shake: 0, pos: new V(), look: new V(), fp: false, kick: 0, side: 6.6, roll: 0, mel: 0 };
  const G = {
    pl, cam, fx, scene: E.scene, world: createWorld([]), foes: [], time: 0, ts: 1, hard: 1, mode: "off", target: null, lockOn: true, kills: 0, dmgTaken: 0, dmgDone: 0, maxCombo: 0, hits: 0, hitT: 0, playT: 0, waveN: 0, boss: null, free: false, S: { vx: 0, vz: 0, vy: 0, grounded: true, boost: false, aim: false, aimDir: new V(0, 0, 1), twist: 0, pitch: 0, power: 1 }, sunVis: 1,
  };
  const pool = { jelly: [], crab: [], boss: [] }, timers = [], shots = [], eshots = [], mortars = [], missiles = [], lances = [], waves = [];
  let slow = { k: 1, t: 0 }, atkT = 0, script = null, sunT = 0, stepSide = 0, lastTarget = null, msgT = 0;

  G.later = (t, f) => timers.push({ t, f });
  G.sfx = (n, p, k = 1) => { let g = k, pan = 0; if (p) { const d = a4.copy(p).sub(E.camera.position).length(); g *= 1 / (1 + d * d / 9000); a4.normalize(); const rx = E.camera.matrixWorld.elements; pan = clamp(a4.x * rx[0] + a4.z * rx[2], -1, 1) * 0.6; } E.audio.play(n, g, pan); };
  G.shake = (k, p) => { const d = p ? E.camera.position.distanceTo(p) : 0; cam.shake = Math.min(1.6, Math.max(cam.shake, k / (1 + d * d / 6000))); if (k > 0.5 && navigator.vibrate && E.haptic) navigator.vibrate(Math.min(60, k * 40)); };
  G.slow = (k, t) => { slow.k = k; slow.t = t; };
  G.warn = (s) => hud.warn(s); G.say = (n, s, d) => hud.say(n, s, d);
  G.canAttack = (b) => { if (G.mode !== "play") return false; if (b) return true; if (atkT > 0) return false; atkT = 0.7; return true; };
  G.lead = (o, sp, k = 0.8) => { const t = o.distanceTo(pl.p) / sp; return a3.set(pl.p.x + pl.v.x * t * k, pl.p.y + 10, pl.p.z + pl.v.z * t * k).sub(o).normalize().clone(); };
  G.enemyShot = (p, d, sp, r, dmg, col) => { if (eshots.length < 60) eshots.push({ p: p.clone(), v: d.clone().multiplyScalar(sp), r, dmg, col, t: 0 }); };
  G.mortar = (o, q, T, r, dmg) => { const v = new V((q.x - o.x) / T, (q.y - o.y) / T + 0.5 * 34 * T, (q.z - o.z) / T); mortars.push({ p: o.clone(), v, t: 0, T, q: q.clone(), r, dmg }); fx.marker(a4.set(q.x, 0, q.z), r, T); };
  G.missile = (p, v) => missiles.push({ p, v, t: 0, hp: 1, tr: [] });
  G.wave = (c, max, sp, dmg) => waves.push({ c: c.clone(), r: 4, max, sp, dmg, hit: false });
  G.area = (c, r, dmg, h) => { if (Math.hypot(pl.p.x - c.x, pl.p.z - c.z) < r && pl.p.y < h) G.hurt(dmg, c, 1); };
  G.hurt = (d, from, kb = 0.6) => {
    if (G.mode !== "play" || pl.inv > 0 || pl.dead) return false; d *= G.free ? 0 : 1; pl.hp -= d; G.dmgTaken += d; pl.hurtT = 1; pl.inv = 0.25; G.shake(0.35 + d / 200); fin.uCA.value = 1.2; G.sfx("hurt", null, 0.8); a1.copy(pl.p).sub(from).setY(0).normalize(); pl.v.addScaledVector(a1, 26 * kb); const c = Math.cos(pl.body), s = Math.sin(pl.body); anim.hurt(0.6 + d / 120, a1.x * c - a1.z * s, a1.x * s + a1.z * c); rig.shared.uFlash.value = 0.2; hud.hurtDir(Math.atan2(from.x - pl.p.x, from.z - pl.p.z) - cam.yaw);
    if (pl.hp <= 0) { pl.hp = 0; G.fail(); } else if (pl.hp < 300 && !G.lowSaid) { G.lowSaid = 1; G.say("阿汐", "装甲不到三成了！拉开距离，躲到楼后面去。"); } return true;
  };
  G.beam = (o, e, r, dps) => { // 首领激光：被楼挡住就停在楼上
    a1.copy(e).sub(o); const L = a1.length(); a1.divideScalar(L); const t = G.world.ray(o, a1, L); a2.copy(o).addScaledVector(a1, t); fx.line(o, a2, 1.0, 1.5, 3.2, 0.5, 0.12, 0); fx.line(o, a2, 3.4, 4.2, 0.9, 0.12, 0.03, 0); if (R() < 0.6) fx.emit(o.x, o.y, o.z, 0, 0, 0, 0.1, 6, 7, 0, 5, 1, 0.3); if (t < L - 1) { fx.hit(a2, [4, 1.2, 0.3], 1.3); } else if (R() < 0.8) { a2.copy(o).addScaledVector(a1, 60 + R() * 120); fx.splash(a3.set(a2.x, 0, a2.z), 0.6); }
    a3.set(pl.p.x, pl.p.y + 6, pl.p.z).sub(o); const u = clamp(a3.dot(a1), 0, t); a4.copy(o).addScaledVector(a1, u); if (u < t - 0.5 && Math.hypot(pl.p.x - a4.x, pl.p.z - a4.z) < r + 3 && pl.p.y < a4.y + 1) { if (G.hurt(75, o, 1)) pl.inv = 0.7; }
  };
  G.onKill = (f) => { G.kills++; pl.tide = Math.min(100, pl.tide + (f.type === "crab" ? 22 : 11)); G.score += SPECS[f.type].score; fx.flash(f.w[0], [2.6, 1.3, 0.5], 60, 0.6, 1.4); if (G.target === f) G.target = null; if (!G.foes.some((x) => x.on && !x.dead)) G.slow(0.22, 0.5); };
  G.onPhase = () => { G.say("阿汐", "它把限压阀全打开了！小心双眼的激光！"); E.audio.intensity && E.audio.intensity(1); };
  G.onBreak = (b) => { hud.big("破防", "趁现在，全力输出"); G.slow(0.25, 0.55); fin.uImpact.value = 1; G.sfx("break", null, 1); pl.tide = Math.min(100, pl.tide + 25); };
  G.onBossDown = (b) => E.finisher(b);

  G.spawn = (type, x, y, z, yaw) => { let f = pool[type].find((q) => !q.on); if (!f) { f = makeFoe(G, type, E.models[type]); pool[type].push(f); G.foes.push(f); } f.spawn(x, y, z, yaw); return f; };
  G.warm = () => { for (const t of ["jelly", "crab", "boss"]) { const f = G.spawn(t, 0, -200, 0); f.upd(); } };
  G.clear = () => { for (const f of G.foes) f.gone(); for (const l of [shots, eshots, mortars, missiles, lances, waves, timers]) l.length = 0; G.target = null; G.boss = null; script = null; slow.t = 0; hud.boss(null); };

  const alive = () => G.foes.filter((f) => f.on && !f.dead);
  G.alive = alive;

  // ———— 剧情 / 波次 ————
  function* campaign() {
    G.waveN = 1; hud.goal("第一波 · 哨母", "击落空中的无人机"); G.say("阿汐", "落点确认。这些清淤机失控很多年了，正往灯塔街的避难所去。"); yield 3.2;
    for (let i = 0; i < 4; i++) { const a = pl.body + (i - 1.5) * 0.5; G.spawn("jelly", pl.p.x + Math.sin(a) * 190, 60 + i * 6, pl.p.z + Math.cos(a) * 190); yield 0.5; }
    hud.tut("aim"); G.say("阿汐", "四台哨母，正前方！橙光变亮就是要开火，侧闪就行。"); while (alive().length) yield 0; yield 1.6;
    G.waveN = 2; hud.goal("第二波 · 锈蟹", "躲开红圈，近身用潮刃"); G.say("阿汐", "水下有动静……锈蟹上来了。红圈是它的落弹点。"); hud.tut("melee");
    for (const s of [-1, 1]) { const q = edge(cam.yaw + s * 0.5, 120); const f = G.spawn("crab", q.x, -5, q.z, Math.atan2(pl.p.x - q.x, pl.p.z - q.z)); fx.splash(a1.set(q.x, 0, q.z), 2.4); G.sfx("slam", f.p, 1); yield 0.8; } yield 6; for (let i = 0; i < 2; i++) { G.spawn("jelly", pl.p.x + rr(-150, 150), 80, pl.p.z + rr(-150, 150)); yield 0.6; }
    while (alive().length) yield 0; yield 1.2; pl.hp = Math.min(1000, pl.hp + 350); hud.toast("无人机投送：装甲修复 +35%"); G.sfx("heal", null, 0.8); yield 2.2;
    G.waveN = 3; E.bossIntro(); while (!G.boss || !G.boss.gone_) yield 0;
  }
  function* freeplay() { hud.goal("自由驾驶", "随便飞，随便跳。没有敌人会伤到你"); let n = 0; yield 14; while (true) { while (alive().length > 1) yield 1; const a = R() * 6.28; for (let i = 0; i < 3; i++) { G.spawn("jelly", pl.p.x + Math.sin(a + i * 0.3) * 180, 70, pl.p.z + Math.cos(a + i * 0.3) * 180); yield 0.5; } if (n++ % 2) { const q = edge(cam.yaw, 110); G.spawn("crab", q.x, -5, q.z); fx.splash(a1.set(q.x, 0, q.z), 2.4); } yield 16; } }
  const edge = (yaw, d) => { const q = new V(pl.p.x + Math.sin(yaw) * d, 0, pl.p.z + Math.cos(yaw) * d); const l = Math.hypot(q.x, q.z); if (l > 150) q.multiplyScalar(150 / l); G.world.push(q, 9, 2); return q; }; G.edge = edge;
  G.start = (free) => { G.free = free; G.mode = "play"; Object.assign(pl, { hp: 1000, en: 100, mag: 32, reload: 0, tide: free ? 100 : 20, dead: 0, combo: 0, hurtT: 0 }); G.score = 0; G.kills = G.dmgTaken = G.dmgDone = G.hits = G.maxCombo = G.playT = 0; G.lowSaid = 0; script = { g: free ? freeplay() : campaign(), w: 0 }; hud.tut("move"); };
  G.spawnBoss = () => { const q = edge(cam.yaw, 105); q.set(0, 0, 0).add(a1.set(pl.p.x, 0, pl.p.z).normalize().multiplyScalar(-1)).multiplyScalar(40); if (Math.hypot(q.x - pl.p.x, q.z - pl.p.z) < 90) { a1.set(-pl.p.x, 0, -pl.p.z); if (a1.length() < 1) a1.set(0, 0, 1); a1.normalize(); q.set(pl.p.x + a1.x * 105, 0, pl.p.z + a1.z * 105); } G.world.push(q, 14, 2); const b = G.spawn("boss", q.x, 0, q.z, Math.atan2(pl.p.x - q.x, pl.p.z - q.z)); G.boss = b; b.gone_ = false; return b; };
  G.fail = () => { pl.dead = 0.001; G.slow(0.2, 1.2); fin.uImpact.value = 1; fx.boom(a1.copy(pl.p).setY(pl.p.y + 9), 1.4); G.sfx("boom2", null, 1); E.onFail(); };

  // ———— 主循环 ————
  function player(dt) {
    const I = input, S = G.S, ctl = G.mode === "play" && !pl.dead; const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    const mx = ctl ? I.mx : 0, my = ctl ? I.my : 0, ml = Math.min(1, Math.hypot(mx, my)), fx_ = sy * my - cy * mx, fz_ = cy * my + sy * mx;
    pl.enLock = Math.max(0, pl.enLock - dt); pl.inv = Math.max(0, pl.inv - dt); pl.hurtT = Math.max(0, pl.hurtT - dt * 2); pl.comboT = Math.max(0, pl.comboT - dt); pl.dash = Math.max(0, pl.dash - dt); pl.aimT = Math.max(0, pl.aimT - dt); G.hitT -= dt; if (G.hitT < 0) G.hits = 0;
    const mv = anim.st.move, mvD = mv && MOVES[mv], busy = !!mv && mv !== "tide";
    // 推进
    if (ctl && I.pressed("boost") && pl.en > 8 && !pl.enLock && !busy) { pl.dash = 0.26; pl.inv = Math.max(pl.inv, 0.32); pl.en -= 9; const l = ml > 0.2 ? 1 : 0, dx = l ? fx_ / ml : Math.sin(pl.body), dz = l ? fz_ / ml : Math.cos(pl.body); pl.v.x = dx * 78; pl.v.z = dz * 78; if (!pl.grounded) pl.v.y = Math.max(pl.v.y, 3); G.sfx("dash", null, 0.9); cam.kick = 1; anim.flap(0.5); if (pl.grounded) fx.splash(pl.p, 0.9, a1.set(-dx, 0, -dz)); fx.emit(pl.p.x, pl.p.y + 9, pl.p.z, 0, 0, 0, 0.3, 3, 16, 4, ...pc(1.4)); }
    pl.boost = ctl && I.held("boost") && pl.en > 0 && !pl.enLock && !busy; if (pl.boost) pl.en -= dt * 11;
    const vmax = pl.dash > 0 ? 78 : pl.boost ? 48 : pl.grounded ? 15 : 24, acc = pl.dash > 0 ? 2 : pl.boost ? 3.4 : pl.grounded ? 6.5 : 1.7; let tx = fx_ * vmax, tz = fz_ * vmax; if (pl.boost && ml < 0.2) { tx = Math.sin(pl.body) * vmax; tz = Math.cos(pl.body) * vmax; } if (busy) { tx = tz = 0; }
    const e = ex(dt, busy ? 4 : acc); pl.v.x += (tx - pl.v.x) * e; pl.v.z += (tz - pl.v.z) * e;
    // 跳 / 悬停
    let thr = 0;
    if (ctl && I.pressed("jump") && pl.grounded && !busy) { pl.v.y = 23; pl.grounded = false; pl.jumpHold = 0; G.sfx("jump", null, 0.9); fx.splash(pl.p, 1.3); anim.st.vdy -= 10; }
    if (!pl.grounded) { pl.jumpHold += dt; const hov = ctl && I.held("jump") && pl.en > 0 && !pl.enLock && pl.jumpHold > 0.16; if (hov) { pl.v.y += (Math.max(pl.v.y, 17) - pl.v.y + 40 * (pl.v.y < 17 ? 1 : 0)) * dt * 1.7; pl.en -= dt * 17; thr = 1; } pl.v.y -= (hov ? 10 : pl.boost || pl.dash > 0 ? 14 : mv === "dive" ? 95 : 42) * dt; pl.v.y = Math.max(pl.v.y, -70); if (pl.p.y > 95 && pl.v.y > 0) pl.v.y *= 1 - dt * 5; }
    if (pl.en <= 0 && !pl.enLock) { pl.en = 0; pl.enLock = 1.4; hud.toast("推进剂耗尽，冷却中"); G.sfx("empty", null, 0.7); }
    if (!pl.boost && !thr && pl.dash <= 0) pl.en = Math.min(100, pl.en + dt * (pl.grounded ? 34 : 9));
    // 近战突进
    if (mvD && mvD.lunge && anim.st.mt > mvD.lunge[0] && anim.st.mt < mvD.lunge[1]) { const T = pl.lt; let dx = Math.sin(pl.body), dz = Math.cos(pl.body), sp = 46; if (T && T.on && !T.dead) { a1.copy(T.w[T.spheres.length > 2 ? 1 : 0]).sub(pl.p); const vy = a1.y - 8; a1.y = 0; const d = a1.length(); dx = a1.x / d; dz = a1.z / d; sp = clamp((d - T.r - 6.5) / 0.14, 0, 165); if (!pl.grounded || vy > 7) pl.v.y = lerp(pl.v.y, clamp(vy / 0.16, -90, 90), ex(dt, 22)); if (vy > 7) pl.grounded = false; pl.body += wrap(Math.atan2(dx, dz) - pl.body) * ex(dt, 24); } pl.v.x = dx * sp; pl.v.z = dz * sp; }
    // 位移与碰撞
    pl.p.addScaledVector(pl.v, dt); if (G.world.push(pl.p, 4.2, pl.p.y)) { pl.v.x *= 0.92; pl.v.z *= 0.92; }
    const lim = Math.hypot(pl.p.x, pl.p.z); if (lim > ARENA) { pl.p.x *= ARENA / lim; pl.p.z *= ARENA / lim; if (msgT <= 0) { hud.toast("到达作战区边界"); msgT = 4; } } msgT -= dt;
    for (const f of G.foes) if (f.on && !f.dead && pl.p.y < f.p.y + (f.type === "boss" ? 24 : 6) && pl.p.y + 16 > f.p.y - 4) { const dx = pl.p.x - f.p.x, dz = pl.p.z - f.p.z, d = Math.hypot(dx, dz), m = (f.type === "boss" ? 9 : f.r) + 3.5; if (d < m && d > 0.01) { pl.p.x += (dx / d) * (m - d); pl.p.z += (dz / d) * (m - d); } }
    if (G.world.under(pl.p.x, pl.p.z) && pl.p.y < 23 && pl.p.y + 18.4 > 22.4 && pl.v.y > 0) { pl.v.y = 0; pl.p.y = Math.min(pl.p.y, 4); }
    const fl = G.world.floor(pl.p.x, pl.p.z, pl.p.y, 0.5);
    if (pl.p.y <= fl) { if (!pl.grounded) { const k = clamp(-pl.v.y / 45, 0.15, 1.4); anim.land(k); G.shake(0.35 + k * 0.7); G.sfx("land", null, 0.5 + k * 0.6); fx.onWater = fl < 0.5; fx.splash(pl.p, 0.9 + k * 1.3); fx.onWater = true; cam.kick = -k; if (mv === "dive") { fx.ball(a1.copy(pl.p).setY(fl + 1), 2, 22, 0.35, pc(1.2), 1); area(pl.p, 24, 110); G.sfx("slam", null, 1); } } pl.p.y = fl; pl.v.y = 0; pl.grounded = true; } else if (pl.p.y > fl + 0.6) pl.grounded = false; else if (pl.grounded) pl.p.y = fl;
    // 朝向
    const T = G.target, aiming = pl.aimT > 0; const sp = Math.hypot(pl.v.x, pl.v.z);
    if (!busy) { let want = pl.body; if (aiming) want = Math.atan2(pl.look.x, pl.look.z); else if (ml > 0.15 || pl.boost) want = Math.atan2(pl.v.x, pl.v.z); const mvYaw = aiming && pl.boost && sp > 20 ? want + clamp(wrap(Math.atan2(pl.v.x, pl.v.z) - want), -0.75, 0.75) : want; pl.body += wrap(mvYaw - pl.body) * ex(dt, aiming ? 12 : pl.boost ? 6.5 : 7); }
    // 瞄准方向
    if (T) { T.center(a1); if (T.type === "boss") { let b = 0, bd = 1e9; for (let i = 0; i < 4; i++) { const w = T.spheres[i].weak ? (T.weak > 0.4 ? 0.35 : 3) : 1; const d = w * (40 + E.camera.position.distanceTo(T.w[i])); if (d < bd) { bd = d; b = i; } } a1.copy(T.w[b]); } a2.copy(pl.p).setY(pl.p.y + 13); const d = a1.distanceTo(a2); a1.addScaledVector(T.v, d / 300); pl.look.copy(a1).sub(a2).normalize(); } else pl.look.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch + 0.05), Math.cos(cam.yaw) * Math.cos(cam.pitch)).normalize();
    // 射击
    pl.fireT -= dt; if (pl.reload > 0) { pl.reload -= dt; if (pl.reload <= 0) { pl.mag = 32; G.sfx("reload", null, 0.7); } } if (ctl && I.pressed("reload") && pl.mag < 32 && pl.reload <= 0) pl.reload = 1.3;
    if (ctl && I.held("fire") && !busy) { pl.aimT = 0.9; if (pl.reload <= 0 && pl.fireT <= 0 && anim.st.aim > 0.6) { pl.fireT = 0.125; pl.mag--; if (pl.mag <= 0) { pl.reload = 1.4; G.sfx("empty", null, 0.5); } rig.bones.rifle.localToWorld(a1.set(0, 0.28, 6.2)); a2.copy(pl.look).applyAxisAngle(UP, rr(-1, 1) * 0.004).normalize(); if (T) { a2.copy(pl.look).multiplyScalar(1).normalize(); } shots.push({ p: a1.clone(), v: a2.clone().multiplyScalar(330), t: 0, T }); fx.emit(a1.x, a1.y, a1.z, 0, 0, 0, 0.09, 3.4, 1.4, 6, ...pc(3)); fx.emit(a1.x, a1.y, a1.z, 0, 0, 0, 0.08, 2.4, 1.2, 0, ...pc(2.6)); fx.flash(a1, pc(1.2), 16, 0.09, 0.45); anim.recoil(1); cam.shake = Math.max(cam.shake, 0.07); G.sfx("shot", null, 0.5); } }
    // 近战
    if (ctl && I.pressed("melee")) pl.queue = 0.35; pl.queue = Math.max(0, (pl.queue || 0) - dt);
    if (pl.queue > 0 && (!mv || (mvD.cancel && anim.st.mt > mvD.cancel)) && mv !== "tide") { pl.queue = 0; pl.lt = meleeTarget(); if (pl.lt) { a1.copy(pl.lt.p).sub(pl.p); pl.body = Math.atan2(a1.x, a1.z); } else if (ml > 0.2) pl.body = Math.atan2(fx_, fz_); let n; if (!pl.grounded && pl.p.y > 9 && (!pl.lt || pl.lt.p.y < 8 && pl.lt.type !== "boss")) { n = "dive"; pl.v.y = Math.max(pl.v.y, 6); } else { pl.combo = pl.comboT > 0 ? (pl.combo % 3) + 1 : 1; n = "slash" + pl.combo; } pl.comboT = 1.25; pl.hitSet = new Set(); pl.arc = 0; anim.play(n); fx.bladeClear(); G.sfx(n === "slash3" ? "slash2" : "slash", null, 0.9); pl.aimT = 0; }
    if (mvD && mvD.hit) { const on = anim.st.mt > mvD.hit[0] - 0.04 && anim.st.mt < mvD.hit[1] + 0.05; fx.bladeOn = on; if (on && !pl.arc) { pl.arc = 1; const A = { slash1: [10, 0.22, 13.5, 0.30, 0.10], slash2: [10, -1.35, 14.5, 0.30, 0], slash3: [9.5, -0.16, 18, 0.42, 0.05], dive: [9, -1.5, 16, 0.36, 0.2] }[mv]; fx.arc(pl.p, A[0], pl.body, A[1], A[2], A[3], A[4]); } if (anim.st.mt > mvD.hit[0] && anim.st.mt < mvD.hit[1]) melee(mv); } else fx.bladeOn = false;
    // 潮涌
    if (ctl && I.pressed("tide") && pl.tide >= 100 && !busy && mv !== "tide") { pl.tide = G.free ? 100 : 0; anim.play("tide"); pl.inv = 1.6; G.sfx("tide", null, 1); G.slow(0.35, 0.45); hud.cut(); pl.tideT = 0; pl.tideN = 0; }
    if (mv === "tide") { const t = anim.st.mt; pl.v.x *= 1 - dt * 3; pl.v.z *= 1 - dt * 3; if (!pl.grounded) pl.v.y = Math.max(pl.v.y, -2); if (t > 0.6 && !pl.tideT) { pl.tideT = 1; fx.ball(a1.copy(pl.p).setY(pl.p.y + 11), 4, 34, 0.42, pc(0.9), 0.8, 0.06); fin.uImpact.value = 1; G.shake(1); G.sfx("burst", null, 1); fx.emit(pl.p.x, pl.p.y + 11, pl.p.z, 0, 0, 0, 0.32, 26, 44, 6, ...pc(1.6)); if (pl.grounded) { fx.splash(pl.p, 2.6); fx.ripples && fx.ripples.drop(pl.p.x, pl.p.z, 9, -1.6); } } if (t > 0.62 && pl.tideN < 26 && t > 0.62 + pl.tideN * 0.026) { lance(pl.tideN++); } }
    // 动作状态
    const b = pl.body, sb = Math.sin(b), cb = Math.cos(b); S.vz = pl.v.x * sb + pl.v.z * cb; S.vx = pl.v.x * cb - pl.v.z * sb; S.vy = pl.v.y; S.grounded = pl.grounded; S.boost = (pl.boost || pl.dash > 0 || !!S.boostO) && pl.grounded; S.aim = aiming && !busy; S.aimDir.copy(pl.look); S.twist = S.aim ? clamp(wrap(Math.atan2(pl.look.x, pl.look.z) - b), -1.2, 1.2) : 0; S.pitch = S.aim ? Math.asin(clamp(pl.look.y, -0.9, 0.9)) : 0; S.blade = busy; S.spread = mv === "tide" ? 1.3 : S.spreadO || undefined; S.down = pl.dead ? 1 : 0;
    rig.group.position.copy(pl.p); rig.group.rotation.y = b; anim.update(dt, S); rig.group.updateMatrixWorld(true);
    if (busy) { const bl = rig.bones.blade; fx.bladePush(bl.localToWorld(a1.set(0, 0.4, 0)), bl.localToWorld(a2.set(0, -6.2, 0)), pl.p); }
    G.plumes(dt, clamp((pl.boost ? 1 : 0) + (pl.dash > 0 ? 0.5 : 0) + (busy && mvD.lunge && anim.st.mt > mvD.lunge[0] && anim.st.mt < mvD.lunge[1] ? 1.1 : 0), 0, 1.4), thr);
    if (pl.grounded && fl < 0.5 && sp > 22) { if (R() < dt * 60) { const s = R() < 0.5 ? "L" : "R"; rig.bones["foot." + s].getWorldPosition(a1); fx.spray(a1, -pl.v.x, -pl.v.z, sp / 45); } if (fx.ripples) { fx.ripples.drop(pl.p.x - sb * 1.2, pl.p.z - cb * 1.2, 2.2, -0.34 * Math.min(1.4, sp / 45)); } }
    if (thr && pl.p.y < 16 && fl < 0.5) { if (R() < dt * 50) { const a = R() * 6.28; fx.emit(pl.p.x + Math.cos(a) * 4, WATER_Y + 0.2, pl.p.z + Math.sin(a) * 4, Math.cos(a) * 16, rr(1, 5), Math.sin(a) * 16, 0.7, 0.8, 3, 3, 1, 1, 1, { grav: 8, drag: 2 }); } fx.ripples && R() < 0.5 && fx.ripples.drop(pl.p.x + rr(-3, 3), pl.p.z + rr(-3, 3), 3, -0.3 * (1 - pl.p.y / 16)); }
  }
  const pc = (k) => { const c = rig.glowColor; return [c.r * k + 0.1, c.g * k + 0.1, c.b * k + 0.1]; }; G.pc = pc;
  // 喷口：骨骼、位置、方向、半径、长度、[推进, 上升, 待机] 权重
  const NOZ = []; for (const s of ["L", "R"]) { const x = s === "L" ? 1 : -1; NOZ.push(["chest", [0.55 * x, 12.75, -1.45], [0.16 * x, -1, -0.55], 0.52, 4.6, [1, 1, 0.05]], ["wing." + s, [2.12 * x, 14.32, -2.35], [0.05 * x, -0.8, -0.9], 0.58, 6.4, [1.15, 0.8, 0.0]], ["calf." + s, [1.57 * x, 2.76, -1.3], [0, -0.8, -0.9], 0.55, 3.6, [0.9, 1.1, 0]], ["skirtS." + s, [1.85 * x, 8.46, -0.42], [0.05 * x, -1, -0.35], 0.32, 2.6, [0.6, 1, 0]], ["pauldron." + s, [4.26 * x, 15.32, 0], [x, 0, 0], 0.4, 2.8, [0, 0, 0]]); }
  const nz = NOZ.map(([b, p, d, r, l, w]) => { const rs = rig.rest[b]; const q = new THREE.Quaternion().setFromUnitVectors(UP, new V(...d).normalize()); return { b: rig.bones[b], m: new THREE.Matrix4().compose(new V(p[0] - rs.x, p[1] - rs.y, p[2] - rs.z), q, new V(1, 1, 1)), r, l, w, k: 0, side: b.startsWith("pauldron") ? (p[0] > 0 ? 1 : -1) : 0 }; });
  G.plumes = (dt, push, lift) => { fx.plumeCol.value.copy(rig.glowColor); nz.forEach((n, i) => { let k = n.side ? clamp(-n.side * G.S.vx / 60, 0, 1) * (pl.dash > 0 ? 1.2 : 0) : Math.max(push * n.w[0], lift * n.w[1], n.w[2] * G.S.power); n.k += (k - n.k) * ex(dt, k > n.k ? 26 : 9); if (n.k > 0.02) { M.multiplyMatrices(n.b.matrixWorld, n.m); fx.setPlume(i, M, n.r, n.l * (0.5 + 0.7 * n.k), n.k); } else fx.setPlume(i, M, 0, 0, 0); }); };
  const meleeTarget = () => { let b = null, bs = 1e9; for (const f of alive()) { a1.copy(f.w[0]).sub(pl.p); const d = Math.hypot(a1.x, a1.z) - f.r; if (d > 62 || Math.abs(a1.y - 9) > 52) continue; const s = d + Math.abs(wrap(Math.atan2(a1.x, a1.z) - cam.yaw)) * 22 - (f === G.target ? 18 : 0); if (s < bs) { bs = s; b = f; } } return b; };
  const area = (c, r, d) => { for (const f of alive()) if (Math.hypot(f.p.x - c.x, f.p.z - c.z) < r + f.r && f.p.y < 14) dealt(f, f.damage(d, f.w[0], null, true), f.w[0], true); };
  function dealt(f, d, p, big) { if (!d) return; G.dmgDone += d; G.hits++; G.hitT = 2.2; G.maxCombo = Math.max(G.maxCombo, G.hits); pl.tide = Math.min(100, pl.tide + d * (f.type === "boss" ? 0.030 : 0.045)); hud.damage(p, Math.round(d), big); }
  G.dealt = dealt;
  function melee(mv) {
    const D = { slash1: 88, slash2: 105, slash3: 190, dive: 150 }[mv], bl = rig.bones.blade; bl.localToWorld(a1.set(0, 1, 0)); bl.localToWorld(a2.set(0, -6.4, 0)); a3.copy(pl.p).setY(pl.p.y + 9).addScaledVector(a4.set(Math.sin(pl.body), 0, Math.cos(pl.body)), 7);
    for (const f of alive()) { if (pl.hitSet.has(f)) continue; let i = f.hitSeg(a1, a2, 2.4); if (i < 0) i = f.hitSeg(a3, a3, 5.6); if (i < 0) continue; pl.hitSet.add(f); const s = f.spheres[i], weak = s.weak && f.weak > 0.4, m = weak ? 1.9 : Math.max(0.6, s.mult || 1); const p = new V().copy(f.w[i]).lerp(a3, 0.55), k = mv === "slash3" || mv === "dive"; a4.copy(f.p).sub(pl.p).setY(0).normalize();
      dealt(f, f.damage(D * m * (f.type === "boss" ? 1.25 : 1), p, a4, true), p, true); fx.hit(p, pc(1.3), k ? 2.2 : 1.6, a4); fx.spark(p, 18, 60, [4.5, 2.2, 0.7], a4, 0.6); fx.ball(p, 1, k ? 11 : 7, 0.2, pc(0.8), 0.9); fx.flash(p, pc(1.4), 30, 0.25, 1); G.shake(k ? 0.9 : 0.5); G.slow(0.04, k ? 0.13 : 0.075); fin.uImpact.value = k ? 1 : 0.0; fin.uRadial.value = k ? 1 : 0.6; G.sfx(k ? "cleave2" : "cleave", null, 1); }
    for (const m of missiles) if (m.p.distanceTo(a3) < 9) m.hp = 0;
  }
  const curve = new V();
  function lance(i) { const s = i % 2 ? 1 : -1, w = rig.bones["wing." + (s > 0 ? "L" : "R")]; w.localToWorld(a1.set(s * (0.8 + (i % 7) * 0.5), 0.2 - (i % 5) * 0.4, -0.8)); const A = alive(); let T = null; if (A.length) { A.sort((x, y) => x.p.distanceToSquared(pl.p) - y.p.distanceToSquared(pl.p)); T = A[i % A.length]; } const b = pl.body; a2.set(s * rr(26, 62), rr(18, 62), -rr(12, 46)).applyAxisAngle(UP, b); lances.push({ p: a1.clone(), v: a2.clone(), T, si: T && T.type === "boss" ? (i % 3 === 0 ? 2 : i % 3 === 1 ? 3 : 0) : 0, t: 0, d: rr(0.75, 1.15), tr: [], e: new V(pl.p.x + Math.sin(b + rr(-0.7, 0.7)) * 130, 1, pl.p.z + Math.cos(b + rr(-0.7, 0.7)) * 130) }); if (i % 3 === 0) G.sfx("lance", null, 0.45); }

  function trail(o, w, c, n = 12) { o.tr.unshift(o.p.clone()); if (o.tr.length > n) o.tr.length = n; for (let i = 0; i < o.tr.length - 1; i++) { const k = 1 - i / n; fx.line(o.tr[i], o.tr[i + 1], w * k, w * (k - 1 / n), c[0] * k, c[1] * k, c[2] * k, 0); } }
  function ammo(dt) {
    const w = G.world;
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.t += dt; if (s.T && s.T.on && !s.T.dead && s.t < 0.5) { s.T.center(a1); if (s.T.type !== "boss") { a1.sub(s.p).normalize(); a2.copy(s.v).normalize(); if (a1.dot(a2) > 0.93) { a2.lerp(a1, ex(dt, 14)).normalize(); s.v.copy(a2).multiplyScalar(330); } } } a3.copy(s.p); s.p.addScaledVector(s.v, dt); let end = s.t > 0.9; const d = a4.copy(s.v).normalize();
      for (const f of G.foes) { if (!f.on || f.dead) continue; const h = f.hitSeg(a3, s.p, 0.6); if (h >= 0) { const sp = f.spheres[h], weak = sp.weak && f.weak > 0.4, dm = 15 * (sp.weak ? (weak ? 2.4 : 0.9) : sp.mult || 1); a1.copy(a3).lerp(s.p, f.ht); fx.hit(a1, weak ? [5, 2.6, 0.8] : pc(1.6), weak ? 1.3 : 0.8, a2.copy(d).negate()); dealt(f, f.damage(dm, a1, d), a1, weak); G.sfx("tick", a1, 0.5); end = true; break; } }
      if (!end) for (const m of missiles) if (m.hp > 0 && m.p.distanceTo(s.p) < 6) { m.hp = 0; end = true; }
      if (!end) { const L = a3.distanceTo(s.p), t = w.ray(a3, d, L + 0.1); if (t < L) { a1.copy(a3).addScaledVector(d, t); fx.hit(a1, pc(1.2), 0.7, a2.copy(d).negate()); if (R() < 0.4) fx.emit(a1.x, a1.y, a1.z, 0, 2, 0, 1, 1, 4, 7, 0.6, 0.55, 0.5, {}); end = true; } else if (s.p.y < WATER_Y) { fx.splash(a1.copy(s.p), 0.45); end = true; } }
      if (end) { shots.splice(i, 1); continue; } a1.copy(s.p).addScaledVector(d, -7.5); fx.line(a1, s.p, 0.30, 0.62, ...pc(3.4)); fx.line(a1, s.p, 1.0, 1.7, ...pc(0.5)); }
    for (let i = eshots.length - 1; i >= 0; i--) { const s = eshots[i]; s.t += dt; a3.copy(s.p); s.p.addScaledVector(s.v, dt); let end = s.t > 4.5; a1.copy(pl.p); a1.y = clamp(s.p.y, pl.p.y + 1, pl.p.y + 16); if (s.p.distanceTo(a1) < s.r + 2.6) { if (G.hurt(s.dmg, a3, 0.35)) { fx.hit(s.p, s.col, 1.4); end = true; } else if (pl.dash > 0 && !s.gr) { s.gr = 1; pl.tide = Math.min(100, pl.tide + 4); hud.toast("极限闪避 · 潮涌 +4"); } } if (!end) { a2.copy(s.v).normalize(); const L = a3.distanceTo(s.p); if (w.ray(a3, a2, L + 0.1) < L) { fx.hit(s.p, s.col, 0.9); end = true; } else if (s.p.y < WATER_Y) { fx.splash(s.p, 0.6); end = true; } } if (end) { eshots.splice(i, 1); continue; } const pu = 1 + Math.sin(s.t * 30) * 0.15; a1.copy(s.p).addScaledVector(s.v, -0.03); fx.line(a1, s.p, s.r * 1.0 * pu, s.r * 1.25 * pu, ...s.col); a1.copy(s.p).addScaledVector(s.v, -0.14); fx.line(a1, s.p, 0.1, s.r * 0.9, s.col[0] * 0.35, s.col[1] * 0.35, s.col[2] * 0.35, 0); }
    for (let i = mortars.length - 1; i >= 0; i--) { const m = mortars[i]; m.t += dt; m.v.y -= 34 * dt; m.p.addScaledVector(m.v, dt); a1.copy(m.p).addScaledVector(m.v, -0.05); fx.line(a1, m.p, 0.4, 1.3, 4.5, 1.3, 0.3); if (R() < dt * 30) fx.emit(m.p.x, m.p.y, m.p.z, 0, 0, 0, 0.8, 0.7, 2, 7, 0.4, 0.36, 0.36); if (m.t >= m.T) { mortars.splice(i, 1); a1.set(m.q.x, 1.5, m.q.z); fx.boom(a1, 1.25); G.sfx("boom", a1, 0.9); G.shake(0.5, a1); G.area(a1, m.r, m.dmg, 9); } }
    for (let i = missiles.length - 1; i >= 0; i--) { const m = missiles[i]; m.t += dt; if (m.t > 0.55) { a1.set(pl.p.x, pl.p.y + 8, pl.p.z).sub(m.p); const d = a1.length(); a1.normalize(); a2.copy(m.v).normalize(); const turn = 2.3 * dt, an = a2.angleTo(a1); if (an > 0.001 && m.t < 5) { a3.crossVectors(a2, a1).normalize(); a2.applyAxisAngle(a3, Math.min(turn, an)); } const sp = Math.min(74, m.v.length() + 60 * dt); m.v.copy(a2).multiplyScalar(sp); if (d < 5) { if (G.hurt(42, m.p, 0.3)) m.hp = 0; } } else m.v.y -= 10 * dt; m.p.addScaledVector(m.v, dt); trail(m, 0.75, [2.4, 1.1, 0.4], 9); fx.line(m.p, a1.copy(m.p).addScaledVector(m.v, 0.02), 0.7, 0.7, 4, 2, 0.8); if (R() < dt * 26) fx.emit(m.p.x, m.p.y, m.p.z, 0, 0, 0, 1.1, 0.7, 2.4, 7, 0.75, 0.66, 0.66); a2.copy(m.v).normalize(); if (m.p.y < WATER_Y || m.t > 7.5 || m.hp <= 0 || w.ray(m.p, a2, 3) < 2.5) { missiles.splice(i, 1); fx.boom(m.p, 0.62); G.sfx("boom", m.p, 0.45); G.area(m.p, 6, 24, m.p.y + 10); } }
    for (let i = lances.length - 1; i >= 0; i--) { const l = lances[i]; l.t += dt; const u = l.t / l.d; const tg = l.T && l.T.on && !l.T.dead ? l.T.w[Math.min(l.si, l.T.w.length - 1)] : l.e; a1.copy(tg).sub(l.p); const rem = Math.max(0.02, l.d - l.t); // 弹道：先散开，再收束
      a2.copy(a1).multiplyScalar(1 / rem); l.v.lerp(a2, ex(dt, 2 + 16 * u * u)); l.p.addScaledVector(l.v, dt); trail(l, 0.95, pc(2.1), 14); fx.line(l.p, a2.copy(l.p).addScaledVector(l.v, 0.012), 0.9, 0.9, ...pc(4)); if (u >= 1 || a1.length() < 4) { lances.splice(i, 1); fx.hit(l.p, pc(2.2), 1.8); fx.ball(l.p, 1, 7, 0.25, pc(1.4), 1); G.sfx("lhit", l.p, 0.6); G.shake(0.22, l.p); if (l.T && l.T.on && !l.T.dead) { const k = l.T.type === "boss" && l.T.weak > 0.4 && l.si > 1 ? 1.8 : 1; dealt(l.T, l.T.damage((l.T.type === "boss" ? 34 : 46) * k, l.p, null, true), l.p, true); } else fx.splash(l.p, 1.0); } }
    for (let i = waves.length - 1; i >= 0; i--) { const q = waves[i]; const o = q.r; q.r += q.sp * dt; const n = 14; for (let j = 0; j < 3; j++) { const a = R() * 6.28; fx.emit(q.c.x + Math.cos(a) * q.r, WATER_Y, q.c.z + Math.sin(a) * q.r, Math.cos(a) * q.sp * 0.6, rr(8, 14), Math.sin(a) * q.sp * 0.6, 0.6, 1.2, 3.4, 3, 1, 1, 1, { grav: 26 }); } if (fx.ripples) for (let j = 0; j < 2; j++) { const a = R() * 6.28; fx.ripples.drop(q.c.x + Math.cos(a) * q.r, q.c.z + Math.sin(a) * q.r, 3, -0.4); } if (!q.vis) { q.vis = 1; fx.emit(q.c.x, WATER_Y + 0.25, q.c.z, 0, 0, 0, (q.max - 4) / q.sp * 1.25, 6, q.max * 1.12, 5, 2.4, 1.6, 1.2); } const d = Math.hypot(pl.p.x - q.c.x, pl.p.z - q.c.z); if (!q.hit && d > o - 3 && d < q.r + 3 && pl.p.y < 4 && q.dmg) { q.hit = true; G.hurt(q.dmg, q.c, 0.8); } if (q.r > q.max) waves.splice(i, 1); }
  }
  function targeting() { // 准星附近最合适的目标
    let b = null, bs = 1e9; const A = alive(); if (input.pressed("lock") && G.mode === "play") { G.lockOn = !G.lockOn; hud.lock(G.lockOn); hud.toast(G.lockOn ? "锁定辅助：开" : "锁定辅助：关"); }
    for (const f of A) { a1.copy(f.w[0]).sub(pl.p); const d = a1.length(); if (d > 260) continue; const an = Math.abs(wrap(Math.atan2(a1.x, a1.z) - cam.yaw)); if (an > (G.lockOn ? 1.25 : 0.55)) continue; let s = d * 0.5 + an * 90 - (f === G.target ? 26 : 0); if (f.type === "boss") s += 20; if (s < bs) { bs = s; b = f; } } if (!b && G.lockOn && A.length && input.idle > 0.6) { A.sort((x, y) => x.p.distanceToSquared(pl.p) - y.p.distanceToSquared(pl.p)); b = A[0]; } G.target = b; if (b !== lastTarget) { lastTarget = b; if (b) G.sfx("lock", null, 0.35); }
  }
  G.camera = (dt, C) => { // 第三人称 / 驾驶舱
    const port = C.aspect < 1, T = G.target;
    cam.yaw = wrap(cam.yaw - input.lx); cam.pitch = clamp(cam.pitch - input.ly, -0.75, 0.62); input.lx = input.ly = 0;
    if (G.lockOn && T && G.mode === "play" && input.idle > 0.25) { T.center(a1); a2.copy(pl.p).setY(pl.p.y + 12); a1.sub(a2); const d = Math.hypot(a1.x, a1.z); if (d > 6) { const k = ex(dt, clamp((input.idle - 0.25) * 4, 0, 1) * 3.6); cam.yaw += wrap(Math.atan2(a1.x, a1.z) + cam.mel * (cam.fp ? 0 : 0.5) - cam.yaw) * k; cam.pitch += (clamp(Math.atan2(a1.y, d) * 0.72 - 0.06 - cam.mel * 0.08, -0.6, 0.55) - cam.pitch) * k; } }
    const sp = Math.hypot(pl.v.x, pl.v.z), bo = clamp((sp - 20) / 45, 0, 1); cam.kick *= Math.exp(-dt * 5); const near = T ? clamp(1.35 - T.p.distanceTo(pl.p) / 60, 0, 1) * (T.type === "boss" ? 1 : 0.4) : 0;
    cam.fp_ = (cam.fp_ || 0) + ((cam.fp ? 1 : 0) - (cam.fp_ || 0)) * ex(dt, 9);
    const dist = (port ? 34 : 26) + bo * 4.5 + near * (port ? 14 : 12) + cam.kick * 3; cam.dist += (dist - cam.dist) * ex(dt, 4); const f0 = (port ? 66 : 54) + bo * 13 + Math.max(0, cam.kick) * 8; cam.fov += (f0 - cam.fov) * ex(dt, 6);
    a1.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)); a2.set(-Math.cos(cam.yaw), 0, Math.sin(cam.yaw));
    const near2 = T && G.mode === "play" && T.p.distanceTo(pl.p) < 46 && T.p.y < pl.p.y + 14 ? 1 : 0; cam.mel += (near2 - cam.mel) * ex(dt, 2.6); const h = (port ? 16 : 12.6) + near * 3 + cam.mel * 2.4; a3.set(pl.p.x, pl.p.y + h, pl.p.z).addScaledVector(a2, (port ? 2.6 : cam.side) + cam.mel * (port ? 1 : 2)); cam.tp = cam.tp || a3.clone(); cam.tp.x = a3.x; cam.tp.z = a3.z; cam.tp.y += (a3.y - cam.tp.y) * ex(dt, 11); a3.y = cam.tp.y;
    a4.copy(a1).negate(); let D = G.world.ray(a3, a4, cam.dist + 2) - 2; D = clamp(D, 5, cam.dist); cam.d2 = cam.d2 === undefined ? D : D < cam.d2 ? D : cam.d2 + (D - cam.d2) * ex(dt, 4); C.position.copy(a3).addScaledVector(a4, cam.d2); C.position.y = Math.max(C.position.y, WATER_Y + 1.6);
    const lr = clamp(-(pl.v.x * a2.x + pl.v.z * a2.z) * 0.0011, -0.07, 0.07); cam.roll += (lr - cam.roll) * ex(dt, 4);
    if (cam.fp_ > 0.02) { const hb = rig.bones.chest; hb.localToWorld(qv.set(0, 3.0, 2.6)); const u = sm(cam.fp_); C.position.lerp(qv, u); }
    a2.copy(C.position).add(a1); C.up.set(0, 1, 0); C.lookAt(a2); C.rotateZ(cam.roll * (cam.fp ? 1.6 : 1)); C.fov = lerp(cam.fov, port ? 84 : 68, cam.fp_); G.applyShake(dt, C); C.updateProjectionMatrix();
  };
  const qv = new V();
  G.applyShake = (dt, C) => { cam.shake *= Math.exp(-dt * 5.2); const s = cam.shake * cam.shake * 1.1 + cam.shake * 0.25, t = G.time * 31; if (s > 0.002) { C.rotateX(Math.sin(t * 1.1) * s * 0.022); C.rotateY(Math.sin(t * 0.93 + 2) * s * 0.022); C.rotateZ(Math.sin(t * 1.27 + 4) * s * 0.026); C.position.y += Math.sin(t * 1.4) * s * 0.35; C.position.x += Math.sin(t * 1.17 + 1) * s * 0.3; } };
  anim.cb.step = (s, w) => { rig.bones["foot." + s].getWorldPosition(a1); G.sfx("step", null, 0.55 * w); cam.shake = Math.max(cam.shake, 0.16 * w); if (pl.p.y < 0.5 && fx.onWater) { fx.splash(a1, 0.42); } else fx.dust(a1, 0.4); };

  G.update = (raw) => {
    if (slow.t > 0) { slow.t -= raw; if (slow.t <= 0) slow.k = 1; } G.ts += ((slow.t > 0 ? slow.k : 1) - G.ts) * (slow.t > 0 ? 1 : ex(raw, 12)); const dt = raw * G.ts; G.dt = dt; G.time += dt; fx.lineReset(); atkT -= dt;
    for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) { const f = timers[i].f; timers.splice(i, 1); f(); }
    if (G.mode === "play") { G.playT += dt; targeting(); if (script) { script.w -= dt; if (script.w <= 0) { const r = script.g.next(); if (r.done) script = null; else script && (script.w = r.value); } } if (input.pressed("view")) { cam.fp = !cam.fp; hud.view(cam.fp); G.sfx("ui", null, 0.6); } }
    player(dt); for (const f of G.foes) if (f.on) f.update(dt); ammo(dt);
    // 特效参数回落
    const sp = Math.hypot(pl.v.x, pl.v.z); fin.uSpeed.value += ((G.mode === "play" ? clamp((sp - 30) / 40, 0, 1) : G.cineSpeed || 0) - fin.uSpeed.value) * ex(raw, 8); fin.uRadial.value = Math.max(fin.uRadial.value * Math.exp(-raw * 6), clamp((sp - 34) / 60, 0, 0.55) * (G.mode === "play" ? 1 : 0), (G.cineSpeed || 0) * 0.7); fin.uImpact.value = fin.uImpact.value > 0.5 ? fin.uImpact.value - raw * 7 : 0; fin.uCA.value *= Math.exp(-raw * 5); fin.uHurt.value = Math.max(pl.hurtT * 0.9, pl.hp < 300 && G.mode === "play" ? 0.28 + Math.sin(G.time * 5) * 0.12 : 0); rig.shared.uFlash.value *= Math.exp(-raw * 14);
    sunT -= raw; if (sunT <= 0) { sunT = 0.12; a1.copy(pl.p).setY(pl.p.y + 11); G.sunRaw = G.world.ray(a1, SUN, 260) < 259 ? 0.12 : 1; } G.sunVis += ((G.sunRaw ?? 1) - G.sunVis) * ex(raw, 5);
    fx.update(dt, G.time);
  };
  return G;
}
