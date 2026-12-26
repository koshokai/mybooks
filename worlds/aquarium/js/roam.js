/* 后来几个厅共用的底座：沿航道游的、趴在地上的、点选、量尺寸，都照着各厅自己的一张表来。
   游的：this.swim(id, { n: [手机, 电脑], v 每秒走多远, st 摆一次尾走几个身长, roll 转弯侧倾, gap 前后隔多远（"even" 是沿着整圈匀开）, lat 横着错开多少, up 上下错开, amp 摆幅, dip 抬头低头, bob 上下漂 }, 选项) */
import * as THREE from "three";
import { Hall, clamp, lerp, U } from "./hall.js";
import { Pod } from "./pod.js";
import { Crew, outline } from "./crew.js";
import { Lane } from "./lanes.js";
import { FU } from "./schools.js";
export { clamp, lerp, U };
export const TAU = Math.PI * 2, _v = new THREE.Vector3(), _w = new THREE.Vector3(), _o = { x: 0, y: 0, z: 0, tx: 1, ty: 0, tz: 0, k: 0 }, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class Roam extends Hall {
  constructor(ctx, id) { super(ctx, id); this.small = Math.min(innerWidth, innerHeight) < 700; this.pods = {}; this.crew = {}; this.F = {}; this.E = []; this.sets = {}; this.hits = {}; this.q = this.small ? 0.75 : 1; }
  /** 游的一种；o.lanes = 各走各的航道 */
  swim(id, f, o = {}) { const n = f.n[this.small ? 0 : 1], P = (this.pods[id] = new Pod(this.scene, id, n, { q: this.q, ...o })); for (const b of P.L) b.amp = f.amp ?? 0.8; this.E.push({ id, f, P, s: 0, d: Math.random() < 0.5 ? 1 : -1, k: 1 }); return P; }
  /** 换一套航道（横竖屏），人在圈上的相对位置不变 */
  relane(D) { const L = Object.fromEntries(Object.keys(D).map((i) => [i, D[i] instanceof Lane ? D[i] : new Lane(D[i])])); for (const e of this.E) { const o = e.lane ? e.s / e.lane.len : Math.random(); e.lane = L[e.id]; if (e.lane) e.s = o * e.lane.len; } return (this.L0 = L); }
  en(id) { return this.E.find((e) => e.id === id); }
  /** 让它先到窗前 */
  near(id, dx = 1.2, z = 2) { const e = this.en(id); if (e && e.lane) e.s = e.lane.near(e.lane.cx - e.d * dx, z); }
  swimAll(dt, t) { for (const e of this.E) { const F = e.f, P = e.P, L = e.lane; if (!L) continue; const v = F.v * e.k * (1 + 0.14 * Math.sin(t * 0.21 + F.v * 9)); e.s += e.d * v * dt; const gap = F.gap === "even" ? L.len / P.L.length : F.gap || 0; P.L.forEach((b, i) => { if (b.free) return; L.at(e.s - e.d * i * gap + (F.gap === "even" ? 0.1 * L.len * 0.1 * Math.sin(t * 0.17 + i * 2.1) : 0), e.d, _o); const y = Math.atan(_o.ty) * 0.9, a = 0.18 * b.size, cy = Math.cos(y), lt = F.lat || 0, lat = Array.isArray(lt) ? lt[i % lt.length] : i ? lt * (i & 1 ? 1 : -1) : 0, up = Array.isArray(F.up) ? F.up[i % F.up.length] : (F.up || 0) * (i % 3), dp = F.dip ? F.dip(t, i) : 0; b.yaw = Math.atan2(-_o.tz, _o.tx); b.pitch = y + dp; b.pos.set(_o.x - _o.tz * lat - _o.tx * a * cy, _o.y + up + (F.bob || 0) * Math.sin(t * 0.7 + i * 2.3) - Math.sin(y + dp) * a, _o.z + _o.tx * lat - _o.tz * a * cy); b.bend = clamp(0.5 * _o.k * b.size, -0.7, 0.7); b.roll = clamp(_o.k * (F.roll || 0), -0.5, 0.5); b.ph += ((TAU * F.v * (0.4 + 0.6 * e.k)) / (F.st * b.size)) * dt; if (b.k0 > 0) { b.k0 -= dt / 1.8; const u = sm(0, 1, b.k0); b.pos.lerp(b.p0, u); b.yaw += wrapA(b.y0 - b.yaw) * u; b.pitch *= 1 - u; } }); P.flush(); } }
  /** 离开航道，自己游到一个点；到了返回 true。游的方向慢慢转，不会原地翻身 */
  go(b, x, y, z, v, dt, st = 0.9) { b.free = true; const dx = x - b.pos.x, dy = y - b.pos.y, dz = z - b.pos.z, d = Math.hypot(dx, dy, dz), h = Math.hypot(dx, dz), w = h > 0.12 ? wrapA(Math.atan2(-dz, dx) - b.yaw) : 0, s = Math.min(v, d * 1.6) * (0.35 + 0.65 * Math.max(0, Math.cos(w))); b.yaw += clamp(w, -2.1 * dt, 2.1 * dt); b.pitch += (Math.atan2(dy, h + 0.3) * 0.5 - b.pitch) * Math.min(1, dt * 3); b.roll *= 1 - Math.min(1, dt * 3); b.bend += (clamp(w, -0.5, 0.5) * 0.7 - b.bend) * Math.min(1, dt * 4); if (d > 1e-3) { const c = Math.cos(b.yaw), q = -Math.sin(b.yaw), k = Math.min(1, h / 0.5), ux = lerp(dx / d, c * (h / d), k * 0.8), uz = lerp(dz / d, q * (h / d), k * 0.8); b.pos.x += ux * s * dt; b.pos.y += (dy / d) * s * dt; b.pos.z += uz * s * dt; } b.ph += ((TAU * (0.35 * v + s)) / (st * b.size)) * dt; return d < 0.09; }
  /** 回到航道上：从现在的位置慢慢并进去 */
  back(b, e) { if (!b.free) return; e.lane && (e.s = e.lane.near(b.pos.x, b.pos.z)); (b.p0 ||= new THREE.Vector3()).copy(b.pos); b.y0 = b.yaw; b.k0 = 1; b.free = false; }
  /** 趴在地上的一只（Pod 里的）：四个支点贴着地面 */
  lie(b, x, z, yaw, foot, h = 0, R = [[0.25, 0.12], [0.25, -0.12], [-0.2, 0.12], [-0.2, -0.12]]) { const G = this.G, c = Math.cos(yaw), s = -Math.sin(yaw), r = 0.22 * b.size, f = G.at(x + c * r, z + s * r), k = G.at(x - c * r, z - s * r), l = G.at(x - s * r * 0.6, z + c * r * 0.6), m = G.at(x + s * r * 0.6, z - c * r * 0.6); b.yaw = yaw; b.pitch = Math.atan((f - k) / (2 * r)); b.roll = -Math.atan((l - m) / (1.2 * r)); b.pos.set(x, Math.max(G.at(x, z), (f + k) / 2) + foot * b.size + h, z); let u = -9; for (const [i, j] of R) { b.point(i, -foot, j, _v); u = Math.max(u, G.at(_v.x, _v.z) - _v.y); } if (h < 0.05 && u > -9) b.pos.y += u + 0.004; }
  /** 有腿的一种 */
  bugs(id, n, o = {}) { return (this.crew[id] = new Crew(this.scene, id, n, { q: this.q, ...o })); }
  /** 有腿的站在地上：按每只脚下的高度配一个平面，再整个抬到没有一只脚陷进去；影子跟着放 */
  plant(b, x, z, yaw, up = 0) { const F = outline(b.id, this.q).feet, G = this.G, s = b.size, c = Math.cos(yaw), n = Math.sin(yaw), at = (p) => G.at(x + (p[0] * c + p[2] * n) * s, z + (p[2] * c - p[0] * n) * s); let mx = 0, mz = 0, mh = 0, k = F.length; for (const p of F) { mx += p[0] / k; mz += p[2] / k; mh += at(p) / k; } let xx = 0, zz = 0, xz = 0, xh = 0, zh = 0; for (const p of F) { const a = (p[0] - mx) * s, e = (p[2] - mz) * s, h = at(p) - mh; xx += a * a; zz += e * e; xz += a * e; xh += a * h; zh += e * h; } const D = xx * zz - xz * xz || 1, g = (xh * zz - zh * xz) / D, q = (zh * xx - xh * xz) / D, l = Math.hypot(g, 1, q); b.stand(yaw, (-g * c - q * n) / l, 1 / l, (g * n - q * c) / l); b.pos.set(x, 0, z); let u = -9; for (const p of F) { b.point(p[0], p[1], p[2], _w); u = Math.max(u, G.at(_w.x, _w.z) - _w.y); } b.pos.y = u + up; return b; }
  half(z) { const s = this.ctx.stage; return (s.win.hx * (s.dist + 2.6 - z)) / s.dist; }
  fogs(near, far, c) { const wd = this.ctx.stage.camera.position.z - 2.6, f = this.scene.fog; f.near = wd + near; f.far = wd + far; FU.uNF.value.set(f.near, f.far); FU.uFog.value.copy(c || f.color); }
  onEnter() { if (!this.warm) { this.warm = 1; this.compile(); } this.open && this.open(); }
  compile() { const r = this.ctx.stage.renderer, c = this.ctx.stage.composer, o = r.getRenderTarget(); this.update(0.016, U.uTime.value); this.show && this.show(1); r.setRenderTarget(c.renderTarget1); r.render(this.scene, this.ctx.stage.camera); r.setRenderTarget(o); this.show && this.show(0); }
  /** 打乱各自的位置，检查间隙时用 */
  shuffle() { for (const e of this.E) if (e.lane) { e.s = Math.random() * e.lane.len; e.d = Math.random() < 0.5 ? 1 : -1; } }
  /* ---------------- 认动物 ---------------- */
  tap(x, y) { if (this.tool && this.say && this.say[this.tool]) { this.ctx.hint(this.say[this.tool]); return true; } const id = this.pick(x, y); if (id) { this.ctx.card(id); return true; } }
  /** this.hits[id] = [[身上的 x, 半径, y], …]，按身长算；鱼群自动算；more(hit) 里补别的 */
  pick(x, y) { const st = this.ctx.stage, px = innerHeight / st.Hv; let best = null, bs = 1; const hit = (id, p, r, pad = 10, w = 1) => { const s = st.screen(p); if (!s.ok) return; const k = st.dist / Math.max(1, st.camera.position.z - p.z), d = (Math.hypot(s.x - x, s.y - y) / (r * px * k * st.view.zoom + pad)) * w + (2.6 - p.z) * 0.006; if (d < bs) { bs = d; best = id; } };
    for (const T of [this.pods, this.crew]) for (const id in T) for (const b of T[id].L) if (b.on) for (const [f, r, h = 0] of this.hits[id] || [[0.3, 0.12], [0, 0.15], [-0.28, 0.1]]) { b.point(f, h, 0, _v); hit(id, _v, r * b.size, 10, 0.75); }
    for (const id in this.F) { const f = this.F[id], n = f.g.instanceCount, q = Math.max(1, Math.floor(n / 220)); for (let i = 0; i < n; i += q) { f.at(i, _v); hit(id, _v, f.size * 0.45, 9); } } this.more && this.more(hit, bs); return best; }
}
