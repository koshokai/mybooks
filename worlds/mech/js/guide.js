/*
 * 找路：一张粗格子地图（十二米一格，走到哪算到哪），两个用处——
 *  1. 敌人追人：从玩家脚下往外铺一圈“最近怎么走”，街巷里也绕得过来，不会顶着墙原地踏步；
 *  2. 给玩家引路：地面上一串往前流动的箭头，沿着真正走得通的路指向目标。
 */
import * as THREE from "three";
const V = THREE.Vector3, S = 12, N = 152, O = (N * S) / 2, H = 20, W = H * 2 + 1;
export function createGuide(G, fx) {
  let world = null, free = new Int8Array(N * N); const q = new V(), t1 = new V(), t2 = new V(), o = new V(), dir = new V();
  const ci = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + O) / S))), pt = (i) => i * S - O + S / 2, sync = () => { if (world !== G.world) { world = G.world; free = new Int8Array(N * N); fd = null; path = null; find = null; } };
  const ok = (i, j) => { if (i < 0 || j < 0 || i >= N || j >= N) return false; const k = i * N + j; if (free[k]) return free[k] > 0; const keep = world.dyn; world.dyn = []; q.set(pt(i), 0, pt(j)); const hit = world.push(q, 6.5, 2); world.dyn = keep; free[k] = hit ? -1 : 1; return !hit; };
  /** 直着走得过去吗 */
  const see = (x, z, X, Z, y = 5) => { const dx = X - x, dz = Z - z, l = Math.hypot(dx, dz); if (l < 1) return true; o.set(x, y, z); dir.set(dx / l, 0, dz / l); return world.ray(o, dir, l) > l - 1; };
  // ———— 敌人追人用的流向图 ————
  let fd = null, fi = 0, fj = 0, ft = -9; const dist = new Int16Array(W * W), que = new Int32Array(W * W), D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const flow = () => { const i0 = ci(G.pl.p.x), j0 = ci(G.pl.p.z); if (fd && G.time - ft < 0.35 && G.time >= ft || (fd && i0 === fi && j0 === fj)) return; ft = G.time; fi = i0; fj = j0; fd = dist; dist.fill(-1); let a = 0, b = 0; dist[H * W + H] = 0; que[b++] = H * W + H; while (a < b) { const k = que[a++], i = Math.floor(k / W), j = k % W, d = dist[k]; for (let n = 0; n < 4; n++) { const u = i + D8[n][0], v = j + D8[n][1]; if (u < 0 || v < 0 || u >= W || v >= W) continue; const m = u * W + v; if (dist[m] >= 0 || !ok(u - H + i0, v - H + j0)) continue; dist[m] = d + 1; que[b++] = m; } } };
  /** 从 (x, z) 追玩家该往哪边走；out = [ux, uz]。直着能到就直着去 */
  function chase(f, out) {
    sync(); const P = G.pl.p, x = f.p.x, z = f.p.z, dx = P.x - x, dz = P.z - z, d = Math.hypot(dx, dz) || 1; out[0] = dx / d; out[1] = dz / d; if (G.pl.asset || d < 20 || f.p.y > 24) return out;
    if (!(G.time < f._nt) || f._nt > G.time + 1) { f._nt = G.time + 0.18 + Math.random() * 0.1; f._nd = 0; if (!see(x, z, P.x, P.z, f.p.y + 5)) { flow(); const i = ci(x) - fi + H, j = ci(z) - fj + H; if (i >= 0 && j >= 0 && i < W && j < W) { let b = dist[i * W + j], bi = -1; if (b < 0) b = 9999; for (let n = 0; n < 8; n++) { const u = i + D8[n][0], v = j + D8[n][1]; if (u < 0 || v < 0 || u >= W || v >= W) continue; const m = dist[u * W + v]; if (m < 0 || m >= b) continue; if (n > 3 && (dist[u * W + j] < 0 || dist[i * W + v] < 0)) continue; b = m; bi = n; } if (bi >= 0) { const X = pt(ci(x) + D8[bi][0]) - x, Z = pt(ci(z) + D8[bi][1]) - z, l = Math.hypot(X, Z) || 1; f._nd = 1; f._nx = X / l; f._nz = Z / l; } } } }
    if (f._nd) { out[0] = f._nx; out[1] = f._nz; } return out;
  }
  // ———— 给玩家引路 ————
  let path = null, find = null, want = null, at = -9, flowT = 0, show = 0, head = 0;
  /** A*：一帧只走一小段，不卡 */
  function* solve(ax, az, bx, bz) {
    const g = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), hp = [], push = (f, k) => { let i = hp.length; hp.push([f, k]); while (i) { const p = (i - 1) >> 1; if (hp[p][0] <= hp[i][0]) break; [hp[p], hp[i]] = [hp[i], hp[p]]; i = p; } }, pop = () => { const r = hp[0], l = hp.pop(); if (hp.length) { hp[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= hp.length) break; if (c + 1 < hp.length && hp[c + 1][0] < hp[c][0]) c++; if (hp[i][0] <= hp[c][0]) break; [hp[i], hp[c]] = [hp[c], hp[i]]; i = c; } } return r; };
    const si = ci(ax), sj = ci(az), ti = ci(bx), tj = ci(bz), s = si * N + sj, t = ti * N + tj, h = (i, j) => Math.hypot(i - ti, j - tj); g[s] = 0; push(h(si, sj), s); let n = 0, best = s, bh = h(si, sj);
    while (hp.length) { const [, k] = pop(), i = Math.floor(k / N), j = k % N; if (k === t) { best = t; break; } const hh = h(i, j); if (hh < bh) { bh = hh; best = k; } if (++n % 260 === 0) yield; if (n > 9000) break; for (let m = 0; m < 8; m++) { const u = i + D8[m][0], v = j + D8[m][1], K = u * N + v; if (K !== t && !ok(u, v)) continue; if (m > 3 && (!ok(u, j) || !ok(i, v))) continue; const c = g[k] + (m > 3 ? 1.414 : 1); if (c < g[K] - 1e-4) { g[K] = c; from[K] = k; push(c + h(u, v) * 1.02, K); } } }
    const L = []; for (let k = best; k >= 0; k = from[k]) L.push([pt(Math.floor(k / N)), pt(k % N)]); L.reverse(); if (L.length) { L[0] = [ax, az]; if (best === t) L[L.length - 1] = [bx, bz]; } yield;
    const R = [L[0]]; let i = 0; while (i < L.length - 1) { let j = Math.min(L.length - 1, i + 14); while (j > i + 1 && !(see(L[i][0], L[i][1], L[j][0], L[j][1]) && wide(L[i], L[j]))) j--; R.push(L[j]); i = j; } return R;
  }
  const wide = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 8); for (let i = 1; i < n; i++) if (!ok(ci(a[0] + ((b[0] - a[0]) * i) / n), ci(a[1] + ((b[1] - a[1]) * i) / n))) return false; return true; };
  /** 离路线有多远、走到第几段 */
  const along = (x, z) => { let bd = 1e9, bi = 0, bu = 0; for (let i = 0; i < path.length - 1; i++) { const [ax, az] = path[i], [bx, bz] = path[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(ax + dx * u - x, az + dz * u - z); if (d < bd) { bd = d; bi = i; bu = u; } } return [bd, bi, bu]; };
  function update(dt) {
    sync(); const w = G.mode === "play" && !G.school ? G.way : null, pl = G.pl, P = pl.p; flowT += dt; const D = w ? Math.hypot(w.x - P.x, w.z - P.z) : 0;
    if (!w || D > 1500) { path = find = want = null; show = 0; return; }
    if (!want || Math.hypot(want[0] - w.x, want[1] - w.z) > 26) { if (!find && G.time - at > 0.8 || G.time < at) { want = [w.x, w.z]; at = G.time; find = solve(P.x, P.z, w.x, w.z); } }
    if (find) { const r = find.next(); if (r.done) { find = null; path = r.value && r.value.length > 1 ? r.value : null; } }
    const on = path && !pl.jet && P.y < 46 && D > 34 && !(pl.ult > 0); show += ((on ? 1 : 0) - show) * Math.min(1, dt * 3); if (!path || show < 0.03) return;
    const [off, i0, u0] = along(P.x, P.z); if (off > 40 && !find && G.time - at > 1) { at = G.time; find = solve(P.x, P.z, w.x, w.z); }
    // 从脚前十五米画到一百四十米，一格十四米，往前流
    const step = 14, ph = (flowT * 0.9) % 1; let s = -(15 + ph * step), i = i0, a = path[i], b = path[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = l * u0, n = 0, need = -s; s = 0;
    while (n < 9) { while (c + need > l) { need -= l - c; if (++i >= path.length - 1) return; a = path[i]; b = path[i + 1]; l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-3; c = 0; } c += need; const x = a[0] + ((b[0] - a[0]) * c) / l, z = a[1] + ((b[1] - a[1]) * c) / l, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, far = (n + ph) / 9, k = show * Math.sin(Math.PI * Math.min(1, Math.max(0.02, far))) * 0.85, y = world.floor(x, z, 3, 0.5) + 1.0; for (const e of [-1, 1]) { t1.set(x + ux * 1.8, y, z + uz * 1.8); t2.set(x - ux * 1.8 - uz * e * 3.1, y, z - uz * 1.8 + ux * e * 3.1); fx.line(t1, t2, 0.62, 0.62, 0.30 * k, 1.35 * k, 1.7 * k, 0); } need = step; n++; }
  }
  return { update, chase, see: (...a) => (sync(), see(...a)), get path() { return path; }, free: (x, z) => (sync(), ok(ci(x), ci(z))) };
}

/** 封锁光幕：横在街上的一道光墙，挡人也挡子弹；清完这一段往地里落下去 */
export function createGates(G, fx) {
  const L = [], a = new V(), b = new V();
  return {
    add(p, yaw, hw) { const rx = Math.cos(yaw), rz = -Math.sin(yaw), cyl = [], q = { p, rx, rz, hw, k: 0, go: 0, on: 1, open() { if (this.go) return; this.go = 1; for (const c of cyl) { const i = G.world.dyn.indexOf(c); if (i >= 0) G.world.dyn.splice(i, 1); } a.set(p.x, 8, p.z); G.sfx("relay", a, 0.9); G.sfx("break", a, 0.5); } }; for (let e = -hw + 3; e <= hw - 2.9; e += (hw * 2 - 6) / 5) { const c = { p: { x: p.x + rx * e, y: 0, z: p.z + rz * e }, r: 4, h: 40 }; cyl.push(c); G.world.dyn.push(c); } L.push(q); return q; },
    clear() { for (const q of L) q.open && !q.go && q.open(); L.length = 0; }, list: L,
    update(dt) {
      for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.k = q.go ? q.k - dt * 1.6 : Math.min(1, q.k + dt * 1.5); if (q.go && q.k <= 0) { L.splice(i, 1); continue; } const d = Math.hypot(G.pl.p.x - q.p.x, G.pl.p.z - q.p.z); if (d > 460) continue; const H = 34 * q.k * q.k * (3 - 2 * q.k), t = G.time, u = (0.75 + 0.25 * Math.sin(t * 3 + i)) * Math.min(1.6, 0.7 + Math.max(0, 60 - d) / 50), C = (k) => [1.9 * k * u, 0.62 * k * u, 0.16 * k * u], P = (o, e, y) => o.set(q.p.x + q.rx * e, y, q.p.z + q.rz * e);
        for (const e of [-q.hw, q.hw]) fx.line(P(a, e, 0.5), P(b, e, H + 2), 0.9, 0.9, ...C(1.5)); for (let n = 1; n < 6; n++) { const e = -q.hw + (n * q.hw) / 3; fx.line(P(a, e, 1), P(b, e, H), 0.16, 0.16, ...C(0.55), 0); }
        for (let n = 0; n < 7; n++) { const y = ((n + ((t * 0.35) % 1)) / 7) * H; fx.line(P(a, -q.hw, y), P(b, q.hw, y), 0.22, 0.22, ...C(0.8 * Math.sin((Math.PI * y) / Math.max(1, H)) + 0.12), 0); } fx.line(P(a, -q.hw, 1.6), P(b, q.hw, 1.6), 1.1, 1.1, ...C(1), 0); fx.line(P(a, -q.hw, H), P(b, q.hw, H), 0.7, 0.7, ...C(1), 0); }
    },
  };
}
