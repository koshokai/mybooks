// 水母厅：调水流、喂丰年虾幼体、吸走伞下的气泡、换灯光、培育水螅体
import * as THREE from "three";
import { Hall, makePipette, clamp, lerp, U } from "./hall.js";
import { makeBackdrop, makeShafts, makeSnow } from "./stage.js";
import { SeaJelly, JELLY } from "./jellies.js";

export const JLIGHT = [
  { id: "deep", n: "深海蓝", top: "#2a68a8", mid: "#164680", bot: "#06142c", l: "#eef3f8", b: "#5a7fbc", sw: "linear-gradient(160deg,#2a63ff,#03103f)" },
  { id: "rose", n: "樱粉", top: "#8a3a62", mid: "#5a2850", bot: "#120818", l: "#fbeef2", b: "#b87092", sw: "linear-gradient(160deg,#ff7ab6,#3a1060)" },
  { id: "aqua", n: "浅海青", top: "#1a7a86", mid: "#0f5a6c", bot: "#04161f", l: "#eef8f6", b: "#66a8ac", sw: "linear-gradient(160deg,#2fe0d0,#03304a)" },
  { id: "dusk", n: "日落橙", top: "#9a5430", mid: "#5c3230", bot: "#120a10", l: "#fff2e2", b: "#c08a62", sw: "linear-gradient(160deg,#ff9a4a,#4a1450)" },
  { id: "moon", n: "黑底", top: "#1c232c", mid: "#10161e", bot: "#04060a", l: "#ffffff", b: "#8c9aac", sw: "linear-gradient(160deg,#5a6674,#070a10)" },
];
const NB = 420;
export class JellyHall extends Hall {
  constructor(ctx) {
    super(ctx, "jelly"); this.arch = true; this.glowK = 3.6; this.name = "水母厅"; this.water = { ck: 0 };
    this.tools = [{ id: "flow", n: "水流", i: "flow" }, { id: "feed", n: "喂食", i: "pip" }, { id: "bubble", n: "吸气泡", i: "bubble" }, { id: "light", n: "灯光", i: "lamp" }, { id: "nursery", n: "育苗", i: "polyp", sheet: true }];
    const s = this.scene; this.bd = makeBackdrop(s, { z: -10, top: "#0a3fd0", mid: "#0b2fae", bot: "#02093a", rays: 1.5, glow: 0.7, w: 90, h: 44, s: 0.62 });
    this.sh = makeShafts(s, { z: 1.6, col: "#8fb4ff", k: 0.10 }); this.sh2 = makeShafts(s, { z: -4.5, col: "#8fb4ff", k: 0.2 }); this.sh2.mesh.renderOrder = 3; makeSnow(s, 300, { col: "#b8cff0", size: 0.013, a: 0.42, box: [18, 9, 9] }); makeSnow(s, 26, { col: "#a8c0e8", size: 0.10, a: 0.045, box: [9, 8, 2] }).mesh.position.z = 1.6;
    this.cur = { top: new THREE.Color(), mid: new THREE.Color(), bot: new THREE.Color(), l: new THREE.Color("#fff"), b: new THREE.Color("#4a7cff"), f: new THREE.Color("#143a68") }; this.list = []; this.crowdJ = [];
    this.pip = makePipette(); this.pip.traverse((o) => { if (o.material && !o.material.transparent && o.material.isMeshStandardMaterial) o.material = o.material; }); s.add(this.pip); this.lights({ sun: 1.6, hemi: 1.1 });
    // 丰年虾幼体
    this.bP = new Float32Array(NB * 3); this.bA = new Float32Array(NB); this.br = Array.from({ length: NB }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: Math.random() * 60 })); this.bi = 0;
    const g = (this.bG = new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(this.bP, 3)); g.setAttribute("aA", new THREE.BufferAttribute(this.bA, 1)); this.bU = { uH: { value: 800 } };
    this.bm = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.bU, transparent: true, depthWrite: false, vertexShader: "attribute float aA; uniform float uH; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 0.045 * uH / -mv.z; }", fragmentShader: "varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.45, d) * vA; if (a < 0.02) discard; gl_FragColor = vec4(mix(vec3(0.72, 0.34, 0.14), vec3(0.86, 0.6, 0.38), smoothstep(0.6, 0.0, d)) * 1.15, a); }" }));
    this.bm.frustumCulled = false; this.bm.renderOrder = 8; s.add(this.bm);
    // 伞下的气泡
    this.bubM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, roughness: 0.02, clearcoat: 1, envMapIntensity: 2.4, depthWrite: false, fog: false }); this.bubG = new THREE.SphereGeometry(0.075, 20, 14);
    this.flowShow = 0; this.t = 0; this.cycle = false;
    // 水流示意：沿环流跑动的细线
    const fg = new THREE.BufferGeometry(), FN = 26, fp = [], fa = []; for (let i = 0; i < FN; i++) for (let k = 0; k < 14; k++) for (const sd of [-1, 1]) { fp.push(i, k / 13, sd); fa.push(Math.random()); } const fi = []; for (let i = 0; i < FN; i++) for (let k = 0; k < 13; k++) { const a = i * 28 + k * 2; fi.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    fg.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3)); fg.setIndex(fi); this.fU = { uTime: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Vector4() }, uCol: { value: new THREE.Color("#cfe6ff") } };
    this.fm = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: this.fU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: "uniform float uTime; uniform vec4 uC; varying float vA; varying float vS; float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); } void main(){ float i = position.x, k = position.y; float r = 0.35 + 0.6 * h(i + 1.0); float a = h(i + 7.0) * 6.283 + uTime * (0.8 + 0.4 * h(i + 3.0)) - (1.0 - k) * 0.55; vec2 d = vec2(cos(a), sin(a)); vec2 p = uC.xy + d * uC.zw * (r + position.z * 0.0035 * sin(k * 3.14159)); vA = k; vS = r; gl_Position = projectionMatrix * viewMatrix * vec4(p, -0.6 + h(i) * 1.5, 1.0); }", fragmentShader: "uniform float uA; uniform vec3 uCol; varying float vA; varying float vS; void main(){ gl_FragColor = vec4(uCol * uA * sin(vA * 3.14159) * 0.8, 1.0); }" })); this.fm.frustumCulled = false; this.fm.renderOrder = 9; s.add(this.fm);
  }
  sync() { const ids = new Set(this.st.list.map((d) => d.id)); this.list = this.list.filter((j) => ids.has(j.d.id) || (j.dispose(), false)); for (const d of this.st.list) if (!this.list.some((j) => j.d.id === d.id)) this.list.push(new SeaJelly(d, this.scene, this.B)); }
  /** 缸深处的同伴：越远越小、越淡，慢慢化进水色里 */
  school() { const st = this.ctx.stage, D = st.dist, n = this.port ? 13 : 17, bands = [[-4.2, -3.0], [-6.4, -4.4], [-8.8, -6.6]]; for (const j of this.crowdJ) j.dispose(); this.crowdJ = [];
    for (let i = 0; i < n; i++) { const z = bands[i % 3], k = (D - (z[0] + z[1]) / 2) / D, B = this.B, cx = (B.x0 + B.x1) / 2, cy = st.camY; this.crowdJ.push(new SeaJelly({ sp: i === 5 ? "nettle" : "moon", k: lerp(0.5, 1.15, Math.random()), far: 1 }, this.scene, { x0: cx + (B.x0 - cx) * k, x1: cx + (B.x1 - cx) * k, y0: cy + (B.y0 - cy) * k, y1: cy + (B.y1 - cy) * k, z })); } for (const j of this.crowdJ) { j.mates = this.crowdJ; j.mesh.renderOrder = 4; } }
  onLayout(W, port) { this.sync(); for (const j of this.list) { const p = j.pos; if (p.x < W.x0 || p.x > W.x1 || p.y > W.y1) { p.x = lerp(W.x0 + 0.5, W.x1 - 0.5, Math.random()); p.y = lerp(W.y0 + 1, W.y1 - 1, Math.random()); for (const h of j.hist) h.p.copy(p); } } this.fU.uC.value.set(W.cx, W.cy, W.hx * 0.9, W.hy * 0.9); const st = this.ctx.stage, k = (st.dist + 10) / st.dist; this.bd.u.uY.value.set(st.camY + (W.y0 - st.camY) * k, st.camY + (W.y1 - st.camY) * k); const key = (port ? "p" : "l") + Math.round(innerWidth / 40); if (this.sk !== key) { this.sk = key; this.school(); } }
  onEnter() { this.sync(); this.applyLight(true); }
  applyLight(now) { const L = JLIGHT.find((l) => l.id === this.st.light) || JLIGHT[0]; this.tl = L; if (now) for (const k in this.cur) if (L[k]) this.cur[k].set(L[k]); }
  addBubbles(n = 3) { const c = this.list.filter((j) => !j.c.bottom); for (let i = 0; i < Math.min(n, c.length); i++) { const j = c[i]; if (!j.bub) { j.bub = new THREE.Mesh(this.bubG, this.bubM); j.bub.renderOrder = 7; this.scene.add(j.bub); } } }
  get bubbles() { return this.list.filter((j) => j.bub).length; }
  onTool(id) { this.pip.visible = false; this.pip.userData.fluid.visible = id === "feed"; }
  squirt(p, dt) { this.acc = (this.acc || 0) + dt * 95; while (this.acc > 1) { this.acc--; const b = this.br[this.bi]; this.bi = (this.bi + 1) % NB; b.life = 14; b.p.set(p.x + (Math.random() - 0.5) * 0.06, p.y - 0.02, p.z + (Math.random() - 0.5) * 0.1); b.v.set((Math.random() - 0.65) * 0.9, -0.5 - Math.random() * 0.7, (Math.random() - 0.5) * 0.7); } }
  down(x, y) { this.held = { x, y }; if (this.tool === "bubble") return this.suck(x, y); }
  move(x, y) { if (this.held) { this.held.x = x; this.held.y = y; } }
  up() { this.held = null; if (this.tool === "feed") this.pip.visible = false; }
  pick(x, y, r = 58, L = this.list) { let best = null, bd = r; for (const j of L) { const s = this.ctx.stage.screen(j.pos), d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = j; } } return best; }
  tap(x, y) { if (this.tool) return; const j = this.pick(x, y); const f = j || this.pick(x, y, 40, this.crowdJ); if (f) { f.flash = 0.8; this.ctx.card(f.d.sp); return true; } }
  suck(x, y) { const j = this.pick(x, y, 80); if (!j) return; if (!j.bub) { this.ctx.hint("这只伞下没有气泡，找找伞里有亮圆点的"); return; }
    this.pipT = 0.6; this.pip.position.copy(j.pos).add(_v.set(0.05, -0.1, 0.5)); this.pip.visible = true; this.ctx.sparks.bubbles(j.pos, 10, 0.1); j.bub.removeFromParent(); j.bub = null; j.flash = 1; this.ctx.audio.pop(); this.ctx.sparks.hearts(j.pos, 2); const left = this.bubbles; this.ctx.progress("jelly.bubble", (this.bub0 - left) / this.bub0); if (!left) this.ctx.finish("jelly.bubble"); }
  who(id) { return this.list.find((j) => j.d.sp === id) || null; }
  come(id) { const j = this.who(id), B = this.B; if (!j || j.c.bottom) return; j.pos.set((B.x0 + B.x1) / 2 + (id === "moon" ? -0.35 : 0.45), B.y0 + (B.y1 - B.y0) * 0.52, 1.1); if (j.hist) for (const h of j.hist) h.p.copy(j.pos); }
  prepare(job) { if (job === "bubble") { if (!this.bubbles) this.addBubbles(3); this.bub0 = this.bubbles; } if (job === "feed") for (const j of this.list) { j.full = Math.min(j.full, 0.12); } if (job === "flow") { this.st.flow = Math.random() < 0.5 ? 0.12 : 0.94; this.ok = 0; } }
  get okFlow() { return this.st.flow > 0.4 && this.st.flow < 0.62; }
  update(dt, t) {
    const S = this.st, B = this.B, L = this.tl || JLIGHT[0], k = 1 - Math.exp(-dt * 1.6);
    if (S.cycle) { this.cT = (this.cT || 0) + dt; if (this.cT > 9) { this.cT = 0; const i = JLIGHT.indexOf(L); S.light = JLIGHT[(i + 1) % JLIGHT.length].id; this.applyLight(); } }
    for (const q in this.cur) if (q !== "f") this.cur[q].lerp(_c.set(L[q]), k); const C = this.cur; C.f.copy(C.mid).multiplyScalar(1.15); this.sh2.u.uCol.value.copy(C.b); this.bd.u.uTop.value.copy(C.top); this.bd.u.uMid.value.copy(C.mid); this.bd.u.uBot.value.copy(C.bot); this.sh.u.uCol.value.copy(C.b); this.frame.bot.copy(C.mid).multiplyScalar(1.5); this.frame.top.copy(C.top).lerp(C.l, 0.12); this.L.hemi.color.copy(C.b); this.L.sun.color.copy(C.l);
    const sick = clamp((45 - S.food) / 45, 0, 1) * 0.6 + (this.okFlow ? 0 : 0.2);
    for (const j of this.list) { j.health = 1 - sick; j.mates = this.list; j.update(dt, t, S.flow, C); if (j.full > 0) j.full = Math.max(0, j.full - dt * 0.0012); if (j.bub) { j.bub.position.copy(j.pos).addScaledVector(j.axis, 0.05 * j.size).add(_v.set(Math.sin(t * 3 + j.seed) * 0.02, 0.02, 0.06)); j.bub.scale.setScalar(1 + 0.08 * Math.sin(t * 4 + j.seed)); } }
    for (const j of this.crowdJ) j.update(dt, t, S.flow, C);
    // 丰年虾
    const f = S.flow, cx = (B.x0 + B.x1) / 2, cy = (B.y0 + B.y1) / 2, hx = (B.x1 - B.x0) / 2, hy = (B.y1 - B.y0) / 2;
    if (this.tool === "feed" && this.held) { const nj = this.pick(this.held.x, this.held.y, 110); this.pz = lerp(this.pz ?? 0.35, nj ? nj.pos.z : 0.35, 1 - Math.exp(-dt * 9)); const p = this.carry(this.pip, this.held.x, this.held.y, this.pz, dt); this.squirt(p, dt); this.pip.userData.bulb.scale.set(0.86, 1, 0.86); this.sfx = (this.sfx || 0) - dt; if (this.sfx < 0) { this.sfx = 0.16; this.ctx.audio.squirt(); } }
    if (this.pipT > 0) { this.pipT -= dt; if (this.pipT <= 0) this.pip.visible = false; }
    for (let i = 0; i < NB; i++) { const b = this.br[i]; if (b.life <= 0) { this.bA[i] = 0; continue; } b.life -= dt; const p = b.p, nx = (p.x - cx) / hx, ny = (p.y - cy) / hy; b.v.multiplyScalar(Math.exp(-dt * 2.4)); p.x += (b.v.x - ny * f * 0.5 + Math.sin(t * 2.3 + b.s) * 0.13) * dt; p.y += (b.v.y + nx * f * 0.5 + Math.cos(t * 1.9 + b.s * 1.7) * 0.12 - 0.02) * dt; p.z += (b.v.z + Math.sin(t * 1.3 + b.s * 2.3) * 0.08) * dt;
      for (const j of this.list) { if (j.full >= 1) continue; const d = p.distanceToSquared(j.pos), r = 0.7 * j.size; if (d < r * r) { b.v.addScaledVector(_v.copy(j.pos).sub(p), dt * 9); if (d < r * r * 0.3) { b.life = 0; j.full = Math.min(1, j.full + 0.1); j.flash = Math.max(j.flash, 0.25); if (j.full >= 1) { this.ctx.sparks.hearts(j.pos, 2); this.ctx.audio.happy(); this.fed(); } break; } } }
      this.bP[i * 3] = p.x; this.bP[i * 3 + 1] = p.y; this.bP[i * 3 + 2] = p.z; this.bA[i] = Math.min(1, b.life * 0.7) * 0.95; }
    this.bG.attributes.position.needsUpdate = this.bG.attributes.aA.needsUpdate = true; this.bU.uH.value = this.ctx.sparks.u.uH.value;
    this.flowShow = lerp(this.flowShow, this.tool === "flow" ? 1 : 0, k); this.fU.uTime.value += dt * (0.15 + f * 2.4); this.fU.uA.value = this.flowShow * (0.25 + f * 0.6);
    if (this.tool === "flow") { this.ok = this.okFlow ? (this.ok || 0) + dt : 0; if (this.job("flow")) { this.ctx.progress("jelly.flow", this.ok / 2.5); if (this.ok > 2.5) this.ctx.finish("jelly.flow"); } }
  }
  fed() { const n = this.list.filter((j) => j.full >= 0.8).length, need = Math.max(1, Math.ceil(this.list.length * 0.8)); this.st.food = Math.min(100, Math.max(this.st.food, (n / this.list.length) * 100)); this.ctx.progress("jelly.feed", n / need); if (n >= need) this.ctx.finish("jelly.feed"); }
  gauges() { const f = this.st.flow; return [["饱腹", this.st.food], ["水流", this.okFlow ? 100 : clamp(100 - Math.abs(f - 0.51) * 180, 5, 70), f < 0.4 ? "偏弱" : f > 0.62 ? "偏强" : "合适"]]; }
}
const _v = new THREE.Vector3(), _c = new THREE.Color(); void JELLY; void U;
