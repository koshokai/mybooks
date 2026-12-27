/*
 * 补给箱：每处废弃设施旁边放一只。远处看得见光柱，走近（或者飞低）就打开，出金币、修装甲，偶尔出装备。
 * 一趟任务里每只只开一次；从检查点重来，开过的不会再长出来。
 */
import * as THREE from "three";
import * as gear from "./gear.js";
const V = THREE.Vector3, PI = Math.PI, R = Math.random, MAX = 7;
/** 线框箱子（自由漫游也用它） */
export const crate = (fx, q, t) => { const s = 5, y = q.y + 2 + Math.sin(t * 2) * 0.5, a = t * 0.5, c = [2.6, 1.4, 0.4], pt = (i, h) => { const b = a + (i * PI) / 2; return new V(q.x + Math.cos(b) * s, y + h, q.z + Math.sin(b) * s); }; for (let i = 0; i < 4; i++) { fx.line(pt(i, 0), pt(i + 1, 0), 0.5, 0.5, ...c); fx.line(pt(i, 7), pt(i + 1, 7), 0.5, 0.5, ...c); fx.line(pt(i, 0), pt(i, 7), 0.5, 0.5, ...c); fx.line(pt(i, 0), pt(i + 1, 7), 0.3, 0.3, ...c); } };

export function createCaches(G, { fx, K }) {
  let L = [], key = "", t = 0; const A = new V(), B = new V(), M = [];
  return {
    get list() { return L; },
    /** outs 场上的设施；k 这一趟的编号，编号没变就保留开过的 */
    begin(outs, k, fresh) {
      t = 0; M.length = 0; G.cmarks = M; if (!outs || !k) { L = []; key = ""; return; } if (k === key && !fresh) return; key = k; L = [];
      const far = outs.filter((o) => Math.hypot(o.x, o.z) > 460), near = outs.filter((o) => Math.hypot(o.x, o.z) <= 460), pick = [...near.slice(0, 2), ...far.filter((_, i) => i % 2 === 0)].slice(0, MAX);
      pick.forEach((o, i) => { const a0 = Math.atan2(-o.x, -o.z); for (let j = 0; j < 24; j++) { const a = a0 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.27, d = o.r * 0.55 + 10 + (j >> 3) * 14, x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; if (Math.hypot(x, z) > G.R - 30) continue; A.set(x, 0, z); if (G.world.push(A, 8, 1)) continue; L.push({ x, z, y: 3, label: "补给箱", st: 0, loot: i % 2 === 0, out: o }); return; } });
    },
    tick(dt) {
      if (!L.length || G.mode !== "play") return; t += dt; const p = G.pl.p, u = 0.7 + Math.sin(t * 4) * 0.3; let best = null, bd = 520;
      for (const q of L) { if (q.st) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 900) { A.set(q.x, 3, q.z); B.set(q.x, 190, q.z); const f = Math.min(1, d / 120); fx.line(A, B, 3, 0.7, 0.7 * u * f, 0.38 * u * f, 0.12 * u * f, 0); } if (d < 260) crate(fx, q, t); if (d < bd) { bd = d; best = q; }
        if (d < (G.J.on ? 34 : 22) && p.y < 52) { q.st = 1; A.set(q.x, 9, q.z); G.heat.coins(A, 5, 6 * (3 + G.loot.lv)); if (q.loot && R() < 0.55) G.loot.drop(A, gear.roll(G.loot.lv, 1, 0)); K.heal(0.18, "补给箱：装甲修复"); G.pl.tide = Math.min(100, G.pl.tide + 12); fx.ball(A, 2, 30, 0.4, [2.2, 1.2, 0.4], 0.9, 0.05); G.sfx("unlock", null, 0.7); } }
      M.length = 0; if (best && !G.marks && G.heavy().length < 3) M.push(best);
    },
  };
}
