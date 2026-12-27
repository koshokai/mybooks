/*
 * 掉落：金币光点 + 装备光柱（颜色 = 品质），走近自动吸过来；任务结束没捡的也算你的
 */
import * as THREE from "three";
import * as gear from "./gear.js"; import { see, LAND } from "./dex.js"; import { t as tr } from "./i18n.js"; import { SIG } from "./boss.js";
const V = THREE.Vector3, R = Math.random, rr = (a, b) => a + (b - a) * R(), a1 = new V(), a2 = new V(), ex = (dt, k) => 1 - Math.exp(-dt * k);
// 类型: [金币, 掉装备概率, 件数, 保底品质]
const TB = { gnat: [2, 0.007], jelly: [14, 0.10], urchin: [8, 0.05], crab: [30, 0.2], ray: [28, 0.18], limu: [52, 0.32], blade: [34, 0.22], shield: [46, 0.28], gunner: [34, 0.22], yi: [9, 0.05], ding: [10, 0.05], chui: [32, 0.2], pylon: [60, 0.34], wing: [36, 0.2], rival: [280, 1, 2, 1], boss: [500, 1, 3, 1], eel: [650, 1, 3, 1], maw: [1000, 1, 4, 2] };
export function createLoot(G, { fx, hud, snd }) {
  const drops = []; const K = {
    gold: 0, items: [], broke: { parts: 0, sl: 0, se: 0 }, lv: 1, luck: 1, sig: null, deep: false, miss: null, /* sig：这一关的首领守着哪一件；miss：打倒了但没掉 */ sigd: 0,
    reset() { drops.length = 0; K.gold = 0; K.items = []; K.broke = { parts: 0, sl: 0, se: 0 }; K.miss = null; K.sigd = 0; },
    coin(n) { n = Math.max(1, Math.round(n)); K.gold += n; gear.addGold(n); hud.gold && hud.gold(K.gold); },
    kill(f) {
      if (see(f.type)) hud.toast(tr("图鉴") + " · " + tr(LAND[f.type].name) + "　" + tr(LAND[f.type].tip), 4); if (gear.LEARN[f.type] && gear.teach(gear.LEARN[f.type])) { const q = [...gear.PODS, ...gear.MODS].find((x) => x.id === gear.LEARN[f.type]); G.later(4.2, () => { hud.toast(tr("学会了") + "「" + tr(q.name) + "」　" + tr("回机库可以装上"), 3.4); G.sfx(snd("unlock", "parry"), null, 0.7); }); } if (G.free || !f.w[0]) return; const t = TB[f.type] || [10, 0.08], el = f.elite ? 2 : 1, n = t[0] * el * (1 + K.lv * 0.12) * G.U.goldK * rr(0.85, 1.2), k = f.light ? 1 : Math.min(8, 2 + Math.floor(t[0] / 14)); G.heat.coins(f.w[0], k, n / k);
      for (let i = 0; i < (t[2] || 1); i++) if (R() < t[1] * el * (f.light ? 1 : K.luck)) K.drop(f.w[0], gear.roll(K.lv, K.luck, i ? Math.min(1, t[3] || 0) : t[3] || 0));
      if (K.sig && !K.sigd && f.type === SIG[K.sig].ft && (f.sig || !["crab", "rival"].includes(f.type))) { K.sigd = 1; const it = gear.rollSig(K.sig, K.lv, K.deep); if (it) K.drop(f.w[0], it); else K.miss = K.sig; }
    },
    drop(p, it) { const v = new V(rr(-1, 1), 0, rr(-1, 1)).normalize().multiplyScalar(rr(6, 16)); drops.push({ p: p.clone(), v: v.setY(20), it, t: 0 }); const c = gear.rgbOf(it); fx.ball(p, 1, 10 + it.r * 5, 0.4, c, 0.9, 0.06); if (it.x) fx.ball(p, 2, 34, 0.7, c, 0.8, 0.08); if (it.r > 1) { G.sfx(snd("unlock", "parry"), null, 0.6); G.slow(0.35, 0.35); } },
    pick(d) { const r = gear.take(d.it), c = gear.rgbOf(d.it); K.items.push(d.it); if (r.broke) for (const k in r.broke) K.broke[k] += r.broke[k]; hud.loot && hud.loot(d.it, r); G.sfx(d.it.r > 1 ? snd("unlock", "heal") : snd("card", "heal"), null, 0.7); fx.ball(a1.set(G.pl.p.x, G.pl.p.y + 9, G.pl.p.z), 2, 9, 0.22, [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3], 0.35, 0.06); if (r.on) G.regear && G.regear(); },
    flush() { for (const d of drops.splice(0)) K.pick(d); },
    list: drops,
    update(dt) {
      const P = G.pl; for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t += dt; const c = gear.rgbOf(d.it), h = d.it.x ? 120 : 26 + d.it.r * 26; a1.set(P.p.x, P.p.y + 9, P.p.z); const D = a1.distanceTo(d.p), mag = d.t > 0.8 && (D < 60 || (d.t > 2.4 && D < 420) || d.t > 14);
        if (mag) { a1.sub(d.p).multiplyScalar((70 + d.t * 60) / Math.max(1, D)); if (P.jet) a1.add(P.v); d.v.lerp(a1, ex(dt, 5)); } else { const fl = G.world.floor(d.p.x, d.p.z, d.p.y, 1) + 4 + Math.sin(d.t * 3) * 0.6; d.v.x *= 1 - dt * 2; d.v.z *= 1 - dt * 2; d.v.y -= 40 * dt; if (d.p.y < fl) { d.p.y = fl; d.v.y = 0; } } d.p.addScaledVector(d.v, dt);
        const pu = 0.75 + Math.sin(d.t * 6) * 0.25; fx.line(d.p, a2.set(d.p.x, d.p.y + h, d.p.z), 1.6 + d.it.r * 0.5, 0.1, c[0] * 0.8 * pu, c[1] * 0.8 * pu, c[2] * 0.8 * pu, 0); const s = 1.6 + d.it.r * 0.35, A = d.t * 3; for (let j = 0; j < 4; j++) { const q = A + (j * Math.PI) / 2, q2 = q + Math.PI / 2; a1.set(d.p.x + Math.cos(q) * s, d.p.y, d.p.z + Math.sin(q) * s); a2.set(d.p.x + Math.cos(q2) * s, d.p.y, d.p.z + Math.sin(q2) * s); fx.line(a1, a2, 0.3, 0.3, ...c); a2.set(d.p.x, d.p.y + s * 1.7, d.p.z); fx.line(a1, a2, 0.3, 0.3, ...c); a2.y = d.p.y - s * 1.7; fx.line(a1, a2, 0.3, 0.3, ...c); } if (R() < dt * (4 + d.it.r * 6)) fx.emit(d.p.x + rr(-2, 2), d.p.y + rr(0, h * 0.4), d.p.z + rr(-2, 2), 0, 6, 0, 0.6, 0.9, 0.2, 6, ...c);
        if (D < 9 || (mag && D < 14)) { drops.splice(i, 1); K.pick(d); } }
    },
  };
  return K;
}
