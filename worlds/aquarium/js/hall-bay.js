// 鲸豚湾：朝着一片开阔海湾的大窗，一半看水里，一半看天。虎鲸一家和几种海豚各走各的路，游到窗前就浮上去换一口气。
// 水和天见 bay.js，地形和航道见 bay-map.js，动物的形体见 bay-shapes.js
import * as THREE from "three";
import { Hall, clamp, lerp, U, ZF } from "./hall.js";
import { makeSnow, makeShafts } from "./stage.js";
import { pre, rocks, tex } from "./real.js";
import { Pod, preFauna } from "./pod.js";
import { School, FU } from "./schools.js";
import "./bay-shapes.js";
import { LANES, SURF, Breath, bell, dbell } from "./bay-map.js";
import { BU, Spray, seabed, split, wave, world } from "./bay.js";
import { BubbleRing, Weed } from "./bay-toys.js";

const TAU = Math.PI * 2, _v = new THREE.Vector3(), _w = new THREE.Vector3(), _o = { x: 0, y: 0, z: 0, tx: 1, ty: 0, tz: 0, k: 0 };
/* 谁和谁一起走：m = [哪种, 第几只, 落后多少, 靠内多少, 高低]；v 速度，st 摆一下尾巴前进几个体长，roll 转弯侧倾，leap 跃出水面的机会，cap 让开区半径 */
const TEAM = {
  orca: { v: 1.3, st: 0.8, roll: 0.3, cap: 0.24, m: [["orca", 0, 0, 0, 0.1], ["orcac", 0, 1.25, 1.02, 0.28], ["orcam", 0, 5.2, -0.1, 0], ["orca", 1, 10.4, 0.15, 0.1]] },
  risso: { v: 0.95, st: 0.75, roll: 0.3, cap: 0.24, m: [["risso", 0, 0, 0.12, 0.05], ["risso", 1, 3.5, -0.12, -0.08]] },
  dolphin: { v: 1.85, st: 0.85, roll: 0.5, leap: 0.6, cap: 0.26, m: [["dolphin", 0, 0, 0.38, 0.05], ["dolphin", 1, 1.6, -0.38, -0.05], ["dolphin", 2, 3.3, 0.38, 0.1], ["dolphin", 3, 4.9, -0.38, 0], ["dolphin", 4, 10.4, 0, 0]] },
  dall: { v: 2.35, st: 0.8, roll: 0.5, cap: 0.26, m: [["dall", 0, 0, 0, 0], ["dall", 1, 2.1, 0, 0], ["dall", 2, 8.3, 0, 0]] },
  finless: { v: 0.85, st: 0.75, roll: 0.3, cap: 0.26, m: [["finless", 0, 0, 0, 0], ["finless", 1, 1.75, 0, 0], ["finless", 2, 7.2, 0, 0]] },
  sealion: { v: 1.2, st: 1.5, roll: 0.5, cap: 0.24, m: [["sealion", 0, 0, 0, 0], ["sealion", 1, 5.6, 0, 0]] },
};
const COUNT = { orcam: 1, orca: 2, orcac: 1, risso: 2, dolphin: 5, dall: 3, finless: 3, sealion: 2 }, CODEX = { orcam: "orca", orcac: "orca" };
const FISH = { mackerel: [130, 260], scad: [150, 300], buri: [6, 10], seabream: [7, 16], knifejaw: [6, 12] };
const ZONE = {
  port: { mackerel: { C: [0, 0.25, -7.9], R: [4.6, 2.7, 0.25], E: [2, 0.5, 0.12], W: [0.26, 0, 0], box: [8, 0.45, 0.6] }, scad: { C: [0, -1.05, -13], R: [6, 3.2, 0.2], E: [1, 1, 0.12], W: [-0.16, 1, 0], box: [9, 0.4, 0.7] }, buri: { C: [0, 0.12, -3.5], R: [4.2, 0.85, 0.12], E: [1, 0, 0.1], W: [0.23, 2, 0], box: [6.5, 0.14, 0.2] } },
  land: { mackerel: { C: [0, 0.2, -8.8], R: [10.5, 2.4, 0.2], E: [2, 0.5, 0.12], W: [0.13, 0, 0], box: [12, 0.45, 0.6] }, scad: { C: [1, -1.15, -13.5], R: [11, 3.4, 0.2], E: [1, 1, 0.12], W: [-0.1, 1, 0], box: [13, 0.4, 0.8] }, buri: { C: [-1.5, 0.05, -3.8], R: [8.5, 0.9, 0.12], E: [1, 0, 0.1], W: [0.12, 2, 0], box: [8, 0.14, 0.2] } },
};
/* 谁在叫：听水下声音时用 */
const CALL = [{ t: "orca", k: 2, n: "远山的呼叫", say: "虎鲸一家有自己的叫法，隔很远也认得出彼此" }, { t: "dolphin", k: 0, n: "浪尖的哨音", say: "每只宽吻海豚都有自己专属的哨音，像名字一样" }, { t: "finless", k: 0, n: "年糕的滴答声", say: "江豚的声音太高，人耳听不见，这是放慢以后的样子" }, { t: "risso", k: 0, n: "灰海豚的嗒嗒声", say: "灰海豚用一串串短促的声音探路" }];

export class BayHall extends Hall {
  static pre() { return Promise.all([rocks(), pre("sandc", "sandn", "reefc", "reefn"), preFauna([...Object.keys(COUNT), "gullf", "gull", "small"].map((k) => "bay/" + k))]); }
  constructor(ctx) {
    super(ctx, "bay"); this.name = "鲸豚湾"; this.landH = 6.4; this.bloom = [0.28, 0.93]; this.water = { ck: 4.2, cc: "#dcfaf2", surf: 5 };
    this.tools = [{ id: "ear", n: "听水", i: "ear" }, { id: "ring", n: "泡泡圈", i: "ring" }, { id: "weed", n: "海藻", i: "weed" }]; const s = this.scene, small = Math.min(innerWidth, innerHeight) < 700; this.small = small;
    this.fc = BU.uFog.value; s.fog = new THREE.Fog(this.fc, 12, 46); this.frame.bot.set("#12707f"); this.frame.top.set("#9fdce4"); this.lights({ sun: 3.1, sunC: "#fff8ec", sky: "#a9ecf0", gnd: "#4f9aa4", hemi: 1.15, front: 0.6, frontC: "#c4ecf0", pos: [-3, 14, 4] });
    world(s); makeShafts(s, { z: 0.6, col: "#c8fff4", k: 0.03 }); makeSnow(s, small ? 160 : 260, { a: 0.24, box: [18, 4.2, 9], size: 0.02, col: "#d8fff6" }); this.spray = new Spray(s);
    this.mir = { y: 5, k: 0.12 }; const q = small ? 0.62 : 0.85, opt = { q, mir: this.mir, mat: { hook: split, key: "bay" } }; this.pods = {}; for (const id in COUNT) this.pods[id] = new Pod(s, id, COUNT[id], opt); for (const id in this.pods) this.pods[id].L.forEach((b) => (b.size = this.pods[id].S.size * (1 - 0.05 * (this.pods[id].L.indexOf(b) % 3))));
    this.gulls = new Pod(s, "gullf", small ? 4 : 6, { q: 0.8, mat: { hook: split, key: "bay" } }); this.sit = new Pod(s, "gull", 1, { ...opt, q: 1 });
    this.S = Object.keys(TEAM).map((t) => { const T = TEAM[t], d = Math.random() < 0.5 ? 1 : -1; return { t, T, d, s: 0, lane: null, L: T.m.map(([id, i, gap, lat, up]) => ({ b: this.pods[id].L[i], id, t, gap, lat, up, mode: 0, jy: 0, dy: 0, was: 0, sp: Math.random() * 9 })) }; });
    this.F = {}; const i = small ? 0 : 1, add = (id, o) => (this.F[id] = new School(s, id, { n: FISH[id][i], seed: id.length * 7 + id.charCodeAt(1), q: id === "seabream" || id === "knifejaw" || id === "buri" ? 1 : 0.8, ...o })); add("mackerel", { m: 0, met: 0.7, wv: 11 }); add("scad", { m: 0, met: 0.7, wv: 11 }); add("buri", { m: 0, met: 0.55, wv: 7 }); add("seabream", { m: 3, met: 0.35, wv: 5 }); add("knifejaw", { m: 3, met: 0.2, wv: 5.5 });
    this.cap = []; for (const e of this.S) for (const m of e.L) this.cap.push({ m, r: e.T.cap, a: new THREE.Vector4(0, -99, 0, 0.01), b: new THREE.Vector4(0, -99, 1, 0.01) });
    this.sets = {}; this.tm = 0; this.call = null; this.heard = 0; this.breathT = 0; this.rings = []; this.weeds = []; this.trail = [];
  }
  onLayout(W, port) {
    const k = port ? "port" : "land", st = this.ctx.stage; BU.uYs.value = this.ys = this.mir.y = SURF[k]; this.water.surf = this.ys; if (this.ctx.stage.hall === this) U.uSurf.value = this.ys; this.mir.k = (this.ys - st.camY) / st.dist + 0.05; { const k = (st.dist + ZF + 46) / st.dist; BU.uHz.value.set(st.camY + (this.ys - st.camY) * k, k); } if (this.kind === k) return; this.kind = k;
    const A = (this.sets[k] ||= { lanes: Object.fromEntries(Object.keys(LANES[k]).map((i) => [i, new Breath(LANES[k][i])])), sea: seabed(k, this.small ? 0.8 : 1) }); for (const j in this.sets) this.sets[j].sea.grp.removeFromParent(); this.scene.add(A.sea.grp); this.G = A.sea;
    for (const e of this.S) { const o = e.lane ? e.s / e.lane.len : null; e.lane = A.lanes[e.t]; e.s = o === null ? Math.random() * e.lane.len : o * e.lane.len; for (const m of e.L) m.was = 0; } if (!this.p0) { this.p0 = 1; this.toFront("orca", 0.45); this.toFront("dolphin", 0.8); }
    const Z = ZONE[k], F = this.F; for (const id in Z) { const z = Z[id], u = F[id].u, [bx, by, bz] = z.box; u.uC.value.set(...z.C, 0); u.uR.value.set(...z.R, 0); u.uE.value.set(...z.E, 0); u.uW.value.set(...z.W, 0); F[id].mid.r = bx * 0.5 + 0.6; F[id].place((i, R, n) => { const a = R() * TAU, r = Math.sqrt(R()) * (1 - 0.6 * Math.pow(Math.abs((2 * i) / n - 1), 3)); return [((i + 0.5) / n - 0.5) * bx + (R() - 0.5) * (bx / n) * 0.8, Math.sin(a) * r * by, Math.cos(a) * r * bz, 0]; }); }
    const X = port ? [[-1.9, 0.9], [2.1, 0.9]] : [[-6.2, 1.8], [6.4, 1.6]], G = this.G; F.seabream.place((i, R) => { const x = (R() - 0.5) * (port ? 3.6 : 9), z = -1.55 - R() * 0.75, g = G.at(x, z); return [x, Math.max(g + 0.34 + R() * 0.3, -0.35), z, g + 0.3]; }); F.knifejaw.place((i, R) => { const c = X[i & 1], x = c[0] + (R() - 0.5) * c[1] * 2, z = -1.5 - R() * 1.1; let g = G.at(x, z); for (const [a, b] of [[0.35, 0], [-0.35, 0], [0, 0.3], [0, -0.3]]) g = Math.max(g, G.at(x + a, z + b)); return [x, g + 0.32 + R() * 0.22, z, g + 0.3]; }); for (const id of ["seabream", "knifejaw"]) { F[id].u.uE.value.set(0.05, 0, 0.12, 1); F[id].u.uW.value.set(0, 0, port ? 0.4 : 0.2, 0); }
  }
  onEnter() { if (!this.warm) { this.warm = 1; this.compile(); } this.breathT = 1.5; }
  onLeave() { for (const r of this.rings) r.end(); this.rings.length = 0; for (const w of this.weeds) w.end(); this.weeds.length = 0; }
  compile() { const r = this.ctx.stage.renderer, c = this.ctx.stage.composer, o = r.getRenderTarget(), ring = new BubbleRing(this.scene, _v.set(0, 2, 0), 0.4), wd = new Weed(this.scene, _v.set(0, 2, 0)); this.update(0.016, U.uTime.value); r.setRenderTarget(c.renderTarget1); r.render(this.scene, this.ctx.stage.camera); r.setRenderTarget(o); ring.end(); wd.end(); }
  half(z) { const s = this.ctx.stage; return (s.win.hx * (s.dist + ZF - z)) / s.dist; }
  /** 放到正要从一侧游进窗里的位置，k 越大越靠近换气的地方 */
  toFront(t, k = 0.5) { const e = this.S.find((q) => q.t === t); e.s = e.lane.s0 - e.d * (this.half(-6) + 2) * (1 - k); for (const m of e.L) m.was = 0; }
  team(t) { return this.S.find((e) => e.t === t); }
  who(id) { const m = { bay1: ["orca", 0], bay2: ["orca", 2], bay3: ["orca", 1], bay4: ["dolphin", 0], bay5: ["finless", 0], bay6: ["sealion", 0] }[id]; return m ? this.team(m[0]).L[m[1]].b : null; }
  come(id) { const t = { bay4: "dolphin", bay5: "finless", bay6: "sealion" }[id] || "orca"; this.toFront(t, 0.7); }
  prepare(j) { if (j === "listen") { this.heard = 0; this.pickCall(); } if (j === "ring") { this.popped = 0; this.toFront("dolphin", 0.6); } if (j === "weed") { this.worn = 0; this.toFront("dolphin", 0.6); } }

  /* ---------------- 游动 ---------------- */
  /** 一只动物此刻该在哪：航道、队形、换气时的拱起 */
  path(e, m, s, o) { const L = e.lane, d = e.d, b = m.b, z = b.size; L.at(s, d, o); const f = L.off(s) / L.w, B = bell(f); let y = o.y + m.up * (1 - B), sl = o.ty; if (B > 0 && m.mode) { const top = this.ys + (m.mode === 2 ? m.h : 0.17 - 0.1 * z), h = top - (o.y + m.up); y += h * B; sl += (h * dbell(f) * d) / L.w; o.c = (h * -4.93 * Math.cos(f * 3.14159)) / (L.w * L.w); } else o.c = 0; const lat = m.lat * d; o.x += -o.tz * lat; o.z += o.tx * lat; o.y = y; o.sl = sl; o.B = B; return o; }
  swim(e, m, dt, t) {
    const b = m.b, T = e.T, z = b.size, L = e.lane, s = e.s - e.d * m.gap, f = L.off(s) / L.w; const inn = Math.abs(f) < 1; if (inn && !m.in) { m.mode = 1; if (T.leap && Math.random() < T.leap && this.kind) { m.mode = 2; m.h = 0.35 + Math.random() * 0.4; } if (e.t === "sealion" && this.kind === "port" && false) m.mode = 0; } m.in = inn;
    const o = this.path(e, m, s, _o), a = 0.18 * z; m.jy += (m.want || 0) * 0; const pt = Math.atan(o.sl), cp = Math.cos(pt); b.yaw = Math.atan2(-o.tz, o.tx); b.pitch += (pt - b.pitch) * Math.min(1, dt * 9 + (m.first ? 0 : 1)); m.first = 1; b.pos.set(o.x - o.tx * a * cp, o.y - Math.sin(b.pitch) * a, o.z - o.tz * a * cp);
    b.bend = clamp(0.5 * o.c * z, -0.7, 0.7); b.fr = clamp(0.5 * o.k * z, -0.6, 0.6); const g = e.t === "sealion" ? 0.5 + 0.5 * Math.sin(t * 0.9 + m.sp) : 1; b.roll = clamp(o.k * T.roll * e.d * e.d, -0.6, 0.6); const air = o.B > 0.6 && m.mode === 2 ? 0.45 : 1; b.amp += ((e.t === "sealion" ? 0.8 : 0.72 + 0.28 * Math.sin(t * 0.4 + m.sp)) * air - b.amp) * Math.min(1, dt * 4); b.ph += ((TAU * T.v) / (T.st * z)) * (0.35 + 0.65 * g) * dt;
    /* 海狮和海豚偶尔打个滚 */ if (m.spin > 0) { m.spin -= dt / 2.2; const q = clamp(1 - m.spin, 0, 1); b.roll += q * q * (3 - 2 * q) * TAU; } else if ((e.t === "sealion" || e.t === "dolphin") && !inn && (m.nx = (m.nx ?? 4 + Math.random() * 14) - dt) < 0) { m.nx = 9 + Math.random() * 18; m.spin = 1; }
    this.breach(e, m, b, o); }
  /** 出水、入水、换气的那一下 */
  breach(e, m, b) { const z = b.size, vis = Math.abs(b.pos.x) < this.half(b.pos.z) + z * 0.5; b.point(0.387, 0.05, 0, _v); const top = _v.y - this.ys - wave(_v.x, _v.z), dx = Math.cos(b.yaw), dz = -Math.sin(b.yaw), nose = b.point(0.46, 0, 0, _w).y - this.ys;
    if (top > 0.02 && !m.was) { m.was = 1; if (vis) { const k = Math.sqrt(z / 2.6), far = clamp((this.ctx.stage.camera.position.z - _v.z) / 18, 0.7, 2); if (e.t !== "sealion") this.spray.blow(_v, 0.55 + 0.45 * k); this.spray.splash(_v.x, _v.z, dx, dz, (m.mode === 2 ? 0.9 : 0.45) * k); if (this.quiet <= 0) { this.quiet = 1.6; this.ctx.audio.noise(0.5 + 0.2 * k, 900 / k, 0.6, 0.05 / far, "lowpass", 0.02); this.ctx.audio.noise(0.8, 2600, 0.5, 0.012 / far, "highpass", 0.05); } } }
    if (m.was === 1 && top > 0.25 && m.mode === 2) m.was = 2; if (m.was && top < -0.02 && nose < 0) { if (vis) { const k = Math.sqrt(z / 2.6); this.spray.splash(_v.x, _v.z, dx, dz, (m.was === 2 ? 1.7 : 0.35) * k); if (m.was === 2) this.ctx.audio.noise(0.7, 1400, 0.5, 0.045, "bandpass", 0.01); } m.was = 0; } }
  update(dt, t) {
    const st = this.ctx.stage, wd = st.camera.position.z - ZF; this.tm += dt; this.quiet = (this.quiet || 0) - dt; this.scene.fog.near = wd + 0.5; this.scene.fog.far = wd + 40; FU.uNF.value.set(wd + 0.5, wd + 40); FU.uFog.value.copy(this.fc); U.uAbsK.value = 0; if (dt > 0.2) dt = 0.2;
    for (const e of this.S) { e.s += e.d * e.T.v * (1 + 0.1 * Math.sin(t * 0.19 + e.T.v * 9)) * dt; for (const m of e.L) this.swim(e, m, dt, t); } for (const id in this.pods) this.pods[id].flush();
    for (const c of this.cap) { const b = c.m.b, z = b.size, cp = Math.cos(b.pitch), dx = Math.cos(b.yaw) * cp, dy = Math.sin(b.pitch), dz = -Math.sin(b.yaw) * cp; c.a.set(b.pos.x + dx * 0.45 * z, b.pos.y + dy * 0.45 * z, b.pos.z + dz * 0.45 * z, c.r * z); c.b.set(b.pos.x - dx * z, b.pos.y - dy * z, b.pos.z - dz * z, c.r * z * 0.45); }
    this.birds(dt, t); for (const id in this.F) { const f = this.F[id]; f.tick(dt); if (f.m === 0) { const C = f.u.uC.value, R = f.u.uR.value, W = f.u.uW.value, th = W.x * f.t + W.y; f.mid.x = C.x + Math.cos(th) * R.x; f.mid.y = C.y; f.mid.z = C.z + Math.sin(th) * R.y; f.shy(this.cap); } }
    this.toys(dt, t); this.spray.flush(innerHeight * Math.min(2, st.pr || 1) / (2 * Math.tan((st.camera.fov * Math.PI) / 360))); }
  /** 黑尾鸥：几只在天上慢慢盘旋，一只漂在窗前 */
  birds(dt, t) { const st = this.ctx.stage, L = this.gulls.L, hy = this.ys; L.forEach((b, i) => { const z = -4.5 - i * 2.2, k = (st.dist + ZF - z) / st.dist, y0 = st.camY + (hy + (st.win.y1 - hy) * (0.42 + 0.3 * Math.sin(i * 2.4)) - st.camY) * k, w = 0.13 + 0.02 * (i % 3), a = t * w * (i & 1 ? 1 : -1) + i * 1.9, r = (this.port ? 3.4 : 8) * (0.7 + 0.12 * i), s = i & 1 ? 1 : -1; b.pos.set(Math.cos(a) * r, y0 + 0.16 * Math.sin(t * 0.5 + i), z + Math.sin(a) * 1.6); b.yaw = Math.atan2(-Math.cos(a) * 1.6 * s, -Math.sin(a) * r * s); b.roll = 0.22 * s; b.pitch = 0.06; const fl = Math.max(0, Math.sin(t * 0.31 + i * 2)); b.ph += dt * (3 + 5 * fl); b.amp += (0.12 + 0.75 * fl - b.amp) * Math.min(1, dt * 2); b.fr = 1; b.bend = 0; }); this.gulls.flush();
    const b = this.sit.L[0], x0 = this.port ? -0.55 : 2.6, x = x0 + 0.35 * Math.sin(t * 0.07), z = 2.22, y = hy + wave(x, z, t); b.pos.set(x, y + 0.012, z); b.yaw = 0.25 + 0.35 * Math.sin(t * 0.09); b.pitch = (wave(x + 0.2, z, t) - wave(x - 0.2, z, t)) * 1.6; b.roll = (wave(x, z + 0.2, t) - wave(x, z - 0.2, t)) * 1.2; b.ph += dt * 2.6; b.amp = 1; b.fr = 1; b.bend = 0; this.sit.flush(); }

  /* ---------------- 照看 ---------------- */
  onTool(id, o) { if (o === "ear") { this.held = 0; this.ctx.reticle(null, null, true); document.querySelector("#ret").hidden = true; } if (id === "ear" && !this.call) this.pickCall(); this.trail.length = 0; if (this.hold) { this.weeds.push(this.hold); this.hold = null; } }
  pickCall() { const n = (this.heard || 0) % CALL.length; this.call = { ...CALL[n], g: 0, w: 0 }; const e = this.team(this.call.t); if (e) this.toFront(this.call.t, 0.4); }
  down(x, y) { this.held = 1; this.hx = x; this.hy = y; if (this.tool === "ring") this.trail = [[x, y]]; if (this.tool === "weed" && !this.hold) { const p = this.ctx.stage.at(x, y, 1.0, _v); this.hold = new Weed(this.scene, p); this.ctx.audio.noise(0.25, 1500, 0.7, 0.03); } this.vx = this.vy = 0; this.lt = performance.now(); }
  move(x, y) { if (!this.held) return; const n = performance.now(), d = Math.max(8, n - this.lt); this.vx = lerp(this.vx, (x - this.hx) / d, 0.4); this.vy = lerp(this.vy, (y - this.hy) / d, 0.4); this.lt = n; this.hx = x; this.hy = y; if (this.tool === "ring") { const q = this.trail[this.trail.length - 1]; if (!q || Math.hypot(q[0] - x, q[1] - y) > 5) { this.trail.push([x, y]); if (this.trail.length % 2) { const p = this.ctx.stage.at(x, y, 1.2, _v); if (p.y < this.ys - 0.05) this.ctx.sparks.add(p.x, p.y, p.z, 0, 0.12, 0, 0.9, 0.05 + Math.random() * 0.05, "#e4fffb", 1); } } } }
  up() { if (!this.held) return; this.held = 0; if (this.tool === "ring") this.drawn(); if (this.tool === "weed" && this.hold) { const st = this.ctx.stage, k = (st.Hv / innerHeight) * 1000 * 0.55, w = this.hold; this.hold = null; w.toss(clamp(this.vx * k, -5, 5), clamp(-this.vy * k, -5, 5)); this.weeds.push(w); if (this.weeds.length > 4) this.weeds.shift().end(); this.ctx.audio.whoosh && this.ctx.audio.whoosh(); } }
  /** 手指画的是不是一个圈：看转过的角度和大小 */
  drawn() { const T = this.trail, c = this.ctx; this.trail = []; if (T.length < 7) return c.hint("在水里画一个圈，吐出一个泡泡圈"); let mx = 0, my = 0; for (const [x, y] of T) { mx += x; my += y; } mx /= T.length; my /= T.length; let a = 0, r = 0; for (let i = 0; i < T.length; i++) { r += Math.hypot(T[i][0] - mx, T[i][1] - my); if (i) { const p = Math.atan2(T[i - 1][1] - my, T[i - 1][0] - mx), q = Math.atan2(T[i][1] - my, T[i][0] - mx); a += Math.atan2(Math.sin(q - p), Math.cos(q - p)); } } r /= T.length; if (Math.abs(a) < 4 || r < 14) return c.hint("再画圆一点，首尾碰上就行");
    if (this.rings.length > 2) return c.hint("等海豚把这几个玩完"); const st = c.stage, p = st.at(mx, my, 1.0, _v); if (p.y > this.ys - 0.35) return c.hint("画低一点，圈要在水里"); this.blowRing(p, clamp(r * st.Hv / innerHeight, 0.3, 0.62)); }
  /** 泡泡圈飘到下一只海豚要经过的地方 */
  blowRing(p, r) { const e = this.team("dolphin"), X = clamp(p.x, -this.half(1) + 0.7, this.half(1) - 0.7); let best = null, bt = 1e9; const L = e.lane; let sx = L.s0, bd = 1e9; for (let i = 0; i < 256; i++) { const x = L.P[i * 3], z = L.P[i * 3 + 2]; if (z > L.cz && Math.abs(x - X) < bd) { bd = Math.abs(x - X); sx = (i / 256) * L.len; } } for (const m of e.L) { if (this.rings.some((q) => q.m === m)) continue; let q = ((sx - (e.s - e.d * m.gap)) * e.d) % L.len; if (q < 0) q += L.len; const T = q / e.T.v; if (T > 1.5 && T < bt) { bt = T; best = m; } } if (!best) return; best.in = 1; best.mode = 0; const o = this.path(e, best, sx, _o), g = new BubbleRing(this.scene, p, r); g.m = best; g.to = new THREE.Vector3(o.x, o.y, o.z); g.T = bt; g.sx = sx; g.yaw = Math.atan2(-o.tz, o.tx); this.rings.push(g); this.ctx.audio.noise(0.4, 700, 1.2, 0.05, "bandpass", 0.08); this.ctx.audio.tone(320, 0.3, 0.02); }
  toys(dt, t) {
    const c = this.ctx, e = this.team("dolphin"); /* 约好去碰泡泡圈的那只，这一趟先不跳 */
    for (let i = this.rings.length - 1; i >= 0; i--) { const g = this.rings[i], m = g.m; if (m.mode) m.mode = 0; g.update(dt, t); m.b.point(0.5, -0.02, 0, _w); if (_w.distanceTo(g.pos) < g.r + 0.12 || g.age > 26) { const p = g.pos; for (let k = 0; k < 26; k++) { const a = (k / 26) * TAU, x = p.x + Math.cos(a) * g.r * 0.6, y = p.y + Math.sin(a) * g.r; this.spray.add(3, x, y, p.z, (Math.random() - 0.5) * 0.8, 0.2 + Math.random() * 0.5, (Math.random() - 0.5) * 0.5, 1.2 + Math.random() * 1.4, 0.03 + Math.random() * 0.05); } c.audio.pop(); this.whistle(0.02); g.end(); this.rings.splice(i, 1); if (g.age <= 26) { this.popped = (this.popped || 0) + 1; c.progress("bay.ring", this.popped / 3); if (this.popped >= 3) c.finish("bay.ring"); } } }
    if (this.hold) { const st = c.stage, p = st.at(this.hx, this.hy, 1.0, _v); this.hold.drag(p, dt, this.ys); } for (let i = this.weeds.length - 1; i >= 0; i--) { const w = this.weeds[i]; if (!w.on && w.wet) { let bd = 0.62, bm = null; for (const m of e.L) { if (this.weeds.some((q) => q.on === m)) continue; const d = Math.hypot(m.b.point(0.42, 0, 0, _w).x - w.P[0].x, (_w.y - w.P[0].y) * 0.7); if (d < bd && Math.abs(_w.z - w.P[0].z) < 1.4) { bd = d; bm = m; } } if (bm) { w.wear(bm); this.whistle(0.02); this.worn = (this.worn || 0) + 1; c.progress("bay.weed", this.worn / 3); if (this.worn >= 3) c.finish("bay.weed"); else c.hint(this.worn === 1 ? "它把海藻挂在鳍上，带着跑了" : "又接住一条"); } } w.update(dt, t, this.ys, this.G); if (w.done) { w.end(); this.weeds.splice(i, 1); } }
    if (this.tool === "ear") this.listen(dt, t); }
  whistle(v = 0.02) { const a = this.ctx.audio, f = 900 + Math.random() * 500; for (let i = 0; i < 7; i++) a.tone(f * (1 + 0.5 * Math.sin((i / 6) * 3.1)), 0.09, v, "sine", i * 0.055); }
  sound(t) { const a = this.ctx.audio, T = a.tone; void T; if (t === "orca") { for (let i = 0; i < 9; i++) a.tone(520 + 380 * Math.sin(i * 0.42) - i * 12, 0.11, 0.022, "sawtooth", i * 0.06); for (let i = 0; i < 9; i++) a.tone(1040 + 760 * Math.sin(i * 0.42) - i * 24, 0.1, 0.012, "sine", i * 0.06); } else if (t === "dolphin") this.whistle(0.034); else { const n = t === "finless" ? 14 : 9, g = t === "finless" ? 0.045 : 0.07; for (let i = 0; i < n; i++) a.tone(t === "finless" ? 2400 : 1500, 0.018, 0.05, "triangle", i * g); } }
  /** 听水：把圈稳稳套在正在叫的那只身上 */
  listen(dt, t) { const c = this.ctx, k = this.call; if (!k) return; const e = this.team(k.t), m = e.L[k.k] || e.L[0], b = m.b; b.point(0.36, 0.02, 0, _v); const s = c.stage.screen(_v), vis = s.ok && this.inWin(s); if (!vis && Math.abs(e.lane.off(e.s - e.d * m.gap)) > e.lane.len * 0.3 && !this.held) { k.idle = (k.idle || 0) + dt; if (k.idle > 3) { k.idle = 0; e.s = e.lane.s0 + e.d * m.gap - e.d * (this.half(-6) + b.size * 0.5); } }
    c.reticle(vis ? s : null, vis ? { id: "", n: "" } : null); const lb = document.querySelector("#ret span"); if (lb && vis) lb.textContent = k.g > 0.02 ? "听见了" : "谁在叫"; const st = c.stage, on = vis && this.held && Math.hypot(this.hx - s.x, this.hy - s.y) < (st.port ? 62 : 66); k.w -= dt; if (k.w <= 0 && vis) { k.w = 1.35; for (let i = 0; i < 3; i++) this.echo(_v, i * 0.16); this.sound(k.t); }
    k.g = clamp(k.g + (on ? dt / 3 : -dt * 0.12), 0, 1); if (on) c.progress("bay.listen", (Math.min(2, this.heard || 0) + k.g) / 3); if (k.g >= 1) { this.heard = (this.heard || 0) + 1; c.audio.chime(); c.toast(`${k.n}：${k.say}`); this.call = null; if (this.heard >= 3) { c.finish("bay.listen"); } this.pickCall(); } void t; }
  echo(p, d) { const s = this.ctx.sparks; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, v = 1.25 - d; s.add(p.x + Math.cos(a) * 0.12, p.y + Math.sin(a) * 0.12, p.z + 0.4, Math.cos(a) * v, Math.sin(a) * v, 0, 0.95, 0.035, "#c9fff2", 0, 0.8); } }
  inWin(s) { const st = this.ctx.stage, W = st.win, I = st.inset, a = st.screen(_w.set(W.x0, W.y1, ZF)), b = st.screen(_w.set(W.x1, W.y0, ZF)); return s.ok && s.x > Math.max(a.x, I.l) + 10 && s.x < Math.min(b.x, innerWidth - I.r) - 10 && s.y > Math.max(a.y, I.t) + 6 && s.y < Math.min(b.y, innerHeight - I.b) - 6; }

  /* ---------------- 认动物 ---------------- */
  tap(x, y) { if (this.tool) { this.ctx.hint({ ear: "按住，把手指跟在它身上", ring: "在水里画一个圈", weed: "按住海藻，往水里一甩" }[this.tool]); return true; } const id = this.pick(x, y); if (id) { this.ctx.card(id); return true; } }
  pick(x, y) { const st = this.ctx.stage, px = innerHeight / st.Hv; let best = null, bs = 1; const hit = (id, p, r, pad, w = 1) => { const s = st.screen(p); if (!s.ok) return; const k = st.dist / Math.max(1, st.camera.position.z - p.z), d = (Math.hypot(s.x - x, s.y - y) / (r * px * k * st.view.zoom + pad)) * w + (ZF - p.z) * 0.006; if (d < bs) { bs = d; best = id; } }; const g = st.at(x, y, ZF, _v), wet = g.y < this.ys;
    for (const e of this.S) for (const m of e.L) for (const [f, r] of [[0.3, 0.12], [0.02, 0.14], [-0.28, 0.1]]) { m.b.point(f, 0, 0, _v); if (wet || _v.y > this.ys - 0.5) hit(CODEX[m.id] || m.id, _v, r * m.b.size, 12, 0.6); } for (const b of this.gulls.L) hit("gull", b.pos, 0.4 * b.size, 14, wet ? 9 : 0.8); hit("gull", b0(this.sit.L[0], _v), 0.36, 10, 0.55);
    if (wet) for (const id in this.F) { const f = this.F[id], n = f.g.instanceCount, q = Math.max(1, Math.floor(n / 260)); for (let i = 0; i < n; i += q) { f.at(i, _v); hit(id, _v, f.size * 0.45, 11); } } if (!best || bs > 0.45) { const w = st.at(x, y, 2.25, _v), K = this.kind === "port" ? [-1.8, 1.86] : [-6.15, 6.2]; if (wet && K.some((k) => Math.abs(w.x - k) < 0.32)) best = "kelpw"; } return best; }
  gauges() { return [["水面", 100, "起了小浪"], ["海湾里", 100, "六种海兽"]]; }
}
const b0 = (b, o) => o.set(b.pos.x, b.pos.y + 0.12, b.pos.z);
void tex;
