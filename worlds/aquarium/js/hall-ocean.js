// 大洋厅：朝向海湾的巨型观景窗，全馆最热闹的一面。上百种颜色都在一层层的蓝里：鲸鲨、蝠鲼、双髻鲨、金枪鱼各走各的航道，
// 几千条沙丁鱼滚成球，鲹鱼转成塔。航道见 lanes.js，鱼群见 schools.js，礁石见 reef.js，角色表见 ocean-cast.js
import * as THREE from "three";
import { Hall, clamp, lerp, U, ZF } from "./hall.js";
import { makeShafts, makeSnow } from "./stage.js";
import { WhaleShark, preWhale, whaleG } from "./big.js";
import { pre, rocks, tex } from "./real.js";
import { Turtle, preTurtle, turtleGeo } from "./turtle.js";
import { GlassDirt } from "./glass.js";
import { noise3 } from "./gfx.js";
import { lay, stash, take } from "./slice.js";
import { Pod, preFauna, geoOf } from "./pod.js";
import { prePhoto } from "./photofish.js";
import { School, FU } from "./schools.js";
import { Lane, PORT, LAND } from "./lanes.js";
import { reef, sand } from "./reef.js";
import { floor } from "./ocean-map.js";
import { CAST, WHALE, TURTLE, COUNT, ZONE, NAP, SP } from "./ocean-cast.js";

export const VISIT = [{ id: "w1", t: "whale", n: "满天星", no: 1 }, { id: "m1", t: "manta", n: "披风", no: 1 }, { id: "w2", t: "whale", n: "银河", no: 2 }, { id: "m2", t: "manta", n: "墨点", no: 2 }, { id: "w3", t: "whale", n: "小满月", no: 3 }, { id: "m3", t: "manta", n: "夜航", no: 3 }];
const RUN = ["fusilier", "barracuda", "trigger", "batfish", "banner", "emperor"], NOOK = ["anthias", "anthiasm", "chromis"], MANY = ["sardine", "fusilier", "bigeye", "anthias", "chromis"], SHOW = ["whale", "manta"], LESS = [1, 1, 1, 0.95, 0.85, 0.75, 0.65, 0.55, 0.45];
const _v = new THREE.Vector3(), _m = new THREE.Vector3(), _w = new THREE.Vector3(), _o = { x: 0, y: 0, z: 0, tx: 1, ty: 0, tz: 0, k: 0 }, TAU = Math.PI * 2, FOG = "#0f66b2";
/** 深处的水：上亮下深，太阳在左上方，光一束束散下来 */
function deep(scene) {
  const u = { uTime: U.uTime, uFog: { value: new THREE.Color(FOG) }, uTop: { value: new THREE.Color("#7fe0ff") }, uBot: { value: new THREE.Color("#06305f") } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 120), new THREE.ShaderMaterial({ uniforms: u, depthWrite: false, vertexShader: "varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: `uniform float uTime; uniform vec3 uFog, uTop, uBot; varying vec2 vP; float n1(float x){ return 0.5 + 0.5 * sin(x + sin(x * 1.7 + 1.3) * 1.2); }
    void main(){ float y = vP.y; vec3 c = mix(uBot, uFog, smoothstep(-22.0, 1.0, y)); c = mix(c, uTop, 0.72 * smoothstep(2.0, 34.0, y) * smoothstep(2.0, 34.0, y)); vec2 s = vP - vec2(-9.0, 46.0); float r = length(s), a = atan(s.x, -s.y); c += uTop * 0.55 * exp(-r * r / 700.0); float k = n1(a * 17.0 + uTime * 0.05) * n1(a * 31.0 - uTime * 0.07 + 2.0); k = k * k + 0.5 * pow(n1(a * 53.0 + uTime * 0.11), 4.0) * n1(a * 9.0); c += uTop * k * 0.34 * smoothstep(78.0, 18.0, r) * smoothstep(-18.0, 26.0, y); gl_FragColor = vec4(c, 1.0); }`.replace("smoothstep(78.0, 18.0, r)", "(1.0 - smoothstep(18.0, 78.0, r))") }));
  m.position.set(0, 14, -46); m.renderOrder = -10; m.frustumCulled = false; scene.add(m); return u;
}
export class OceanHall extends Hall {
  static pre() { return Promise.all([rocks(), preWhale(), preTurtle("green"), pre("sandc", "sandn", "reefc", "reefn"), prePhoto([...Object.keys(COUNT), ...Object.keys(CAST), "remora"]), preFauna([...Object.keys(CAST).filter((k) => k !== "manta"), "bluespot", "remora", "ocean/manta1-b", "ocean/manta2-b", "ocean/manta3-b"])]); }
  static bits() { const sm = Math.min(innerWidth, innerHeight) < 700, q = sm ? 0.62 : 0.85, k = lay(); return [whaleG, () => turtleGeo("green"), ...Object.keys(CAST).map((id) => () => geoOf(id, q)), () => geoOf("remora", sm ? 0.7 : 1), () => geoOf("bluespot", q), () => stash("ocean" + k, () => reef(k))]; }
  constructor(ctx) {
    super(ctx, "ocean"); this.name = "大洋厅"; this.water = { ck: 5, cc: "#d8f0f8", surf: 30 }; this.bloom = [0.35, 0.85]; this.vivid = 1.1; this.landH = 6.4;
    this.tools = [{ id: "photo", n: "识别照", i: "cam" }, { id: "wipe", n: "擦窗", i: "sponge" }, { id: "net", n: "打捞", i: "net" }]; const s = this.scene, small = Math.min(innerWidth, innerHeight) < 700; this.small = small; this.fc = new THREE.Color(FOG); s.fog = new THREE.Fog(this.fc, 12, 50);
    deep(s); makeShafts(s, { z: 1, col: "#b8e6ff", k: 0.02 }); makeSnow(s, 260, { a: 0.28, box: [20, 9, 10], size: 0.022 });
    this.lights({ sun: 4.2, sunC: "#eef8ff", sky: "#9cdcff", gnd: "#62a4c8", hemi: 1.5, front: 0.75, frontC: "#a8d8f4", pos: [2, 14, 3] }); this.frame.bot.set("#155c9a"); this.frame.top.set("#62bce6"); sand(s);
    // 大动物
    this.pods = {}; this.S = []; const q = small ? 0.62 : 0.85; for (const id in CAST) { const c = CAST[id], p = (this.pods[id] = new Pod(s, id, c.n, { q, map: id === "manta" ? "manta1-b" : undefined })); this.S.push({ id, c, p, lane: null, s: 0, d: Math.random() < 0.5 ? 1 : -1, w: 0 }); }
    this.whale = new WhaleShark(s, 1, WHALE.size[1]); this.whale.obj.visible = true; this.whale.id = "whale"; this.ws = { s: 0, d: 1 }; this.tt = new Turtle(s, "green", TURTLE.size); this.tt.speed = 0.55; this.tt.u.uAmp.value = 0.55; this.ts = { s: 0, d: Math.random() < 0.5 ? 1 : -1 };
    this.rem = new Pod(s, "remora", 2, { q: small ? 0.7 : 1 }); this.nap = new Pod(s, "bluespot", 2, { q }); this.naps = [{ k: 0, w: 6 }, { k: 0, w: 14 }]; for (const b of this.nap.L) b.amp = 0.22;
    // 鱼群
    const N = COUNT, i = small ? 0 : 1, F = (this.F = {}); const add = (id, o) => (F[id] = new School(s, id, { n: N[id][i], seed: id.length * 7 + id.charCodeAt(0), q: id === "sardine" ? 0.3 : N[id][i] > 60 ? 0.5 : small ? 0.75 : 1, ...o }));
    add("sardine", { m: 2, met: 1.0, wv: 13 }); add("bigeye", { m: 1, met: 0.8, wv: 7 }); add("fusilier", { m: 0, met: 0.35, wv: 12 }); add("barracuda", { m: 0, met: 0.7, wv: 4.5 }); add("trigger", { m: 0, met: 0.2, wv: 8 }); add("batfish", { m: 0, met: 0.35, wv: 3.6 }); add("banner", { m: 0, met: 0.2, wv: 5.5 }); add("emperor", { m: 0, met: 0.2, wv: 5 }); add("anthias", { m: 3, met: 0.15, wv: 9 }); add("anthiasm", { m: 3, met: 0.15, wv: 9 }); add("chromis", { m: 3, met: 0.4, wv: 10 }); add("goldtrev", { m: 4, met: 0.35, wv: 11 });
    /* 每只大动物一截「让开区」：a 在头前，b 拖在身后 */
    this.cap = []; const cap = (o, r, k = 0.42, kb = 1.1) => this.cap.push({ o, r, k, kb, a: new THREE.Vector4(0, -99, 0, 0.01), b: new THREE.Vector4(0, -99, 1, 0.01) }); cap(this.whale, WHALE.cap, WHALE.ck, WHALE.kb); for (const e of this.S) if (e.id !== "zebra") e.p.L.forEach((b) => cap(b, e.c.cap, e.c.ck, e.c.kb)); cap(this.tt, TURTLE.cap, 0.6);
    this.glass = new GlassDirt(s); this.bags = []; this.vis = { whale: VISIT[0], manta: VISIT[1] }; this.seen = { whale: 0, manta: 0 }; this.sets = {}; this.calm = 1; this.tm = 0; this.roll = 0;
  }
  /* ---------------- 版面：竖屏横屏各有一套航道、礁石和鱼群的地盘 ---------------- */
  onLayout(W, port) {
    this.glass.layout(W); const k = port ? "port" : "land"; if (this.kind === k) return; this.kind = k; const T = port ? PORT : LAND, Z = ZONE[k], F = this.F, A = (this.sets[k] ||= { lanes: Object.fromEntries(Object.keys(T).map((i) => [i, new Lane(T[i])])), reef: take("ocean" + k, () => reef(k)) }); for (const j in this.sets) this.sets[j].reef.grp.removeFromParent(); this.scene.add(A.reef.grp); this.R = A.reef; const L = (this.lanes = A.lanes);
    for (const e of this.S) { const o = e.lane ? e.s / e.lane.len : Math.random(); e.lane = L[e.id]; e.s = o * e.lane.len; } this.ws.lane = L.whale; this.ts.lane = L.turtle; if (!this.p0) { this.p0 = 1; this.toFront("whale", 0.5); this.toFront("manta", 0.4); this.ts.s = L.turtle.near(0.6, 0); } else { this.ws.s = Math.random() * L.whale.len; this.ts.s = Math.random() * L.turtle.len; }
    for (const id of RUN) { const z = Z[id], u = F[id].u, [bx, by, bz] = z.box; u.uC.value.set(...z.C, 0); u.uR.value.set(...z.R, 0); u.uE.value.set(...z.E, 0); u.uW.value.set(...z.W, 0); F[id].mid.r = bx * 0.5 + 0.6; F[id].place((i, R, n) => { const p = ((i + 0.5) / n - 0.5) * bx + (R() - 0.5) * (bx / n) * 1.4, a = R() * TAU, r = Math.sqrt(R()) * (1 - 0.6 * Math.pow(Math.abs((2 * i) / n - 1), 3)); return [p, Math.sin(a) * r * by, Math.cos(a) * r * bz, 0]; }); }
    { const z = Z.tower, u = F.bigeye.u; u.uC.value.set(...z.c, 0); u.uR.value.set(z.R, 0, 0, 0); u.uE.value.set(0.55, port ? 0.3 : 0.5, 0, 0); u.uW.value.set(0.62, 0, 0, 0); F.bigeye.mid.r = z.h * 0.6; F.bigeye.place((i, R, n) => [0, ((i + 0.5) / n) * z.h, (R() - 0.4) * 0.75, 0]); }
    { const z = Z.ball; this.B0 = z; F.sardine.u.uR.value.set(z.R, z.H, 0, 0); F.sardine.u.uE.value.set(0.16, 0, 0, 2); F.sardine.u.uW.value.set(0.62, 0, 0, 0); F.sardine.mid.r = z.R * 1.6; }
    { const H = A.reef.heads.filter((h) => h[2] > -7), f = (up, sp) => (i, R) => { const h = H[Math.floor(R() * H.length)], a = R() * TAU, r = Math.sqrt(R()) * sp * (0.7 + 0.5 * h[3]); const x = h[0] + Math.cos(a) * r, z = Math.min(1.6, h[2] + Math.sin(a) * r * 0.8), g = A.reef.over(x, z), y = Math.max(h[1] + 0.35 * h[3] + R() * up * h[3], g + 0.24 + R() * 0.45 * up); return [x, y, z, g + 0.16]; }; F.anthias.place(f(1.1, 0.75)); F.anthiasm.place(f(1.35, 0.7)); F.chromis.place(f(0.8, 0.6)); for (const id of NOOK) { F[id].u.uE.value.set(0.05, 0, 0.16, 1); F[id].u.uW.value.set(0, 0, port ? 0.5 : 0.3, 0); } }
    { const sz = WHALE.size[1]; F.goldtrev.u.uE.value.set(0, 0, 0.1, 0); F.goldtrev.place((i, R) => { const sd = i & 1 ? 1 : -1, x = -1.4 + R() * 2.4, o = x > 0.3 ? 0.1 + R() * 0.7 : 1.15 + R() * 0.45; return [x, x > 0.3 ? (R() - 0.5) * 0.8 : -0.9 + R() * 1.4, sd * o * (sz / 8.6), 0]; }); }
    this.NP = NAP[k]; this.naps.forEach((n, i) => { n.k = 0; n.x = this.NP[i][0][0]; n.z = this.NP[i][0][1]; n.yaw = i * 2 + 0.6; });
  }
  /** 会换着来的几位客人，花纹也提前备好 */
  texMore() { return ["w-1-c", "w-2-c", "w-3-c", "ocean/manta1-b", "ocean/manta2-b", "ocean/manta3-b"].map(tex); }
  onEnter() { if (this.st.dirt > 0.35 && !this.glass.m.visible) this.glass.soil(clamp(this.st.dirt, 0.4, 1)); if (!this.warm) { this.warm = 1; if (!this.hot) this.compile(); } }
  /** 趁画面还黑着，把所有着色器和贴图都准备好，之后谁游出来都不会顿一下 */
  compile() { const r = this.ctx.stage.renderer, c = this.ctx.stage.composer, o = r.getRenderTarget(), h = []; this.scene.traverse((m) => { if ((m.isMesh || m.isPoints) && !m.visible) { h.push(m); m.visible = true; } }); for (const n of ["w-1-c", "w-2-c", "w-3-c", "ocean/manta1-b", "ocean/manta2-b", "ocean/manta3-b"]) r.initTexture(tex(n)); this.update(0.016, U.uTime.value); r.setRenderTarget(c.renderTarget1); r.render(this.scene, this.ctx.stage.camera); r.setRenderTarget(o); for (const m of h) m.visible = false; }
  /* ---------------- 来访的鲸鲨和蝠鲼：游到窗外看不见的地方时，可能换一位、换个方向再来 ---------------- */
  swap(t, v) { this.vis[t] = v; if (t === "whale") { const w = this.whale; w.size = WHALE.size[v.no]; w.obj.scale.setScalar(w.size); w.obj.material.map = tex(`w-${v.no}-c`); } else this.pods.manta.mat.map = tex("ocean/manta" + v.no + "-b"); }
  next(t) { const L = VISIT.filter((v) => v.t === t), n = L.filter((v) => !this.st.photos.includes(v.id) && v !== this.vis[t]); this.swap(t, n.length && Math.random() < 0.7 ? n[0] : L[Math.floor(Math.random() * L.length)]); }
  st0(t) { return t === "whale" ? this.ws : this.S.find((e) => e.id === "manta"); }
  /** 放到正要从一侧游进窗前的位置，k 越大越靠近窗子正中 */
  toFront(t, k = 0) { const e = this.st0(t), l = e.lane, hw = this.half(-10); let b = 0, bz = -1e9; for (let i = 0; i < 64; i++) { l.at((i / 64) * l.len, 1, _o); if (_o.z - Math.abs(_o.x) * 0.12 > bz) { bz = _o.z - Math.abs(_o.x) * 0.12; b = (i / 64) * l.len; } } e.d = Math.random() < 0.5 ? 1 : -1; e.s = b - e.d * (hw + 1.5) * (1 - k); }
  half(z) { const s = this.ctx.stage; return (s.win.hx * (s.dist + ZF - z)) / s.dist; }
  unseen(p, r) { return Math.abs(p.x) - r > this.half(p.z) + 0.3; }
  prepare(j) { if (j === "wipe") { this.st.dirt = 1; this.glass.soil(0.95); } if (j === "photo") { for (const t of SHOW) this.next(t); this.toFront("whale", 0.35); this.toFront("manta", 0.1); } if (j === "net") { while (this.bags.length < 3) this.bag(); this.b0 = this.bags.length; } }
  bag() { const g = new THREE.PlaneGeometry(0.62, 0.8, 20, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const a = (x / 0.62) * 5.6, r = 0.17 * (0.65 + 0.5 * Math.sin((y / 0.8 + 0.5) * 2.7)) * (1 + 0.25 * noise3(x * 8, y * 7, 1, 3)); p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r); } g.computeVertexNormals(); const m = new THREE.Mesh(g, (this.bm ||= new THREE.MeshPhysicalMaterial({ color: 0xf2f8ff, transparent: true, opacity: 0.55, roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }))); m.renderOrder = 6; m.position.set(lerp(this.B.x0 + 0.6, this.B.x1 - 0.6, Math.random()), lerp(1.4, this.B.y1 - 1, Math.random()), lerp(0.7, 1.5, Math.random())); m.userData.s = Math.random() * 50; this.scene.add(m); this.bags.push(m); }
  down(x, y) { this.held = 1; if (this.tool === "wipe") this.rub(x, y); } move(x, y) { if (this.held && this.tool === "wipe") this.rub(x, y); } up() { this.held = 0; this.glass.end(); }
  rub(x, y) { if (!this.glass.m.visible) { this.ctx.hint("玻璃已经很干净了"); return; } const l = this.glass.wipe(this.ctx.stage.at(x, y, ZF, _v)); this.wn = (this.wn || 0) + 1; if (this.wn % 7 === 0) this.ctx.audio.wipe(); this.ctx.progress("ocean.wipe", clamp((1 - l) / 0.88, 0, 1)); if (l < 0.12) { this.glass.clear(); this.glass.end(); this.st.dirt = 0; this.ctx.audio.chime(); this.ctx.finish("ocean.wipe"); } }
  /* ---------------- 认动物 ---------------- */
  body(t) { return t === "whale" ? this.whale : this.pods.manta.L[0]; }
  who(id) { if (id === "ttg") return this.tt; for (const t of SHOW) if (this.vis[t].id === id) return this.body(t); return null; }
  come(id) { if (id === "ttg") { this.ts.s = this.ts.lane.near(0, 0); return; } const v = VISIT.find((q) => q.id === id); if (v) { this.swap(v.t, v); this.toFront(v.t, 0.55); } }
  /** 真的在窗里：不算窗框外面，也不算被上方字条、旁边工具栏盖住的地方 */
  inWin(s) { const st = this.ctx.stage, W = st.win, I = st.inset, a = st.screen(_w.set(W.x0, W.y1, ZF)), b = st.screen(_w.set(W.x1, W.y0, ZF)); return s.ok && s.x > Math.max(a.x, I.l) + 14 && s.x < Math.min(b.x, innerWidth - I.r) - 14 && s.y > Math.max(a.y, I.t) + 6 && s.y < Math.min(b.y, innerHeight - I.b) - 6; }
  /** 识别照对准谁：窗里看得见的、还没见过的优先 */
  aim() { let b = null, bs = -1e9; for (const t of SHOW) { const a = this.body(t), p = a.mark ? a.mark(_m) : a.point(0.02, -0.02, 0, _m), s = this.ctx.stage.screen(p), on = this.inWin(s), sc = (on ? 100 : 0) + (this.st.photos.includes(this.vis[t].id) ? 0 : 30) + p.z; if (sc > bs) { bs = sc; b = t; } } return b; }
  target() { const a = this.body(this.aim()); return a.mark ? a.mark(_m) : a.point(0.02, -0.02, 0, _m); }
  tap(x, y) { const ctx = this.ctx; if (this.tool === "net") { let b = null, bd = 60; for (const m of this.bags) { const s = ctx.stage.screen(m.position), d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; b = m; } } if (b) { this.bags.splice(this.bags.indexOf(b), 1); ctx.sparks.bubbles(b.position, 12); ctx.sparks.stars(b.position, 8); b.removeFromParent(); b.geometry.dispose(); ctx.audio.pop(); ctx.progress("ocean.net", 1 - this.bags.length / (this.b0 || 1)); if (!this.bags.length) ctx.finish("ocean.net"); } else ctx.hint("点漂在水里的塑料袋"); return true; }
    if (this.tool === "photo") { if (this.cd > 0) return true; this.cd = 1; const v = this.vis[this.aim()], m = this.target(), s = ctx.stage.screen(m), d = Math.hypot(s.x - x, s.y - y), vis = this.inWin(s), ok = vis && d < (ctx.stage.port ? 62 : 58); ctx.snap(x, y, ok ? v : null, !vis ? "它还没游到窗前，等一等" : "偏了一点，对准圆圈再按"); if (ok) { if (!this.st.photos.includes(v.id)) this.st.photos.push(v.id); ctx.finish("ocean.photo"); } return true; }
    if (!this.tool) { const id = this.pick(x, y); if (id) { ctx.card(SP[id] || id); return true; } } }
  /** 点到了谁：大动物按身体上几个点算，小鱼按离手指最近的那一条算；近的挡住远的 */
  pick(x, y) {
    const st = this.ctx.stage, px = innerHeight / st.Hv; let best = null, bs = 1; const hit = (id, p, r, pad, w = 1) => { const s = st.screen(p); if (!s.ok) return; const k = st.dist / Math.max(1, st.camera.position.z - p.z), d = Math.hypot(s.x - x, s.y - y) / (r * px * k * st.view.zoom + pad) * w + (ZF - p.z) * 0.006 * w; if (d < bs) { bs = d; best = id; } };
    for (const [f, r] of [[0.36, 0.1], [0.2, 0.11], [0.04, 0.1], [-0.12, 0.08], [-0.28, 0.06], [-0.44, 0.05]]) { this.along(this.whale, f, _v); hit("whale", _v, r * this.whale.size, 8, 0.2); } for (const e of this.S) for (const b of e.p.L) for (const [f, r] of e.id === "manta" || e.id === "eagleray" ? [[0.05, 0.3]] : e.id === "mola" ? [[0.1, 0.3]] : [[0.28, 0.12], [0, 0.13], [-0.26, 0.1]]) hit(e.id, b.point(f, 0, 0, _v), r * b.size, 12, 0.6); for (const b of this.nap.L) hit("bluespot", b.point(0, 0, 0, _v), 0.36 * b.size, 14); for (const b of this.rem.L) hit("remora", b.point(0, 0, 0, _v), 0.3 * b.size, 12, 0.25); hit("turtle", this.tt.pos, 0.5 * this.tt.size, 12, 0.6);
    for (const id in this.F) { const f = this.F[id], n = f.g.instanceCount, q = Math.max(1, Math.floor(n / 420)); for (let i = 0; i < n; i += q) { f.at(i, _v); hit(id, _v, f.size * 0.5, id === "sardine" ? 14 : 11, id === "sardine" ? 1.4 : id === "goldtrev" ? 0.25 : 1); } } /* 礁石上的住客不会动：手指没真正点在小鱼身上，就算点的是它 */ const fb = best, fs = bs; if (!fb || (this.F[fb] && fs > 0.42)) { best = null; bs = 0.95; for (const c of this.R.spots) hit(c.id, c.p, c.r, 6); if (!best) best = fb; } return best;
  }
  along(w, f, o) { return o.set(Math.cos(w.yaw) * Math.cos(w.pitch || 0), Math.sin(w.pitch || 0), -Math.sin(w.yaw)).multiplyScalar(f * w.size).add(w.pos); }
  /* ---------------- 每帧 ---------------- */
  /** 让动物身上 anchor 处压在航道上，朝着切线，身体按弯道弯过去 */
  steer(b, lane, s, d, lat, up, roll, anchor = 0.18) { lane.at(s, d, _o); const y = Math.atan(_o.ty) * 0.9, cy = Math.cos(y), a = anchor * b.size, z = b.size; b.yaw = Math.atan2(-_o.tz, _o.tx); b.pitch = y; b.pos.set(_o.x - _o.tz * lat - _o.tx * a * cy, _o.y + up - Math.sin(y) * a, _o.z + _o.tx * lat - _o.tz * a * cy); b.bend = clamp(0.5 * _o.k * z, -0.75, 0.75); b.roll = clamp(_o.k * roll, -0.6, 0.6); return _o; }
  update(dt, t) {
    const S = this.st, st = this.ctx.stage, wd = st.camera.position.z - ZF; this.tm += dt; this.scene.fog.near = wd + 1; this.scene.fog.far = wd + 46; FU.uNF.value.set(wd + 1, wd + 46); FU.uFog.value.copy(this.fc); this.cd = Math.max(0, (this.cd || 0) - dt); U.uAbsK.value = 0;
    /* 画质档位稳住五秒才增减鱼，免得一群鱼忽然出现又不见 */ this.lv = st.q ? st.q.level : 0; this.lvT = this.lv === this.lv0 || this.lv !== this.lvN ? 0 : (this.lvT || 0) + dt; this.lvN = this.lv; if (this.lv !== this.lv0 && (this.lv0 === undefined || this.lvT > 5)) { this.lv0 = this.lv; const k = LESS[this.lv] || 0.45; for (const id of MANY) this.F[id].count(k); }
    // 鲸鲨：走自己的大圈
    { const e = this.ws, w = this.whale; e.s += e.d * WHALE.v * (1 + 0.1 * Math.sin(t * 0.21)) * dt; this.steer(w, e.lane, e.s, e.d, 0, 0.05 * Math.sin(t * 0.4), 0, 0.42); const v = w.u.uTurn; v.value += (clamp(0.5 * _o.k * w.size, -0.5, 0.5) - v.value) * Math.min(1, dt * 1.5); w.update(dt, 0.92); if (this.unseen(w.pos, w.size * 0.62)) { if (!this.seen.whale) { this.seen.whale = 1; if (this.tool !== "photo" || S.photos.includes(this.vis.whale.id)) this.next("whale"); } } else this.seen.whale = 0; }
    for (const e of this.S) { const c = e.c; e.w += dt; e.s += e.d * c.v * (1 + 0.12 * Math.sin(t * 0.17 + e.p.S.size * 9)) * dt; const L = e.p.L; for (let i = 0; i < L.length; i++) { const b = L[i], r = c.rate ? c.rate * (c.glide ? 1 - c.glide * 0.45 * (1 + Math.sin(t * 0.33 + i * 2.1)) * 0.5 : 1) : (TAU * c.v) / (c.st * b.size); b.ph += r * dt; this.steer(b, e.lane, e.s - e.d * (c.gap ? c.gap[i] : 0), e.d, c.lat ? c.lat[i] : 0, (c.up ? c.up[i] : 0) + 0.04 * Math.sin(t * 0.5 + i), c.roll); }
      if (e.id === "manta") this.somersault(e, L[0], dt); }
    if (this.unseen(this.pods.manta.L[0].pos, 2)) { if (!this.seen.manta) { this.seen.manta = 1; if (this.tool !== "photo" || S.photos.includes(this.vis.manta.id)) { this.next("manta"); if (Math.random() < 0.4) this.st0("manta").d *= -1; } } } else this.seen.manta = 0;
    { // 常住窗外的一只绿海龟，绕着礁石慢慢转圈
      const T = this.tt, e = this.ts; e.s += e.d * TURTLE.v * (1 + 0.25 * Math.sin(t * 0.3)) * dt; this.steer(T, e.lane, e.s, e.d, 0, 0, 0.5, 0); T.update(dt); }
    { // 吸盘鱼贴在鲸鲨肚皮下；蓝斑条尾魟趴在沙上，隔一阵换个地方
      const w = this.whale, z = w.size, L = this.rem.L; for (let i = 0; i < 2; i++) { const b = L[i], f = i ? 0.02 : 0.16, sd = i ? -0.03 : 0.022, k = 0.5 - f, am = (0.004 + 0.058 * k * k * k) * Math.sin(w.u.uPh.value - k * 4.4) + w.u.uTurn.value * k * k + sd; this.along(w, f, b.pos); b.pos.x += Math.sin(w.yaw) * am * z; b.pos.z += Math.cos(w.yaw) * am * z; b.pos.y -= 0.06 * z + 0.055 * b.size; b.yaw = w.yaw - w.u.uTurn.value * 2 * k; b.pitch = w.pitch; b.roll = 0; b.ph += dt * 5; b.amp = 0.5; } this.rem.flush(); }
    this.nap.L.forEach((b, i) => { const n = this.naps[i], A = this.NP[i], a = A[n.k], c = A[1 - n.k]; n.w -= dt; let lift = 0; if (n.w < 0) { const D = Math.hypot(c[0] - a[0], c[1] - a[1]), T = D / 0.55, q = Math.min(1, -n.w / T), e = q * q * (3 - 2 * q); n.x = lerp(a[0], c[0], e); n.z = lerp(a[1], c[1], e); lift = Math.sin(q * Math.PI) * 0.22; const y1 = Math.atan2(-(c[1] - a[1]), c[0] - a[0]); let dy = y1 - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); n.yaw += dy * Math.min(1, dt * 1.6); if (q >= 1) { n.k = 1 - n.k; n.w = 14 + Math.random() * 16; } } b.ph += dt * (n.w < 0 ? 7 : 0.9); b.amp += ((n.w < 0 ? 1 : 0.22) - b.amp) * Math.min(1, dt * 1.5); const st = n.w > 0 && b.amp < 0.25; if (st && n.at === n.k + this.kind) return; n.at = st ? n.k + this.kind : ""; /* 趴着不动就不用重算沙面 */ const r = 0.42, gx = (floor(n.x + r, n.z) - floor(n.x - r, n.z)) / (2 * r), gz = (floor(n.x, n.z + r) - floor(n.x, n.z - r)) / (2 * r), cy = Math.cos(n.yaw), sy = Math.sin(n.yaw); b.pitch = Math.atan(gx * cy - gz * sy); b.roll = -Math.atan(gx * sy + gz * cy); let y = 0; for (let k = 0; k < 16; k++) { const q = k * 0.7854, m = k < 8 ? 0.5 : 0.25, X = Math.cos(q) * m, Z = Math.sin(q) * m; y = Math.max(y, floor(n.x + X, n.z + Z) - floor(n.x, n.z) - gx * X - gz * Z); } for (let k = 0; k < 3; k++) { const m = 0.7 + k * 0.17, X = -cy * m, Z = sy * m; y = Math.max(y, floor(n.x + X, n.z + Z) - floor(n.x, n.z) - gx * X - gz * Z); } b.pos.set(n.x, floor(n.x, n.z) + y + 0.06 + lift + Math.max(0, b.amp - 0.22) * 0.1, n.z); b.yaw = n.yaw; }); this.nap.flush(); for (const e of this.S) e.p.flush();
    // 让开区：头前一点到身后一段
    for (const c of this.cap) { const o = c.o, W = o === this.whale, z = o.size, f = 0.45 * z, cp = Math.cos(o.pitch || 0), dx = Math.cos(o.yaw) * cp, dy = Math.sin(o.pitch || 0), dz = -Math.sin(o.yaw) * cp, k = c.kb * z, e = c.kb + 0.45, q = z * (W ? o.u.uTurn.value * e / 0.95 : (o.bend || 0) * (0.073 + 0.387 * e / 0.95)); /* 转弯时尾巴甩向一侧，让开区跟着偏 */
      c.a.set(o.pos.x + dx * f, o.pos.y + dy * f + (W ? 0.25 : 0), o.pos.z + dz * f, c.r * z); c.b.set(o.pos.x - dx * k + Math.sin(o.yaw) * q, o.pos.y - dy * k, o.pos.z - dz * k + Math.cos(o.yaw) * q, c.r * z * c.k); }
    this.shoal(dt, t);
    for (const m of this.bags) { m.position.x += Math.sin(t * 0.3 + m.userData.s) * 0.1 * dt; m.position.y += Math.sin(t * 0.5 + m.userData.s) * 0.09 * dt; m.rotation.set(Math.sin(t * 0.4 + m.userData.s) * 0.5, t * 0.2 + m.userData.s, Math.sin(t * 0.33 + m.userData.s) * 0.6); }
    if (this.tool === "photo") { const k = this.aim(), s = this.ctx.stage.screen(this.target()); this.ctx.reticle(this.inWin(s) ? s : null, this.vis[k]); }
  }
  /** 接下来四秒多里，翻跟头要用的那一圈水有没有别的大家伙经过 */
  room(e) { for (let k = 0; k < 7; k++) { const T = k * 0.75, q = e.lane.at(e.s + e.d * e.c.v * T, e.d, _o), x = q.x, y = q.y + 0.5, z = q.z; for (const f of this.S) { if (f === e) continue; for (let i = 0; i < f.p.L.length; i++) { f.lane.at(f.s - f.d * (f.c.gap ? f.c.gap[i] : 0) + f.d * f.c.v * T, f.d, _o); if (Math.hypot(_o.x - x, _o.y - y, _o.z - z) < 2.6 + f.p.L[i].size * 0.6) return false; } } this.ws.lane.at(this.ws.s + this.ws.d * WHALE.v * T, this.ws.d, _o); if (Math.hypot(_o.x - x, _o.z - z) < 6.5) return false; this.ts.lane.at(this.ts.s + this.ts.d * TURTLE.v * T, this.ts.d, _o); if (Math.hypot(_o.x - x, _o.y - y, _o.z - z) < 3.2) return false; } return true; }
  /** 披风它们爱翻跟头：靠窗的那半圈，四周没有别的动物才翻 */
  somersault(e, b, dt) { if (this.roll <= 0) { if ((e.nx = (e.nx ?? 9) - dt) > 0 || this.unseen(b.pos, 0) || b.pos.z < e.lane.cz + 0.5 || Math.abs(b.pos.x) > 2.2) return; if (!this.room(e)) { e.nx = 1; return; } this.roll = 1; e.nx = 20 + Math.random() * 20; } this.roll -= dt / 4.2; const q = clamp(1 - this.roll, 0, 1), a = q * q * (3 - 2 * q) * TAU, r = 0.62; b.pos.y += (1 - Math.cos(a)) * r; b.pos.x += Math.cos(b.yaw) * Math.sin(a) * r; b.pos.z -= Math.sin(b.yaw) * Math.sin(a) * r; b.pitch += a; b.roll *= 1 - Math.sin(q * Math.PI); b.bend = 0; }
  /** 鱼群 */
  shoal(dt, t) {
    const F = this.F, z = this.B0, B = F.sardine, u = B.u, c = u.uC.value; c.set(z.c[0] + z.w[0] * Math.sin(t * 0.061), z.c[1] + z.w[1] * Math.sin(t * 0.083 + 1), z.c[2] + z.w[2] * Math.sin(t * 0.047 + 2), 0); B.mid.x = c.x; B.mid.y = c.y; B.mid.z = c.z; let near = 9; for (const k of this.cap) { const d = Math.hypot(k.a.x - c.x, k.a.y - c.y, k.a.z - c.z) - k.a.w - z.R; if (k.a.w > 0.6 && d < near) near = d; } const calm = clamp(near / 3, 0, 1); this.calm += (calm - this.calm) * Math.min(1, dt * 0.9); const s = Math.max(0, Math.sin(t * 0.043)) * this.calm, e = u.uE.value; e.y = 1.1 * s * s; u.uR.value.set(z.R * (0.9 + 0.1 * this.calm), z.H * (0.92 + 0.08 * this.calm), 0, 0); u.uW.value.z = 0.3 * Math.sin(t * 0.05); B.tick(dt, 1.35 - 0.35 * this.calm);
    for (const id of RUN) { const f = F[id], C = f.u.uC.value, R = f.u.uR.value, W = f.u.uW.value; f.tick(dt); const th = W.x * f.t + W.y; f.mid.x = C.x + Math.cos(th) * R.x; f.mid.y = C.y; f.mid.z = C.z + Math.sin(th) * R.y; } { const f = F.bigeye, C = f.u.uC.value, h = this.kind && ZONE[this.kind].tower.h; f.tick(dt); f.mid.x = C.x; f.mid.y = C.y + h / 2; f.mid.z = C.z; }
    { const w = this.whale, g = F.goldtrev, r = g.u.uR.value; this.along(w, 0.5, _v); g.u.uC.value.set(_v.x, _v.y, _v.z, 0); r.set(Math.cos(w.yaw) * Math.cos(w.pitch), Math.sin(w.pitch), -Math.sin(w.yaw) * Math.cos(w.pitch), 0); g.tick(dt); }
    // 珊瑚上的小鱼：大动物从头顶经过就往珊瑚里缩
    let k = 1; const H = this.R.heads; for (const p of this.cap) for (let i = 0; i < H.length; i += 2) { if (H[i][2] < -7) continue; const d = Math.hypot(p.a.x - H[i][0], (p.a.y - H[i][1] - 1) * 1.1, p.a.z - H[i][2]) - p.a.w; if (d < 2.2) k = Math.min(k, clamp((d - 0.7) / 1.5, 0.25, 1)); } this.hide = lerp(this.hide ?? 1, k, Math.min(1, dt * (k < (this.hide ?? 1) ? 3 : 0.5))); for (const id of NOOK) { F[id].u.uE.value.w = this.hide; F[id].tick(dt); }
    for (const id in F) if (F[id].m < 3) F[id].shy(this.cap);
  }
  onTool(id, o) { if (o === "photo") this.ctx.reticle(null, null, true); }
  gauges() { return [["窗面", clamp(100 - this.st.dirt * 100, 4, 100)], ["识别照", (this.st.photos.length / VISIT.length) * 100, this.st.photos.length + "/" + VISIT.length]]; }
}
