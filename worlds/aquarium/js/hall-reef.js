// 珊瑚厅：盐度、钙、日光与蓝光巡检、喂鱼、种珊瑚断枝
import * as THREE from "three";
import { Hall, clamp, lerp, U, T } from "./hall.js";
import { makeBackdrop, makeShafts, makeSnow } from "./stage.js";
import { F, sea, liveRock, makeCoral, coralGeo } from "./corals.js";
import { Geo, fbm3, col } from "./gfx.js";
import { pre, rocks, rockList, rockMats, tex } from "./real.js";
import { School, Food } from "./fish.js";
import "./seafish.js";
import { prePhoto } from "./photofish.js";

export const FRAGS = {
  staghorn: { n: "鹿角珊瑚", v: [{ c: "#5d4f86", t: "#cfc8dc" }, { c: "#3f6c94", t: "#c4d8e0" }, { c: "#a65a70", t: "#ecd2d4" }] }, table: { n: "桌面轴孔珊瑚", v: [{ c: "#5c7a60", t: "#cfdcc0" }, { c: "#8a6238", t: "#e6d3a4" }] }, brain: { n: "脑珊瑚", v: [{ c: "#6e4a34", t: "#7fa06a" }, { c: "#5e3f4c", t: "#b8845c" }] },
  torch: { n: "火炬珊瑚", v: [{ c: "#4c5a34", t: "#c2c878" }, { c: "#64452f", t: "#d9b25c" }] }, zoa: { n: "纽扣珊瑚", v: [{}] }, fan: { n: "海扇", v: [{ c: "#9c4462", t: "#d8b89c" }, { c: "#a8702c", t: "#e2cf94" }] }, leather: { n: "皮革珊瑚", v: [{ c: "#a88462", t: "#e4d6b4" }] }, plate: { n: "蔷薇珊瑚", v: [{ c: "#7e4632", t: "#c08c62" }, { c: "#54466e", t: "#a698b8" }] },
};
// 初始布景：[种类, 变体, 正面 x, 从上往下落点 z, 大小, 朝向]
const START = [["table", 0, -1.02, 0.35, 0.95], ["staghorn", 0, 0.95, 0.1, 1.05], ["brain", 0, 0.62, 1.35, 0.8], ["torch", 0, -0.35, 1.25, 1.0], ["zoa", 0, 1.42, 1.5, 0.85], ["plate", 0, -1.5, 1.35, 0.85], ["leather", 0, 1.75, 0.5, 0.95], ["fan", 0, -0.2, -0.7, 1.35], ["plate", 1, -1.35, -1.15, 0.8], ["fan", 1, -1.75, -1.6, 1.1], ["staghorn", 2, 1.75, -1.35, 0.95], ["torch", 1, 0.95, -0.95, 0.9], ["leather", 0, -0.75, -0.55, 0.7], ["staghorn", 1, -2.6, 0.6, 1.1], ["brain", 1, -3.1, 1.6, 0.95], ["staghorn", 2, 3.0, 0.3, 1.2], ["torch", 1, 2.7, 1.5, 1.05], ["fan", 1, 3.7, -0.2, 1.5], ["table", 1, 4.6, 0.8, 1.15], ["plate", 1, -4.4, 1.0, 1.15], ["zoa", 0, -5.4, 1.5, 1.1], ["staghorn", 1, -5.9, 0.4, 1.3], ["leather", 0, 5.9, 1.0, 1.2], ["leather", 0, -0.95, 1.35, 0.5], ["plate", 0, 0.35, 0.05, 0.6], ["zoa", 0, -0.7, 1.55, 0.6], ["table", 1, 1.35, 0.75, 0.5], ["staghorn", 2, -1.35, 0.85, 0.55], ["brain", 1, 0.2, 1.75, 0.45], ["leather", 0, 0.75, -1.3, 0.8], ["table", 0, 1.3, -1.6, 0.75], ["plate", 0, -2.2, 0.95, 0.7], ["table", 0, -2.9, -0.4, 0.95], ["staghorn", 0, -3.7, 0.2, 0.9], ["leather", 0, -4.0, 1.6, 0.6], ["brain", 0, 3.4, 1.55, 0.6], ["zoa", 0, 2.2, 1.55, 0.7], ["plate", 1, 3.3, 0.7, 0.8], ["torch", 0, 4.2, 1.35, 0.8], ["fan", 0, 2.5, -1.2, 1.1], ["staghorn", 0, 5.3, 0.5, 0.95], ["table", 1, -5.1, 0.5, 0.9], ["table", 0, -2.0, -1.7, 0.8]];
const ROCKS = [[-1.0, 0.35, 0.1, 1.05], [0.95, 0.25, -0.1, 1.15], [0.1, 0.05, 0.95, 0.7], [-0.3, 1.1, -1.2, 1.15], [1.0, 1.35, -1.5, 0.95], [-2.6, 0.2, 0.2, 1.15], [2.9, 0.3, -0.2, 1.25], [-3.4, 0.9, -1.2, 1.3], [3.8, 1.0, -1.4, 1.3], [-4.6, 0.1, 0.3, 1.1], [4.9, 0.1, 0.2, 1.1], [-6.0, 0.4, -0.5, 1.35], [6.2, 0.4, -0.4, 1.4], [-1.75, 2.0, -1.7, 1.05], [-2.05, 3.05, -2.0, 0.85], [-2.9, 2.0, -2.1, 1.2], [2.1, 1.9, -1.9, 0.95], [3.6, 2.2, -2.2, 1.1], [1.7, -0.1, 1.2, 0.55], [-1.7, -0.1, 1.2, 0.6], [-3.1, -0.15, 1.4, 0.55], [2.7, -0.1, 1.3, 0.6]];

export class ReefHall extends Hall {
  static pre() { return Promise.all([rocks(), pre("sandc", "sandn", "reefc", "reefn"), prePhoto(["clown", "bluetang", "yellowtang", "gramma", "chromis"])]); }
  constructor(ctx) {
    super(ctx, "reef"); this.name = "珊瑚厅"; this.water = { ck: 5.5, cc: "#eaf8ff", surf: 9 };
    this.tools = [{ id: "water", n: "调水", i: "drop" }, { id: "blue", n: "蓝光", i: "lamp" }, { id: "feed", n: "喂鱼", i: "feed" }, { id: "plant", n: "种珊瑚", i: "coral" }];
    const s = this.scene; s.fog = new THREE.Fog("#2c6f92", 10, 24); s.background = new THREE.Color("#0a3a5a");
    this.bd = makeBackdrop(s, { z: -4.2, top: "#6fb4cc", mid: "#2a7298", bot: "#123c58", rays: 0.4, glow: 0.2 }); this.sh = makeShafts(s, { z: 1.0, col: "#d8f4ff", k: 0.03 }); makeSnow(s, 110, { a: 0.3, size: 0.018 });
    this.lights({ sun: 4.2, hemi: 0.6, sky: "#a4cfe4", gnd: "#4a4438", front: 0.8, pos: [1.2, 9, 3.4], shadow: true, area: 7.5 });
    this.W = { env: null, night: 0, glow: 0, hide: [[0, 0.6, 0]], obst: [], ground: (x, z) => this.ground(x, z), onEat: () => this.onEat() }; this.corals = []; this.ph = 0; this.blue = 0;
  }
  ground(x, z) { return 0.16 + 0.035 * Math.sin(x * 1.3 + z * 0.9 + 1.0) + 0.03 * Math.sin(x * 0.55 - z * 0.7) + (z < 1.6 ? (1.6 - z) * 0.07 : 0); }
  /** 珊瑚一株一株先长好 */
  static bits() { return [...START.map(([kind, v], i) => () => coralGeo(kind, 5 + (i % 9) * 13, FRAGS[kind].v[v % FRAGS[kind].v.length])), () => coralGeo("anemone", 5)]; }
  *steps() {
    const s = this.scene, sand = new Geo(), c0 = col("#ffffff"), c1 = col("#d8d2c4");
    sand.grid(120, 40, (u, v) => { const x = (u - 0.5) * 18, z = Math.min(2.55, 2.75 - v * 7), dn = v < 0.02 ? 1.2 : 0; const n = fbm3(x * 1.3, z * 1.3, 0, 3, 4), rp = 0.018 * fbm3(x * 5, z * 5, 2, 2, 9); return { p: [x, this.ground(x, z) + rp + n * 0.05 - dn, z], c: c0.map((q, i) => q + (c1[i] - q) * clamp(0.4 + n + rp * 14, 0, 1)) }; });
    const sm = new THREE.Mesh(sand.build(), sea(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.25 }), { key: "sand", tri: { c: tex("sandc"), n: tex("sandn"), s: 0.62, k: 2.1, b: 0.55, g: [1.12, 1.03, 0.86], gk: 0.75 } })); sm.receiveShadow = true; s.add(sm);
    const rm = rockMats(sea, {}, { crust: 1, tri: { c: tex("reefc"), n: tex("reefn"), s: 0.85, k: 2.7, b: 1.15, g: [1, 1, 1], gk: 1 } }), G = rockList(); this.rocks = [];
    ROCKS.forEach(([x, y, z, k], i) => { const g = G[[2, 4, 7, 0, 5, 3, 6, 1][i % 8]], m = new THREE.Mesh(g, rm[g.userData.t]); m.position.set(x, y + this.ground(x, z) * 0.6, z); m.scale.setScalar(k * 0.98); m.rotation.set(((i * 37) % 7) * 0.12 - 0.36, i * 1.7, ((i * 53) % 9) * 0.16 - 0.6); m.castShadow = m.receiveShadow = true; m.updateMatrixWorld(); s.add(m); this.rocks.push(m); });
    this.solid = [...this.rocks, sm]; this.rc = new THREE.Raycaster(); let i = -1; yield;
    for (const [kind, v, x, z, k] of START) { i++; const h = this.drop(x, z); this.addCoral({ kind, v, x, y: h.y - 0.03, z, k, ry: i * 1.3, seed: 5 + (i % 9) * 13, n: [h.n.x * 0.35, 1, h.n.z * 0.35 + 0.12] }, i); yield; }
    const h = this.drop(0.12, 0.55); this.anem = makeCoral("anemone", 5, {}); this.anem.position.set(0.12, h.y - 0.02, 0.6); this.anem.scale.setScalar(1.25); this.anem.rotation.x = 0.25; s.add(this.anem); this.anemP = new THREE.Vector3(0.12, h.y + 0.55, 0.85);
    this.W.obst = ROCKS.filter((r) => r[1] > 0.5).map(([x, y, z, k]) => ({ x, y, z, r: k * 0.75 }));
    this.food = new Food(s, this.W); this.W.food = this.food; this.school = new School(s, this.W);
  }
  drop(x, z) { this.rc.set(_v.set(x, 7, z), _d.set(0, -1, 0)); const h = this.rc.intersectObjects(this.solid)[0]; return h ? { y: h.point.y, n: h.face.normal.clone().transformDirection(h.object.matrixWorld) } : { y: 0.2, n: new THREE.Vector3(0, 1, 0) }; }
  addCoral(o, i, grow) { const V = FRAGS[o.kind].v, m = makeCoral(o.kind, o.seed, V[(o.v || 0) % V.length]); m.position.set(o.x, o.y, o.z); q1.setFromUnitVectors(_u.set(0, 1, 0), _v.set(...(o.n || [0, 1, 0])).normalize()); m.quaternion.copy(q1); m.rotateY(o.ry || 0); m.userData.o = o; m.userData.g = grow ? 0.1 : 1; m.scale.setScalar(o.k * (o.g ?? 1)); this.scene.add(m); this.corals.push(m); m.visible = Math.abs(o.x) - 1.3 < this.ctx.stage.win.hx; return m; }
  sync() { for (const o of this.st.frags) if (!this.corals.some((m) => m.userData.o === o)) this.addCoral(o); if (!this.fishOk) { this.fishOk = 1; } this.school.sync(this.st.fish); for (const f of this.school.list) if (f.sp.id === "clown") f.home = (this.cHome ||= this.anemP.clone().add(new THREE.Vector3(0.3, 0.02, 0.18))); }
  onLayout(W) { for (const m of [...this.rocks, ...this.corals]) m.visible = Math.abs(m.position.x) - 1.3 < W.hx; this.bd.u.uY.value.set(W.y0, W.y1); if (this.school.list.length) for (const f of this.school.list) { f.pos.x = clamp(f.pos.x, this.B.x0 + 0.3, this.B.x1 - 0.3); f.wtT = 0; } this.shot = 1; }
  who(id) { return this.school.list.find((f) => f.sp.id === id) || null; }
  come(id) { const f = this.who(id), W = this.ctx.stage.win; if (f) { f.wt.set(W.cx + (Math.random() - 0.5) * 0.8, W.cy, T.Z1 - 0.7); f.wtT = 9; } }
  onEnter() { this.sync(); for (const f of this.school.list) if (f.home && !f._pl) { f._pl = 1; f.pos.copy(f.home).add(_v.set((Math.random() - 0.5) * 0.8, 0.2, 0.3)); } this.shot = 1; }
  onLeave() { F.uFluo.value = 0; F.uDay.value = 1; }
  onTool(id, o) { if (o === "blue" && id !== "blue" && this.job("check")) {} }
  setBlue(v) { this.st.blue = v; }
  prepare(job) { const S = this.st; if (job === "salt") S.salt = 36.8 + Math.random() * 0.8; if (job === "ca") S.ca = 365 + Math.random() * 15; if (job === "feed") { this.ate = 0; for (const f of S.fish) f.hunger = Math.max(f.hunger, 60); } if (job === "check") { const L = this.corals.filter((m) => m.position.x > this.B.x0 + 0.3 && m.position.x < this.B.x1 - 0.3 && !m.userData.o.frag).sort(() => Math.random() - 0.5), seen = L.filter((m) => { const s = this.ctx.stage.screen(_v.copy(m.position).add(_u.set(0, 0.25 * m.scale.x, 0))), h = this.ctx.stage.setRay(s.x, s.y).intersectObjects([...this.corals, ...this.rocks])[0]; return h && h.object === m; }); this.pale = [...seen, ...L.filter((m) => !seen.includes(m))].slice(0, 3); for (const m of this.pale) m.userData.sick = 1; this.found = 0; } if (job === "plant") {} }
  down(x, y) { this.held = { x, y }; if (this.tool === "feed") this.sprinkle(x, y); }
  move(x, y) { if (this.held) { this.held.x = x; this.held.y = y; } }
  up() { this.held = null; }
  sprinkle(x, y) { const p = this.ctx.stage.at(x, y, 0.6, _v); this.food.drop(clamp(p.x, this.B.x0 + 0.4, this.B.x1 - 0.4), 0.4 + Math.random() * 0.5, 8); this.ctx.audio.sprinkle(); this.ctx.audio.blip(0.05, 500); }
  onEat() { this.ate = (this.ate || 0) + 1; this.st.food = Math.min(100, this.st.food + 2.5); const need = Math.max(6, this.st.fish.length * 1.5); this.ctx.progress("reef.feed", this.ate / need); if (this.ate >= need) this.ctx.finish("reef.feed"); }
  hitCoral(x, y) { const r = this.ctx.stage.setRay(x, y), h = r.intersectObjects(this.corals)[0]; if (h) return h.object; let b = null, bd = 44; for (const m of this.corals) { const s = this.ctx.stage.screen(_v.copy(m.position).add(_u.set(0, 0.25 * m.scale.x, 0))), d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; b = m; } } return b; }
  tap(x, y) {
    if (this.tool === "blue") { let m = this.hitCoral(x, y); if (!m || !m.userData.sick) { let bd = 40; for (const q of this.corals) if (q.userData.sick) { const s = this.ctx.stage.screen(_v.copy(q.position).add(_u.set(0, 0.25 * q.scale.x, 0))), d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; m = q; } } } if (!m) return true; if (m.userData.sick) { m.userData.sick = 0; m.userData.cure = 1; this.found++; this.ctx.sparks.stars(_v.copy(m.position).add(_u.set(0, 0.3, 0.4)), 16, "#9affd0"); this.ctx.audio.happy(); this.ctx.toast("找到一株褪色的" + FRAGS[m.userData.kind].n + "，已挪到弱光区休养"); this.ctx.progress("reef.check", this.found / 3); if (this.found >= 3) this.ctx.finish("reef.check"); } else this.ctx.hint(this.st.blue ? "这株荧光很亮，很健康" : "先打开蓝光，再看谁不发光"); return true; }
    if (this.tool === "plant") { if (!this.ctx.game.holding) { this.ctx.hint("先在下面选一株断枝"); return true; } const h = this.ctx.stage.setRay(x, y).intersectObjects(this.rocks)[0]; if (!h) { this.ctx.hint("点在礁石上，珊瑚要固定在石头上才能长"); return true; }
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld), F0 = this.ctx.game.holding, o = { kind: F0.kind, v: F0.v, x: h.point.x, y: h.point.y - 0.02, z: h.point.z, k: 0.8, ry: Math.random() * 6, seed: 100 + Math.floor(Math.random() * 900), n: [n.x * 0.6, Math.max(0.5, n.y), n.z * 0.6], g: 0.42, frag: 1, t: Date.now() }; this.st.frags.push(o); this.addCoral(o, 0, true); this.shot = 1; this.ctx.game.usedFrag(); this.ctx.audio.place(); this.ctx.sparks.puff(h.point, 14, "#e8dcc0", 0.4, 1, 0.16); this.ctx.finish("reef.plant"); return true; }
    if (this.tool) return; const f = this.school.pick(x, y, this.ctx.stage.camera, innerWidth, innerHeight); if (f) { this.ctx.card(f.d.sp); return true; } const m = this.hitCoral(x, y); if (this.anem) { const s = this.ctx.stage.screen(this.anemP); if (Math.hypot(s.x - x, s.y - y) < 46) { this.ctx.card("anemone"); return true; } } if (m) { this.ctx.card(m.userData.kind); return true; }
    const p = this.ctx.stage.at(x, y, 1.5, _v); this.school.startle(p, 2.4); this.ctx.audio.tap(); return true;
  }
  update(dt, t) {
    const S = this.st, k = 1 - Math.exp(-dt * 2.2); this.blue = lerp(this.blue, S.blue ? 1 : 0, k); const b = this.blue; F.uFluo.value = b; F.uDay.value = 1 - b * 0.93;
    const L = this.L; L.sun.intensity = lerp(4.2, 0.5, b); L.sun.color.set("#f4fbff").lerp(_c.set("#2a3cff"), b); L.hemi.intensity = lerp(0.6, 0.5, b); L.hemi.color.set("#a4cfe4").lerp(_c.set("#1c2cff"), b); L.hemi.groundColor.set("#4a4438").lerp(_c.set("#0a0a3a"), b); L.front.intensity = lerp(0.8, 0.16, b); L.front.color.set("#cfe6ff").lerp(_c.set("#4a4cff"), b);
    const bu = this.bd.u; bu.uTop.value.set("#6fb4cc").lerp(_c.set("#1a2cc8"), b); bu.uMid.value.set("#2a7298").lerp(_c.set("#0c1688"), b); bu.uBot.value.set("#123c58").lerp(_c.set("#040838"), b); bu.uRays.value = lerp(0.4, 0.2, b); this.scene.fog.color.set("#2c6f92").lerp(_c.set("#0a1270"), b); this.sh.u.uK.value = lerp(0.03, 0.02, b); this.frame.bot.set("#2c6f92").lerp(_c.set("#1822b0"), b); this.frame.top.set("#8cc4d6").lerp(_c.set("#3a4cff"), b); this.scene.environmentIntensity = 1; U.uGlow.value = b * 0.35; U.uGlowCol.value.set("#5a7aff");
    this.fogTo(1.5, 15); this.W.night = 0; this.W.glow = b * 0.6;
    for (const m of this.corals) { const u = m.userData; u.pale.value = lerp(u.pale.value, u.sick ? 1 : 0, dt * (u.cure ? 0.8 : 3)); const g = u.o.frag ? clamp(0.42 + (Date.now() - u.o.t) / 864e5 * 0.12, 0.42, 1.15) : 1; if (u.g < 1) { u.g = Math.min(1, u.g + dt * 2); } const kk = u.o.k * g * (1 - Math.pow(1 - u.g, 3)); if (Math.abs(m.scale.x - kk) > 1e-4) m.scale.setScalar(kk); }
    this.school.update(dt, t); this.food.update(dt, t); if (this.food.wasted) this.food.wasted = 0;
    const sh = this.L.sun.shadow; sh.autoUpdate = false; this.shT = (this.shT || 0) - dt; if (this.shot || this.shT < 0) { sh.needsUpdate = true; this.shot = 0; this.shT = this.ctx.stage.q.level > this.ctx.stage.q.levels.length * 0.5 ? 1e9 : 0.25; }
    if (this.job("salt")) { const ok = Math.abs(S.salt - 35) < 0.35; this.okS = ok && !this.pour ? (this.okS || 0) + dt : 0; this.ctx.progress("reef.salt", ok ? 0.6 + this.okS * 0.4 : clamp(1 - Math.abs(S.salt - 35) / 3, 0, 1) * 0.6); if (this.okS > 1) this.ctx.finish("reef.salt"); }
    if (this.job("ca")) { const ok = S.ca >= 410 && S.ca <= 450; this.okC = ok && !this.pour ? (this.okC || 0) + dt : 0; this.ctx.progress("reef.ca", ok ? 0.6 + this.okC * 0.4 : clamp((S.ca - 350) / 60, 0, 1) * 0.6); if (this.okC > 1) this.ctx.finish("reef.ca"); }
    if (this.pour) { const r = { fresh: ["salt", -0.42], salt: ["salt", 0.42], ca: ["ca", 13] }[this.pour]; S[r[0]] = clamp(S[r[0]] + r[1] * dt, r[0] === "ca" ? 330 : 31, r[0] === "ca" ? 500 : 39.5); if (Math.random() < dt * 22) this.ctx.sparks.puff(_v.set(lerp(-0.8, 0.8, Math.random()), this.B.y1 - 0.5, 1.2), 2, this.pour === "ca" ? "#ffffff" : this.pour === "salt" ? "#e8f4ff" : "#9adfff", 0.5, 2.2, 0.35); }
  }
  gauges() { const S = this.st; return [["饱腹", S.food], ["盐度", clamp(100 - Math.abs(S.salt - 35) * 22, 4, 100), S.salt.toFixed(1)], ["钙", clamp(100 - Math.max(0, 410 - S.ca, S.ca - 450) * 1.2, 4, 100), String(Math.round(S.ca))]]; }
}
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3(), q1 = new THREE.Quaternion(), _c = new THREE.Color(); void T;
