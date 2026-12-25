/*
 * 关卡里的活动道具（发电机、运输艇、灯芯碎片、热泉口、阀门……）和七颗星球各自的环境灾害。
 * 道具有实体碰撞（写进 G.world.dyn），换关时全部收走；灾害先给出看得见的预告，再造成伤害。
 */
import * as THREE from "three";
import { Kit3 } from "./arms.js";
import { propMaterial } from "./planet.js";
const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const MW = [0.42, 0.43, 0.45], MD = [0.10, 0.105, 0.12], MO = [0.50, 0.22, 0.05], MG = [0.22, 0.24, 0.26], CY = [0.35, 1.05, 1.25], AM = [1.6, 0.72, 0.18], RD = [2.2, 0.28, 0.10], ON = [1, 1, 1];
const Y = (k, st, c, o = {}) => k.loft(st.map(([y, w, d, x = 0, z = 0]) => [-y, w, d, x, z]), c, { axis: "y", c: 0.32, ...o });

const BUILD = {
  /** 聚变发电机 */
  gen(k) { Y(k, [[-2, 17, 17], [1.6, 17, 17], [2.4, 14, 14]], MD); Y(k, [[2.2, 10.5, 10.5], [9.2, 10.5, 10.5], [11, 7, 7]], MW); for (const y of [4, 7]) Y(k, [[y, 11.4, 11.4], [y + 0.9, 11.4, 11.4]], MO); Y(k, [[11, 4, 4], [13.4, 3, 3]], MG); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, c = Math.cos(a) * 7.2, s = Math.sin(a) * 7.2; Y(k, [[0, 2.6, 2.6, c, s], [8.4, 2, 2, c, s], [9.6, 1, 1, c * 0.8, s * 0.8]], MG); k.box(c * 1.02, 5.4, s * 1.02, 2.2, 1, 2.2, CY, { glow: true }); } k.ring(9.9, 5.6, 0.7, CY, { n: 20 }); k.ring(1.9, 8, 0.4, AM, { n: 24 }); },
  /** 无人运输艇（朝 +Z） */
  hauler(k) { k.loft([[-10, 5, 3.4, 0, 4.4], [-8, 7.4, 4.6, 0, 4.6], [5, 7.4, 4.6, 0, 4.6], [9, 5.4, 3, 0, 4.2], [11.5, 2.6, 1.2, 0, 3.7]], MW, { c: 0.3 }); k.box(0, 7.6, -2.6, 6, 2.2, 10, MO, { c: 0.2 }); for (const z of [-6, -2.6, 0.8]) k.box(0, 7.7, z, 6.3, 2.4, 0.5, MD); for (const s of [-1, 1]) { k.loft([[-9.6, 2.4, 2.4, s * 5.4, 3.6], [-7, 3, 3, s * 5.4, 3.6], [2, 2.8, 2.8, s * 5.4, 3.6], [4.4, 1.6, 1.6, s * 5.4, 3.6]], MG, { c: 0.36 }); k.box(s * 5.4, 3.6, -9.9, 1.7, 1.7, 0.4, CY, { glow: true }); k.box(s * 3.9, 2.0, 0, 0.5, 0.4, 13, AM, { glow: true }); } k.box(0, 5.4, 8.6, 2.6, 0.5, 1.2, CY, { glow: true }); k.box(0, 9.2, -2.6, 1.2, 0.8, 1.2, RD, { glow: true }); },
  /** 灯芯碎片：架子上悬着一块会发光的晶体 */
  core(k) { const T = [0, 4.6, 0], B = [0, -4.2, 0], M = [0, 1, 2, 3].map((i) => { const a = i * PI / 2 + 0.3; return [Math.cos(a) * 1.7, i % 2 ? 0.5 : -0.4, Math.sin(a) * 1.7]; }); for (let i = 0; i < 4; i++) { k.tri(M[i], T, M[(i + 1) % 4], ON, true); k.tri(M[(i + 1) % 4], B, M[i], ON, true); } k.ring(0, 3.6, 0.4, MW, { glow: false, n: 18 }); k.ring(1.6, 3.0, 0.16, ON, { n: 18 }); for (let i = 0; i < 3; i++) { const a = i * 2.094; k.box(Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4, 0.7, 1.8, 0.7, MO); } },
  /** 记录器 */
  box(k) { Y(k, [[-2.2, 4, 4], [1.8, 4, 4], [2.6, 2.6, 2.6]], MO, { c: 0.3 }); for (const y of [-1, 0.9]) Y(k, [[y, 4.4, 4.4], [y + 0.5, 4.4, 4.4]], MD); Y(k, [[2.6, 0.5, 0.5], [5.4, 0.3, 0.3]], MG); k.box(0, 5.6, 0, 0.8, 0.8, 0.8, ON, { glow: true }); k.box(0, 0, 2.05, 1.8, 0.5, 0.2, ON, { glow: true }); },
  /** 铭牌：一块刻着名字的装甲板 */
  plate(k) { k.box(0, 0, 0, 7.4, 5, 0.5, MG, { c: 0.12 }); k.box(0, 0, 0.32, 6.6, 4.3, 0.14, MD, { c: 0.1 }); for (let i = 0; i < 6; i++) { const w = [4.8, 5.4, 4.2, 5.6, 5.0, 3.0][i]; k.box((w - 5.6) / 2, 1.6 - i * 0.62, 0.42, w, 0.16, 0.06, ON, { glow: true, c: 0.01 }); } },
  /** 热泉口：冰面上唯一暖和的地方 */
  vent(k) { Y(k, [[-2, 13, 13], [1.2, 12, 12], [2.6, 8.4, 8.4], [2.2, 6.4, 6.4], [-0.5, 6, 6]], MG); for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.box(Math.cos(a) * 5.4, 2.2, Math.sin(a) * 5.4, 1.4, 1.6, 1.4, MO); } k.ring(2.75, 4.1, 0.5, AM, { n: 20 }); Y(k, [[0.4, 5.6, 5.6], [0.9, 5.4, 5.4]], [2.2, 0.75, 0.16], { glow: true }); },
  /** 冷却阀 */
  valve(k) { Y(k, [[-2, 9, 9], [1, 9, 9], [1.8, 6, 6]], MD); Y(k, [[1.5, 3.4, 3.4], [8, 3.2, 3.2]], MW); k.loft([[-7, 3, 3, 0, 8.6], [7, 3, 3, 0, 8.6]], MW, { c: 0.36 }); for (const z of [-6.6, 6.2]) k.loft([[z, 4, 4, 0, 8.6], [z + 0.8, 4, 4, 0, 8.6]], MO, { c: 0.36 }); k.ring(12.6, 3.2, 0.6, MO, { glow: false, n: 20 }); for (let i = 0; i < 3; i++) { const a = i * PI / 3; k.loft([[-3, 0.35, 0.35, 0, 0], [3, 0.35, 0.35, 0, 0]], MO, { rot: 0, o: [0, 12.6, 0], c: 0.2 }); } Y(k, [[9.6, 1, 1], [12.8, 1, 1]], MG); k.box(0, 5, 1.75, 1.4, 1.4, 0.2, CY, { glow: true }); },
  /** 控制台 */
  desk(k) { Y(k, [[-2, 5, 5], [0.6, 5, 5], [1.2, 2.4, 2.4], [5.4, 2, 2], [6.2, 4.4, 3]], MW); k.box(0, 6.5, 0.2, 3.6, 0.2, 2.2, CY, { glow: true }); k.ring(0.9, 3.6, 0.3, CY, { n: 18 }); },
  /** 虫巢（foes/nest.js 用） */
  nest(k) { const N = 7; Y(k, [[-2, 17, 17], [1.4, 14, 14], [4.4, 8.6, 8.6]], [0.055, 0.05, 0.055]); for (let i = 0; i < N; i++) { const a = (i / N) * 2 * PI, c = Math.cos(a), s = Math.sin(a), h = [13, 9, 15, 10, 12, 8, 14][i]; Y(k, [[0, 3.4, 3.4, c * 6.4, s * 6.4], [h * 0.5, 2.6, 2.6, c * 5.8, s * 5.8], [h, 0.4, 0.4, c * 2.4, s * 2.4]], i % 2 ? [0.24, 0.05, 0.03] : [0.07, 0.065, 0.07]); k.box(c * 7.6, 2.4, s * 7.6, 1.2, 0.8, 1.2, RD, { glow: true }); } Y(k, [[3.6, 5.4, 5.4], [7.2, 6.4, 6.4], [10.6, 2.6, 2.6]], [2.6, 0.42, 0.12], { glow: true }); k.ring(5.6, 5.2, 0.5, [0.2, 0.05, 0.03], { glow: false, n: 14 }); },
};
/** 道具材质：和灯站同一套，换成世界坐标，矮东西也不会发黑 */
let mat = null; const matOf = (W) => { if (!mat) { mat = propMaterial(W); mat.vertexShader = "varying vec3 vP, vN, vC; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); vP = q.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; gl_Position = projectionMatrix * viewMatrix * q; }"; mat.fragmentShader = mat.fragmentShader.replace("smoothstep(0.0, 22.0, vP.y)", "smoothstep(-3.0, 5.0, vP.y)"); } return mat; };
const geo = {}; const geom = (kind) => { if (geo[kind]) return geo[kind]; const k = new Kit3(), mk = (P, C) => { if (!P.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; }; BUILD[kind](k); return (geo[kind] = [mk(k.P, k.C), mk(k.g, k.gc)]); };
/** 造一个道具的网格组；userData.glow.color 可以随时改亮度和颜色 */
export function propMesh(W, kind) {
  const g = new THREE.Group(), [a, b] = geom(kind); if (a) { const m = new THREE.Mesh(a, matOf(W)); m.castShadow = true; m.frustumCulled = false; g.add(m); }
  const gm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }); if (b) { const m = new THREE.Mesh(b, gm); m.frustumCulled = false; g.add(m); } g.userData.glow = gm; return g;
}
const HOVER = { core: 7, box: 5.5, plate: 6 }, SOLID = { gen: [7.4, 11], hauler: [6.4, 9], vent: [0, 0], valve: [4.6, 12], desk: [2.4, 6] }, COL = { core: [1.0, 1.9, 2.3], box: [2.6, 1.2, 0.3], plate: [1.5, 1.9, 2.1] };

export function createProps(W, G) {
  const pool = {}, list = [], K = {
    list,
    /** 放一个道具。返回 { p, kind, g, yaw, sc, on, gone() } */
    put(kind, x, z, o = {}) { const L = (pool[kind] ||= []), g = L.pop() || propMesh(W, kind); g.visible = true; G.scene.add(g); const q = { kind, g, p: o.p || new V(x, HOVER[kind] || 0, z), yaw: o.yaw ?? R() * 6.28, sc: o.sc || 1, t: R() * 9, col: o.col || COL[kind] || ON, k: 1, on: true, gone() { if (!q.on) return; q.on = false; g.visible = false; G.scene.remove(g); L.push(g); const i = list.indexOf(q); if (i >= 0) list.splice(i, 1); if (q.body) { const j = G.world.dyn.indexOf(q.body); if (j >= 0) G.world.dyn.splice(j, 1); } } }; const s = SOLID[kind]; if (s && s[0]) { q.body = { p: q.p, r: s[0] * q.sc, h: s[1] * q.sc }; G.world.dyn.push(q.body); } list.push(q); draw(q); return q; },
    clear() { for (const q of [...list]) q.gone(); G.world.dyn && (G.world.dyn.length = 0); },
    update(dt) { for (const q of list) { q.t += dt; if (HOVER[q.kind]) { q.yaw += dt * 0.9; } draw(q); } },
  };
  const draw = (q) => { const h = HOVER[q.kind]; q.g.position.set(q.p.x, (h ? q.p.y + Math.sin(q.t * 1.7) * 0.7 : q.p.y + (q.kind === "hauler" ? 0.6 + Math.sin(q.t * 1.3) * 0.35 : 0)), q.p.z); q.g.rotation.y = q.yaw; q.g.scale.setScalar(q.sc); const u = q.k * (0.85 + Math.sin(q.t * 3.1) * 0.15); q.g.userData.glow.color.setRGB(q.col[0] * u, q.col[1] * u, q.col[2] * u); };
  return K;
}

// ———————————————— 环境灾害 ————————————————
/** 名称、提示（出现时说一次） */
export const HAZ = {
  storm: ["雷暴", "地上亮起白圈就离开，闪电会劈在圈里，敌人站进去也一样挨劈"],
  dust: ["沙卷", "沙卷会自己走。被卷进去会受伤、被抛上天"],
  jets: ["喷发", "地面发红就躲开，岩浆柱下一秒就冲上来"],
  pulse: ["共振", "水晶每隔一会儿放出一圈光浪，跳起来或者飞起来躲"],
  cold: ["寒潮", "寒潮来的时候站到热泉口旁边，不然装甲会一直掉"],
  debris: ["坠落", "天上的残骸在往下掉，看见落点的红圈就跑"],
  wells: ["重力井", "黑色的漩涡会把你往里拖，别靠近中心"],
};
export function createHazard(G, props) {
  let kind = null, rate = 1, t = 0, L = [], ph = 0, vents = []; const fx = G.fx, a1 = new V(), a2 = new V(), pl = G.pl, ok = (x, z) => { const l = Math.hypot(x, z), m = G.R - 6; return l > m ? [x * m / l, z * m / l] : [x, z]; };
  /* 每种灾害第一次遇到时，说一次怎么躲 */
  const teach = (k) => { if (!HAZ[k]) return; let S = {}; try { S = JSON.parse(localStorage.getItem("wx.mech.hz")) || {}; if (S[k]) return; S[k] = 1; localStorage.setItem("wx.mech.hz", JSON.stringify(S)); } catch {} G.later(1.2, () => G.hint && G.hint(HAZ[k][1])); };
  const strike = (c, r, dmg, h) => { G.area(c, r, dmg, h, true); G.blast && G.blast(c, r, 70); };
  const ahead = (T, s) => { const k = R() < 0.6 ? T * rr(0.3, 1) : 0; return ok(pl.p.x + pl.v.x * k + rr(-s, s), pl.p.z + pl.v.z * k + rr(-s, s)); };
  const H = {
    get kind() { return kind; }, vents: () => vents,
    set(k, r = 1) { if (k !== kind) { L.length = 0; ph = 0; } kind = k; teach(k); rate = r * (G.mods && G.mods.has("calamity") ? 1.6 : 1); t = k === "cold" ? 14 : 2.5; if (k === "dust") while (L.length < 2 + Math.round(rate)) { const a = R() * 6.28; L.push({ p: new V(pl.p.x + Math.sin(a) * 130, 0, pl.p.z + Math.cos(a) * 130), a: R() * 6.28, cd: 0 }); } },
    /** 重力井的位置由关卡给 */
    wells(P) { kind = "wells"; teach("wells"); rate = 1; L = P.map(([x, z]) => ({ p: new V(x, 14, z), cd: 0, t: R() * 9 })); },
    heatAt(P) { vents = P; }, off() { kind = null; L.length = 0; vents = []; ph = 0; },
    update(dt) {
      if (!kind || G.mode !== "play") return; t -= dt * rate;
      if (kind === "storm") { if (t <= 0) { t = rr(2.2, 3.6); const n = R() < 0.35 ? 3 : 1; for (let i = 0; i < n; i++) { const [x, z] = i ? ok(pl.p.x + rr(-46, 46), pl.p.z + rr(-46, 46)) : ahead(1.1, 6), c = new V(x, 0, z); fx.marker(c, 10, 1.15); G.later(1.15, () => { if (G.mode !== "play") return; for (let j = 0; j < 2; j++) G.bolt(a1.set(x + rr(-40, 40), 260, z + rr(-40, 40)).clone(), new V(x, 1, z), 2.6, [2.4, 2.8, 4.2]); fx.boom(new V(x, 3, z), 1.1, [0.7, 1.0, 1.7]); fx.splash(c, 2.2); G.sfx("bolt", c, 1); G.shake(0.6, c); strike(c, 10, 46, 260); }); } } }
      else if (kind === "jets") { if (t <= 0) { t = rr(1.7, 2.9); const n = 1 + Math.floor(R() * 2); for (let i = 0; i < n; i++) { const [x, z] = i ? ok(pl.p.x + (R() < 0.5 ? -1 : 1) * rr(30, 60), pl.p.z + (R() < 0.5 ? -1 : 1) * rr(30, 60)) : ahead(1.2, 5), c = new V(x, 0, z), o = { p: c, t: 0, d: 0 }; fx.marker(c, 9, 1.25); L.push(o); } } for (let i = L.length - 1; i >= 0; i--) { const o = L[i], p = o.p; o.t += dt; if (o.t < 1.25) { if (R() < dt * 30) fx.emit(p.x + rr(-6, 6), 1, p.z + rr(-6, 6), 0, rr(6, 14), 0, 0.7, 0.8, 0.2, 2, 4, 1.2, 0.2); } else if (o.t < 2.5) { if (!o.d) { o.d = 1; G.sfx("burst", p, 0.8); G.shake(0.5, p); fx.boom(new V(p.x, 5, p.z), 0.9, [1.1, 0.4, 0.08]); } const h = 46 * sm((o.t - 1.25) * 4); for (let j = 0; j < 2; j++) fx.emit(p.x + rr(-3, 3), rr(1, h * 0.4), p.z + rr(-3, 3), rr(-6, 6), rr(38, 70), rr(-6, 6), rr(0.5, 0.9), rr(2.4, 4.6), 1.2, 1, 0.62, 0.15, 0.025, { grav: 60 }); fx.line(a1.set(p.x, 0, p.z), a2.set(p.x, h, p.z), 6, 2.4, 0.55, 0.14, 0.025, 0); if ((o.h = (o.h || 0) - dt) <= 0) { o.h = 0.45; strike(p, 9, 42, 44); } } else L.splice(i, 1); } }
      else if (kind === "pulse") { if (t <= 0) { t = rr(5.5, 7.5); const a = R() * 6.28, d = rr(55, 95), [x, z] = ok(pl.p.x + Math.sin(a) * d, pl.p.z + Math.cos(a) * d), c = new V(x, 0, z); fx.marker(c, 12, 1.3); G.sfx("charge", c, 0.8); G.threat(c); G.later(1.3, () => { if (G.mode !== "play") return; fx.ball(new V(x, 3, z), 3, 30, 0.5, [0.5, 1.9, 1.7], 0.9, 0.06); G.sfx("burst", c, 0.7); G.wave(c, 210, 64, 34); }); } }
      else if (kind === "debris") { if (t <= 0) { t = rr(5, 7.5); G.sfx("rumble", null, 0.5); const n = 4 + Math.floor(R() * 4); for (let i = 0; i < n; i++) G.later(i * 0.22, () => { if (G.mode !== "play") return; const [x, z] = i % 3 ? ok(pl.p.x + rr(-60, 60), pl.p.z + rr(-60, 60)) : ahead(1.4, 5), c = new V(x, 0, z), o = { p: c, t: 0, T: 1.45, f: new V(rr(-0.5, 0.5), 1, rr(-0.5, 0.5)).normalize() }; fx.marker(c, 11, o.T); L.push(o); }); } for (let i = L.length - 1; i >= 0; i--) { const o = L[i]; o.t += dt; const u = o.T - o.t; a1.copy(o.p).addScaledVector(o.f, Math.max(0, u) * 190); a2.copy(a1).addScaledVector(o.f, 34); fx.line(a1, a2, 4.4, 0.6, 1.9, 0.62, 0.2, 0); fx.line(a1, a2.copy(a1).addScaledVector(o.f, 9), 6.5, 5, 0.25, 0.2, 0.2, 0); if (u <= 0) { L.splice(i, 1); const q = o.p.clone().setY(2); fx.boom(q, 2, [1.4, 0.55, 0.2]); fx.debris(q, 14, 40); fx.splash(o.p, 2.4); G.sfx("boom2", q, 0.9); G.shake(0.8, q); strike(o.p, 11, 52, 26); } } }
      else if (kind === "dust") for (const o of L) { const p = o.p, dx = pl.p.x - p.x, dz = pl.p.z - p.z, d = Math.hypot(dx, dz) || 1; o.a += rr(-1, 1) * dt * 2.4; const v = 15 * (0.8 + rate * 0.2); p.x += (Math.sin(o.a) * v + (dx / d) * 9) * dt; p.z += (Math.cos(o.a) * v + (dz / d) * 9) * dt; if (d > 260) { const a = R() * 6.28; p.set(pl.p.x + Math.sin(a) * 170, 0, pl.p.z + Math.cos(a) * 170); } G.world.push(p, 6, 2); const n = d < 200 ? 4 : 1; for (let i = 0; i < n; i++) { const h = R(), a = G.time * 7 + h * 9 + R() * 0.8, r = 3 + h * 15; fx.emit(p.x + Math.cos(a) * r, h * 62, p.z + Math.sin(a) * r, -Math.sin(a) * 26, 12, Math.cos(a) * 26, rr(0.5, 0.9), 3 + h * 5, 7 + h * 9, 7, 0.62, 0.36, 0.20); } o.cd -= dt; if (d < 13 && o.cd <= 0 && pl.p.y < 55) { o.cd = 1.6; if (G.hurt(30, p, 0.6)) { pl.v.y = Math.max(pl.v.y, 34); pl.grounded = false; G.sfx("whoosh", null, 1); } } else if (d < 46) { pl.v.x -= (dx / d) * 18 * dt; pl.v.z -= (dz / d) * 18 * dt; } }
      else if (kind === "wells") for (const o of L) { o.t += dt; const p = o.p, dx = p.x - pl.p.x, dz = p.z - pl.p.z, d = Math.hypot(dx, dz) || 1; for (let i = 0; i < 3; i++) { const a = o.t * (1.6 - i * 0.4) + i * 2.1, r = 9 + i * 9, N = 14; for (let j = 0; j < N; j++) if ((j + i) % 3) { const A = a + (j / N) * 6.283, B = A + 0.36, y = p.y + Math.sin(A * 2 + i) * 2; fx.line(a1.set(p.x + Math.cos(A) * r, y, p.z + Math.sin(A) * r), a2.set(p.x + Math.cos(B) * r, y, p.z + Math.sin(B) * r), 0.7, 0.4, 1.1 - i * 0.2, 0.22, 0.55 - i * 0.1, 0); } } if (R() < dt * 26) { const a = R() * 6.28, r = rr(26, 60); fx.emit(p.x + Math.cos(a) * r, rr(2, 30), p.z + Math.sin(a) * r, -Math.cos(a) * r * 1.3, 0, -Math.sin(a) * r * 1.3, 0.7, 1.6, 0.3, 0, 1.4, 0.35, 0.7); } o.cd -= dt; if (d < 96) { const k = (1 - d / 96) * 62; if (!(pl.dash > 0)) { pl.v.x += (dx / d) * k * dt; pl.v.z += (dz / d) * k * dt; } if (d < 14 && o.cd <= 0 && pl.p.y < 45) { o.cd = 0.8; G.hurt(38, p, 0.2); G.sfx("burst", p, 0.5); } } for (const f of G.foes) if (f.on && f.light && f.p.distanceTo(p) < 34) f.p.lerp(p, dt * 1.5); }
      else if (kind === "cold") { if (ph === 0 && t <= 0) { ph = 1; t = 6 * rate; G.warn("寒潮要来了 —— 找热泉口"); G.sfx("alarm", null, 0.6); } else if (ph === 1) { if (t <= 0) { ph = 2; t = 9 * rate; G.sfx("wind", null, 1); } } else if (ph === 2) { for (let i = 0; i < 5; i++) fx.emit(pl.p.x + rr(-70, 70), pl.p.y + rr(0, 40), pl.p.z + rr(-70, 70), 95, rr(-16, 2), 38, 0.8, rr(0.7, 1.6), rr(1, 3), 3, 1.1, 1.25, 1.5); const warm = vents.some((q) => Math.hypot(q.x - pl.p.x, q.z - pl.p.z) < 34); H.freeze = !warm; if (!warm && !pl.dead) { const d = pl.max * 0.034 * G.easy * dt; pl.hp = Math.max(1, pl.hp - d); G.dmgTaken += d; if (pl.hp <= 1.5) G.hurt(20, a1.copy(pl.p).add(a2.set(1, 0, 0)), 0); if ((o_ -= dt) <= 0) { o_ = 2; G.hud.toast("装甲正在结冰 —— 快去热泉口", 1.4); G.sfx("hurt", null, 0.4); } } if (t <= 0) { ph = 0; t = 19; H.freeze = false; } } }
    },
  }; let o_ = 0; return H;
}
