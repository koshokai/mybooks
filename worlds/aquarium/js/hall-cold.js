// 冷海厅：帝王蟹、松叶蟹、美洲螯龙虾。调冷水机、逐只喂食、守着脱壳、给打架的龙虾放隔板
import * as THREE from "three";
import { Hall, clamp, lerp, U, ZF } from "./hall.js";
import { makeBackdrop, makeShafts, makeSnow } from "./stage.js";
import { sea, tube } from "./corals.js";
import { Geo, fbm3, noise3, col, smooth, rng } from "./gfx.js";
import { pre, rocks, rockList, rockMats, tex } from "./real.js";
import { ColdCrab, COLD, coldGeo, coldMat } from "./cold-animals.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), L3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp(t, 0, 1));
let plM = null;
/** 羽毛海葵：光滑的柱体，顶上是分瓣的口盘和密密的细触手 */
export function plumose(seed, c0 = "#c9beb0", c1 = "#f0ece4") {
  const R = rng(seed), g = new Geo(), a0 = col(c0), a1 = col(c1), H = 0.40 + R() * 0.16, bx = (R() - 0.5) * 0.16, bz = (R() - 0.5) * 0.08, cx = (y) => bx * (y / H) ** 2, cz = (y) => bz * (y / H) ** 2;
  g.grid(26, 30, (u, v) => { const a = v * 6.2832, r = 0.135 * (1.3 - 0.42 * smooth(0, 0.22, u) + 0.5 * Math.pow(u, 5)) * (1 + 0.05 * noise3(u * 7, Math.cos(a) * 2, Math.sin(a) * 2, seed)), y = u * H; return { p: [Math.cos(a) * r + cx(y), y, Math.sin(a) * r + cz(y)], c: L3(a0, a1, 0.1 + u * 0.3 + 0.35 * noise3(u * 14, a * 2, 0, seed)), A: u * u * 0.3 }; });
  // 口盘分成几瓣，瓣缘往外翻，细触手从瓣面一直铺到外沿下方，整体是蓬松的一团
  const lob = (a) => 1 + 0.2 * Math.sin(a * 4 + seed) + 0.1 * Math.sin(a * 9 + seed * 2), surf = (q, a) => { const l = lob(a), t = q * 1.95, r = 0.225 * l * Math.sin(Math.min(t, 1.95)) * (1 + 0.1 * q), y = H + 0.03 + 0.15 * Math.cos(t) * (0.8 + 0.25 * Math.sin(a * 4 + seed)) - 0.05 * (1 - q) * (1 - q); return [Math.cos(a) * r + bx, y, Math.sin(a) * r + bz]; };
  g.grid(12, 56, (u, v) => { const p = surf(u, v * 6.2832); return { p, c: L3(a0, a1, 0.25), A: 0.35 }; });
  for (let i = 0; i < 2100; i++) { const q = Math.pow((i + 20) / 2120, 0.62), a = i * 2.39996 + R() * 0.3, p = V(...surf(q, a)), e = V(...surf(Math.min(1.02, q + 0.02), a)).sub(V(...surf(q - 0.02, a))), n = V(Math.cos(a) * -e.y, Math.hypot(e.x, e.z), Math.sin(a) * -e.y); if (n.lengthSq() < 1e-9) n.set(0, 1, 0); n.normalize(); n.x += (R() - 0.5) * 0.9; n.z += (R() - 0.5) * 0.9; n.y += (R() - 0.35) * 0.5; n.normalize(); const L = 0.06 + 0.08 * R(); tube(g, [p, p.clone().addScaledVector(n, L * 0.5), p.clone().addScaledVector(n, L).add(V((R() - 0.5) * 0.02, -0.018 * q, (R() - 0.5) * 0.02))], (s) => 0.0046 * (1 - s * 0.75), (s) => L3(a0, a1, 0.35 + s * 0.75).map((x) => x * (0.55 + 0.45 * s)), { sides: 3, cap: false, A: (s) => 0.35 + s * 0.7 }); }
  plM ||= sea(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, envMapIntensity: 0.35 }), { key: "plum", trans: 0.22 }); const m = new THREE.Mesh(g.build(), plM); m.castShadow = true; m.receiveShadow = true; return m;
}
function gridTex() { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, 64, 64); x.fillStyle = "#fff"; x.fillRect(0, 0, 64, 11); x.fillRect(0, 0, 11, 64); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
/** 隔离网罩：养殖场里常见的塑料网筐，倒扣过来 */
function makeCage(w, h, d) {
  const g = new THREE.Group(), t = gridTex(), side = (a, b) => { const q = t.clone(); q.needsUpdate = true; q.repeat.set(Math.round(a / 0.075), Math.round(b / 0.075)); return new THREE.Mesh(new THREE.PlaneGeometry(a, b), new THREE.MeshStandardMaterial({ color: "#59686c", alphaMap: q, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 })); };
  for (const s of [1, -1]) { const a = side(w, h); a.position.set(0, h / 2, (s * d) / 2); g.add(a); const b = side(d, h); b.rotation.y = Math.PI / 2; b.position.set((s * w) / 2, h / 2, 0); g.add(b); } const top = side(w, d); top.rotation.x = -Math.PI / 2; top.position.y = h; g.add(top);
  const bm = new THREE.MeshStandardMaterial({ color: "#46545a", roughness: 0.55 }), bar = (x, y, z, a, b, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), bm); m.position.set(x, y, z); g.add(m); }; for (const s of [1, -1]) { for (const y of [0.012, h]) { bar(0, y, (s * d) / 2, w, 0.028, 0.028); bar((s * w) / 2, y, 0, 0.028, 0.028, d); } for (const q of [1, -1]) bar((s * w) / 2, h / 2, (q * d) / 2, 0.028, h, 0.028); } g.traverse((o) => { o.castShadow = true; }); return g;
}
const OBS = [[-1.75, -0.95, 0.42], [1.9, -1.3, 0.5], [-3.6, -0.5, 0.7], [3.9, -0.7, 0.7], [0.15, -2.35, 0.4]];
export class ColdHall extends Hall {
  static pre() { return Promise.all([rocks(), pre("sandc", "sandn", "reefc", "reefn")]); }
  constructor(ctx) {
    super(ctx, "cold"); this.name = "冷海厅"; this.winW = 2.95; this.landH = 4.3; this.glowK = 1.8; this.water = { ck: 1.3, cc: "#cfe6ea", surf: 30 }; this.bloom = [0.22, 0.95];
    this.tools = [{ id: "temp", n: "调温", i: "snowf" }, { id: "feed", n: "喂食", i: "feed" }, { id: "cage", n: "隔离罩", i: "cage" }, { id: "wall", n: "隔板", i: "wall" }];
    this.list = []; this.bits = []; const s = this.scene; this.fc = new THREE.Color("#16343f"); s.fog = new THREE.Fog(this.fc, 12, 24);
    this.bd = makeBackdrop(s, { z: -9, top: "#3d7280", mid: "#1f4a57", bot: "#0c2028", rays: 0.8, glow: 0.35, w: 80, h: 40, s: 0.6 });
    this.lights({ sun: 3.6, sunC: "#e6f2f4", sky: "#8fb8c4", gnd: "#2a2f2c", hemi: 0.75, front: 0.75, frontC: "#c4dce4", pos: [1.6, 9, 3.2], shadow: true, area: 9 }); this.L.sun.shadow.mapSize.set(2048, 2048); this.L.sun.target.position.set(0, 0.6, 0); this.frame.bot.set("#24525f"); this.frame.top.set("#5c97a4");
    makeShafts(s, { z: 1.2, col: "#bfe0e6", k: 0.03 }); makeSnow(s, 240, { col: "#cfe0e2", size: 0.014, a: 0.4, box: [16, 8, 7] }); this.build();
  }
  ground(x, z) { const b = Math.max(0, 1.0 - z); return 0.17 + 0.24 * Math.pow(b, 1.25) + 0.05 * Math.sin(x * 1.3 + z * 0.8) * smooth(0, 1, b) + 0.03 * noise3(x * 1.6, z * 1.6, 0, 5) + 0.035 * Math.abs(x) * smooth(0.4, 2, b); }
  build() {
    const s = this.scene, g = new Geo(), a = col("#ffffff"), b = col("#b9b4aa");
    g.grid(170, 90, (u, v) => { const x = (u - 0.5) * 18, z = Math.min(2.55, 2.62 - v * 8.2), n = fbm3(x * 2.1, z * 2.1, 0, 3, 8), p = smooth(0.35, 0.6, noise3(x * 13, z * 13, 0, 12)); return { p: [x, this.ground(x, z) + p * 0.014 - (v < 0.008 ? 1.2 : 0), z], c: L3(a, b, 0.5 + n).map((q) => q * (1 - p * 0.3)) }; });
    this.terrain = new THREE.Mesh(g.build(), sea(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.25 }), { key: "csand", tri: { c: tex("sandc"), n: tex("sandn"), s: 0.62, k: 1.15, b: 0.9, g: [1.0, 1.02, 1.0], gk: 0.75 } })); this.terrain.receiveShadow = true; s.add(this.terrain);
    const rm = rockMats(sea, { envMapIntensity: 0.3 }, { crust: 0.55 }), G = rockList(); this.rocks = []; const ROCK = [[-1.95, -1.05, 0.62, 0], [2.15, -1.45, 0.78, 3], [0.15, -2.75, 0.85, 7], [-1.5, -3.2, 1.35, 5], [1.7, -3.5, 1.55, 2], [-3.3, -2.8, 1.7, 4], [3.9, -2.9, 1.8, 0], [-3.9, -0.5, 1.0, 6], [4.2, -0.7, 1.0, 5], [-5.8, -1.6, 1.8, 2], [6.2, -1.7, 1.9, 7], [0.1, -4.6, 1.9, 4], [-1.75, 0.55, 0.2, 2], [1.7, 0.72, 0.17, 3], [-0.75, 0.42, 0.13, 0], [2.7, 0.8, 0.26, 7], [-2.9, 0.9, 0.24, 5], [-7.6, -0.2, 1.4, 3], [7.8, -0.2, 1.4, 0]];
    ROCK.forEach(([x, z, k, i], j) => { const q = G[i], m = new THREE.Mesh(q, rm[q.userData.t]); m.position.set(x, this.ground(x, z) + k * 0.22, z); m.scale.setScalar(k); m.rotation.set(((j * 5) % 7) * 0.09 - 0.27, j * 2.1, ((j * 3) % 5) * 0.1 - 0.2); m.castShadow = m.receiveShadow = true; s.add(m); this.rocks.push(m); });
    s.updateMatrixWorld(true); const ray = new THREE.Raycaster(); this.plum = [[-1.95, -0.95, 0.72, 0], [2.1, -1.35, 0.92, 0], [2.45, -1.3, 0.6, 1], [-1.35, -2.75, 1.05, 0], [-0.75, -3.0, 0.75, 1], [1.4, -3.0, 1.1, 0], [0.75, -3.35, 0.8, 0], [-3.3, -2.0, 1.2, 1], [3.7, -2.2, 1.25, 0], [-4.4, -2.2, 0.9, 0], [4.7, -2.3, 0.9, 1], [-5.6, -1.0, 1.1, 0], [6.0, -1.1, 1.1, 0]].map(([x, z, k, o], i) => { const m = plumose(i % 4 + 2 + o * 7, o ? "#8a5a3c" : "#b8ab9c", o ? "#c99a6e" : "#e9e4da"); ray.set(V(x, 9, z), V(0, -1, 0)); const h = ray.intersectObjects([...this.rocks, this.terrain])[0]; m.position.set(x, (h ? h.point.y : this.ground(x, z)) - 0.03, z); m.scale.setScalar(k); m.rotation.y = i * 1.7; s.add(m); return m; });
    // 隔板：带孔的透明亚克力，嵌在两条灰色滑槽里
    const w = (this.wall = new THREE.Group()), pm = new THREE.MeshPhysicalMaterial({ color: "#bcd8dc", transparent: true, opacity: 0.12, roughness: 0.06, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }), em = new THREE.MeshPhysicalMaterial({ color: "#a9d2d2", transparent: true, opacity: 0.4, roughness: 0.15, clearcoat: 1 }); const sh = new THREE.Shape([[0, 0], [1.75, 0], [1.75, 0.6], [0, 0.6]].map((p) => new THREE.Vector2(...p))); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const h = new THREE.Path(); h.absarc(0.3 + i * 0.29, 0.2 + j * 0.22, 0.03, 0, 6.2832); sh.holes.push(h); }
    const p = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }), pm); w.add(p); const e = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.022, 0.034), em); e.position.set(0.875, 0.6, 0.015); w.add(e); const e2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.6, 0.034), em); e2.position.set(0.0, 0.3, 0.015); w.add(e2); w.rotation.y = Math.PI / 2 + 0.16; w.renderOrder = 6; s.add(w); this.wy = 0;
    const bg = new Geo(); tube(bg, [V(-0.05, 0.03, 0), V(0, 0.045, 0.01), V(0.055, 0.028, 0)], (q) => 0.03 * Math.sin(0.5 + q * 2.2), (q) => L3(col("#d9b48e"), col("#b8743e"), q), { sides: 9, bump: 0.4 }); this.bitG = bg.build(); this.bitM = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.4 });
  }
  /** 活动范围：龙虾在前面的沙地，各占半边；蟹在后面的坡上 */
  roam(c) { const B = this.B, w = this.port ? 0.5 : 0.8; if (c.d.sp === "lobster") { const L = this.lobs[0] === c; return L ? [B.x0 + w + 0.1, -0.42, 0.95, 1.7] : [0.42, B.x1 - w - 0.1, 0.95, 1.7]; } return [Math.max(B.x0 + w, -4.6), Math.min(B.x1 - w, 4.6), -1.75, 0.35]; }
  free(x, z, me) { for (const [ox, oz, r] of OBS) if (Math.hypot(x - ox, z - oz) < r + me.r * 0.7) return false; for (const o of this.list) if (o !== me && Math.hypot(x - o.pos.x, z - o.pos.z) < (o.r + me.r) * 0.95) return false; return true; }
  get lobs() { return this.list.filter((c) => c.d.sp === "lobster"); }
  sync() { const L = this.st.list; this.list = this.list.filter((c) => L.includes(c.d) || (c.dispose(), false)); for (const d of L) if (!this.list.some((c) => c.d === d)) { const c = new ColdCrab(d, this); this.list.push(c); this.seatOne(c); } for (const c of this.list) c.u.uSoft.value = d2(c.d.soft); this.endMolt(); }
  seatOne(c) { const B = this.roam(c); for (let i = 0; i < 60; i++) { c.pos.set(lerp(B[0], B[1], Math.random()), 0, lerp(B[2], B[3], Math.random())); if (this.free(c.pos.x, c.pos.z, c)) break; } c.yaw = c.d.sp === "lobster" ? (this.lobs[0] === c ? -0.5 : Math.PI + 0.5) + (Math.random() - 0.5) * 0.7 : -Math.PI / 2 + (Math.random() - 0.5) * 1.3; c.first = 1; c.mode = "rest"; }
  onLayout(W, port) { this.sync(); if (this.pk !== port) { this.pk = port; for (const c of this.list) this.seatOne(c); } this.bd.u.uY.value.set(W.y0 - 1.5, W.y1 + 1.2); }
  onEnter() { this.sync(); }
  endMolt() { if (this.cage) { this.cage.removeFromParent(); this.cage = null; } if (this.shed) { this.shed.removeFromParent(); this.shed = null; } if (this.molt) { this.molt.c.pen = 0; this.molt.c.mode = "rest"; this.molt = null; } if (this.cand && !this.job("molt")) { this.cand.u.uSeam.value = 0; this.cand = null; } }
  who(id) { return this.list.find((c) => c.d.id === id) || null; }
  come(id) { const c = this.who(id), B = c && this.roam(c); if (c && c.mode !== "hold" && c !== this.cand && c.d.sp !== "lobster") c.goto(new THREE.Vector3({ c1: -0.5, c3: 0.6 }[id] || 0, 0, B[3] - 0.1)); }
  prepare(job) {
    const S = this.st; if (job === "temp") { S.set = 8.8; S.temp = 8.4; this.okT = 0; } if (job === "feed") { S.food = Math.min(S.food, 55); for (const c of this.list) c.full = 0; }
    if (job === "molt") { const L = this.list.filter((c) => !c.d.soft && c.d.sp !== "lobster"), c = L[(S.molts || 0) % L.length] || this.list[0]; if (this.cand) this.cand.u.uSeam.value = 0; this.cand = c; c.u.uSeam.value = 1; c.mode = "hold"; if (c.d.sp !== "lobster") c.pos.set(this.port ? 0.1 : 0.4, 0, 0.1); c.yaw = Math.PI / 2 + 0.5; c.first = 1; }
    if (job === "part") { S.split = 0; const [a, b] = this.lobs; if (!a || !b) return; const x = this.port ? 0.66 : 0.78; a.pos.set(-x, 0, 1.35); b.pos.set(x, 0, 1.25); a.yaw = -0.12; b.yaw = Math.PI - 0.1; a.fa = -0.05; b.fa = Math.PI + 0.02; for (const c of [a, b]) { c.mode = "face"; c.first = 1; c.raise = 1; } }
  }
  onTool(id) { if (id === "feed" && !this.job("feed")) for (const c of this.list) c.full = 0; }
  near(x, y, r = 85, L = this.list) { let b = null, bd = r; for (const c of L) { const s = this.ctx.stage.screen(_v.copy(c.pos).add(_w.set(0, 0.18, 0))), d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; b = c; } } return b; }
  tap(x, y) {
    const ctx = this.ctx, p = (() => { const h = ctx.stage.setRay(x, y).intersectObject(this.terrain)[0]; return h ? h.point : null; })();
    if (this.tool === "feed") { const on = this.near(x, y, 60), L = this.list.filter((c) => !c.full && !c.tgt && c !== this.cand); let q = p; if (on) q = on.pos; if (!q) return true; const c = on && L.includes(on) ? on : L.sort((a, b) => a.pos.distanceTo(q) - b.pos.distanceTo(q))[0]; if (!c) { ctx.hint("都吃到了"); return true; }
      if (c.pos.distanceTo(q) > 1.6) { ctx.hint("放近一点，它们走得慢"); return true; } const f = c.yaw, B = this.roam(c), m = new THREE.Mesh(this.bitG, this.bitM); m.position.set(clamp(c.pos.x + Math.cos(f) * c.size * 0.62, B[0] - 0.3, B[1] + 0.3), 0, c.pos.z - Math.sin(f) * c.size * 0.62); m.position.y = this.ground(m.position.x, m.position.z) + 1.5; m.rotation.y = Math.random() * 6; m.scale.setScalar(1.3); m.castShadow = true; m.userData = { v: 0, c }; c.tgt = m; this.scene.add(m); this.bits.push(m); ctx.audio.blip(0.06, 380); return true; }
    if (this.tool === "cage") { if (this.molt) return true; const c = this.near(x, y, 95); if (!c) return true; if (c !== this.cand) { ctx.hint(this.cand ? "不是这只。找背甲后缘有一道浅色裂口、待着不动的那只" : "今天没有要脱壳的"); ctx.audio.no(); return true; } this.startMolt(c); return true; }
    if (this.tool === "wall") { const L = this.lobs; if (this.st.split || L.length < 2) { ctx.hint("隔板已经放好了"); return true; } const s = ctx.stage.screen(_v.copy(L[0].pos).add(L[1].pos).multiplyScalar(0.5)); if (Math.hypot(s.x - x, s.y - y) > 105) { ctx.hint("点两只龙虾中间"); return true; } this.st.split = 1; this.wy = 3; ctx.audio.place(); setTimeout(() => { for (const c of L) { c.raise = 0; c.mode = "rest"; c.mT = 1 + Math.random() * 2; } ctx.sparks.puff(_v.set(0, this.ground(0, 1.3) + 0.05, 1.3), 10, "#a8a090", 0.3, 0.9, 0.12); ctx.finish("cold.part"); }, 1300); return true; }
    if (this.tool) return; const c = this.near(x, y, 95); if (c) { ctx.audio.tap(); ctx.card(c.d.sp); return true; } for (const m of this.plum) { const s = ctx.stage.screen(_v.copy(m.position).add(_w.set(0, m.scale.x * 0.6, 0))); if (Math.hypot(s.x - x, s.y - y) < 44) { ctx.card("plumose"); return true; } }
  }
  startMolt(c) { const R = c.size, w = clamp(c.r * 3.1, 1.1, 1.65); this.molt = { c, t: 0, p0: c.pos.clone() }; this.cage = makeCage(w, 0.7, w * 0.82); this.cage.position.copy(c.pos); this.cage.position.y = c.g.position.y + 2.6; this.scene.add(this.cage); this.cage.quaternion.copy(c.g.quaternion); this.cage.rotateY(-c.yaw); c.mode = "hold"; c.pen = 0.42; void R; this.ctx.audio.place(); }
  moltStep(dt) {
    const M = this.molt, c = M.c, cg = this.cage; M.t += dt; const t = M.t, y = c.g.position.y - 0.02; if (cg) cg.position.y = y + (t < 1.6 ? 2.6 * (1 - smooth(0, 1.5, t)) : 0);
    if (t > 2.2 && !this.shed) { const { m, u } = coldMat(c.d.sp); this.shedU = u; this.shed = new THREE.Group(); const b = new THREE.Mesh(coldGeo(c.d.sp), m); b.castShadow = true; b.scale.copy(c.body.scale); this.shed.add(b); this.shed.position.copy(c.g.position); this.shed.quaternion.copy(c.g.quaternion); u.uSeam.value = 1; this.scene.add(this.shed); c.u.uSeam.value = 0; this.ctx.audio.blip(0.05, 200); }
    if (this.shed) { const k = smooth(2.2, 9.5, t), pul = 0.5 + 0.5 * Math.sin(t * 5); this.shedU.uShed.value = smooth(3, 9, t); c.u.uSoft.value = smooth(2.2, 6, t) * 0.95; c.pos.set(M.p0.x - Math.cos(c.yaw) * c.size * 0.42 * (k + 0.03 * pul * (1 - k)), 0, M.p0.z + Math.sin(c.yaw) * c.size * 0.42 * (k + 0.03 * pul * (1 - k))); c.body.scale.setScalar(c.size * (0.9 + 0.15 * smooth(6, 12, t))); c.nip = 0.4 * (1 - k); this.ctx.progress("cold.molt", 0.15 + k * 0.8); if (t > 2.6 && t < 9 && Math.random() < dt * 5) this.ctx.sparks.bubbles(_v.copy(c.g.position).add(_w.set(0, 0.15, 0)), 1, 0.2); }
    if (t > 10.5 && !M.done) { M.done = 1; c.d.soft = 2; c.d.k = Math.min(1.12, +(c.d.k * 1.04).toFixed(3)); this.ctx.finish("cold.molt"); this.ctx.audio.happy(); this.cand = null; }
  }
  update(dt, t) {
    const S = this.st; this.fogTo(2.6, 15); S.temp = lerp(S.temp, S.set, 1 - Math.exp(-dt * 0.75)); if (this.job("temp")) { const ok = S.temp > 4 && S.temp < 6.05 && S.set >= 3.95 && S.set <= 6.05; this.okT = ok ? (this.okT || 0) + dt : 0; this.ctx.progress("cold.temp", clamp((8.4 - S.temp) / 3, 0, 0.8) + clamp(this.okT / 2, 0, 1) * 0.2); if (this.okT > 2) this.ctx.finish("cold.temp"); }
    for (const c of this.list) { if (c.tgt && c.mode !== "walk" && !c.eat) { const d = c.pos.distanceTo(_v.set(c.tgt.position.x, c.pos.y, c.tgt.position.z)); if (d > c.size * 0.75) c.goto(_v, null, true); } c.update(dt, t); }
    for (let i = this.bits.length - 1; i >= 0; i--) { const m = this.bits[i], q = m.userData, g = this.ground(m.position.x, m.position.z) + 0.03; if (m.position.y > g) { q.v = Math.min(0.9, q.v + dt * 1.4); m.position.y = Math.max(g, m.position.y - q.v * dt); m.rotation.z += dt * 0.8; continue; } const c = q.c; c.nip = 1; m.scale.multiplyScalar(Math.exp(-dt * 0.8)); if (m.scale.x < 0.45) { m.removeFromParent(); this.bits.splice(i, 1); c.tgt = null; c.full = 1; S.food = Math.min(100, S.food + 9); this.ctx.audio.happy(); this.ctx.sparks.bubbles(_v.copy(c.pos).add(_w.set(0, 0.3, 0)), 5); const L = this.list.filter((k) => k !== this.cand), n = L.filter((k) => k.full).length; this.ctx.progress("cold.feed", n / L.length); if (n >= L.length) this.ctx.finish("cold.feed"); } }
    if (this.molt) this.moltStep(dt); const on = S.split && this.lobs.length > 1; this.wall.visible = on; if (on) { this.wy = Math.max(0, this.wy - dt * 2.6); this.wall.position.set(-0.13, this.ground(0, 1.2) - 0.05 + this.wy, 2.38); }
    if (this.job("part") && !S.split) for (const c of this.lobs) { c.raise = 0.8 + 0.2 * Math.sin(t * 0.9 + c.pos.x); }
  }
  gauges() { const S = this.st; return [["饱腹", S.food], ["水温", clamp(100 - Math.max(0, Math.abs(S.temp - 5) - 0.6) * 30, 5, 100), S.temp.toFixed(1) + "°C"]]; }
}
const d2 = (n) => (n ? 0.4 * n : 0), _v = new THREE.Vector3(), _w = new THREE.Vector3(); void ZF; void U; void COLD;
