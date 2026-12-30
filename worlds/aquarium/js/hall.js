/* ======================================================================
   新展厅怎么接进来（以极地厅 "polar" 为例，只需要新文件，不用改别的）

   一、js/polar-data.js   默认导出内容登记表，开机就载入，所以只放文字和小函数，不要 import three
   export default {
     hall: { id: "polar", n: "极地厅", s: "一句介绍", a: "白鲸、北极熊、企鹅、海豹", k: "极", c: "#a8d4ea", day: 4 },
         // a 会写在地图上，k 是一个字的标记，c 是标记底色；day 第几天亮灯，或 rep 心意多少亮灯（二选一）。没亮灯也能先进去看
     before: "ocean",                                   // 排在哪个厅前面
     load: async () => (await import("./hall-polar.js")).PolarHall,
     save: { food: 60 },                                // 本厅存档的初始值，之后用 this.st 或 S.halls.polar 读写；老存档会自动补上
     jobs: { "polar.feed": { t: "北极熊饿了", call: "北极熊饿了，在雪地里来回走", yes: "它趴在雪里，慢慢吃完了", who: "bear0", tool: "feed", tn: "工具名", how: "怎么做，一句", why: "真实的道理，一句", coin: 24 } },
         // t 是动物此刻的感受（十几个字以内，会接着显示「，去极地厅」），call 是开场页那一句（省了就用 t），yes 是照看好以后的一句，who 是谁在等（friends 里的 id；是一群、没有单独名字时就省掉，按钮会写「它们」，镜头不走近）
         // coin 只在幕后加贝壳，不会写在这件事旁边。键必须是「厅id.名字」。tool 要等于下面 tools 里的 id；不用工具的写 tool: null, tn: ""
     friends: [{ id: "bear0", sp: "bear", n: "糯米",          // 有名字的住客。id 全馆唯一，sp 是图鉴 id
       food: "冻着鱼的冰块",                              // 最爱吃的，接在「爱吃」后面
       idle: "糯米趴在雪地上，抬头闻了闻",                // 今天没什么事时，开场页说的话（不加句号）
       back: "糯米走到了玻璃边",                          // 隔了一阵没来时说的话，要温柔，不许让人内疚
       night: "糯米把鼻子埋进前爪，睡着了",               // 晚安页上的一句（不加句号）
       habits: ["真实的小习惯一", "二", "三"],            // 见过 2、5、9 回以后各露出一条，正好写三条
       here: (S) => true }],                              // 可省；返回 false 表示它现在不在。n、sp、idle、back、night 也可以写成 (S) => 值
     pool: (st, S) => ["polar.feed"],                   // 今天可能轮到的事，每天从里面挑一件，尽量不和昨天重复；至少给两件
     codex: [{ id: "beluga", h: "polar", n: "白鲸", a: "别名，可省", l: "Delphinapterus leucas", f: ["事实一", "事实二"] }],
     quiz: [{ h: "polar", who: "一位爷爷", q: "问题", a: ["正确答案写第一个", "错", "错"], e: "解释" }],     // 至少两条
     wish: [{ h: "polar", who: "", q: "", how: "", tool: "", ok: (st) => false }],   // 可省；ok 看本厅存档
     talk: [], diary: (S) => ["当天照看过本厅时，日记里可能出现的句子"],            // 可省
     drift: (st, hours) => {},                          // 离开时慢慢变饿，变化要温和，有下限
     night: (st, S, done) => {},                        // 过夜；done 是今天照看过的键数组
     care: (st) => [st.food],                           // 0 到 100 的几个数，只在幕后用；第一个数要是饱腹，开场页靠它判断谁最饿
     done: (key, st, S) => {},                          // 本厅某件事刚照看好时改存档
     drag: ["feed"],                                    // 需要按住拖动的工具；其余工具只收到 tap
     tip: { feed: "拿起工具时的一句提示" },
     panels: { feed: (api) => ["html", (p) => {}] },    // 可省；api = { st, hall, K, S, audio, redraw(), strip(), gauges(), img(id), fillPics(p) }
     strip: (job, st, hall) => null,                    // 可省；返回字符串就换掉上方条子上的话，分步的时候用
     icons: { ball: "M4 4h8|M12 12h4" },                // 可省；24×24 线条图标，多段用 | 隔开
     thumb: async (id, objThumb) => objThumb("polar-" + id, () => object3D, { fw: 宽, fh: 高, c: [x, y, z], elev: 0.2 }),  // 图鉴小图，返回 dataURL
     shop: null,                                        // 可省；{ max, items: [{ k, n, c }], add(st, item, nid), count(st) }
   };

   二、js/hall-polar.js   导出 PolarHall，继承本文件的 Hall
   export class PolarHall extends Hall {
     static async pre() {}                              // 可省；进厅前先载贴图、模型
     constructor(ctx) { super(ctx, "polar"); this.name = "极地厅";
       this.tools = [{ id: "feed", n: "喂食", i: "feed" }];   // 最多 5 个；i 用 app.js 里 ICON 的名字，或自己 icons 里的
       this.water = { absK, surf, ck, cc, cc2 };        // 水体参数：吸收、水面高度、焦散强度和颜色；没有水就 { ck: 0 }
       this.winW = 3.9; this.landH = 6.1;               // 竖屏时玻璃宽、横屏时可见高（世界单位）；this.tall 竖屏时玻璃最高是宽的几倍（东西都在底下的厅，别留一大片空水）；this.arch = true 是拱形窗
       this.bloom = [0.2, 0.9]; }                       // 可省；[强度, 阈值]
     onLayout(W, port) {}                               // 窗口尺寸变了：W = { x0, x1, y0, y1, cx, cy, hx, hy }；动物的活动范围用 this.B。玻璃在 z = ZF，动物在它后面（z 更小）
     onEnter() {}  onLeave() {}  sync() {}              // sync：按存档重摆，隔天和来了新住客后会调用；换天后 this.gone 为真会重来
     who(id) {}                                         // 必须有：按 friends 的 id 返回 { pos: THREE.Vector3 }，镜头会走到它面前，点到它附近 95 像素内就算认出它；不在就返回 null
                                                        // 一个厅分几个场地的，在这里先切到它所在的场地再返回
     come(id) {}                                        // 可省：隔了一阵没来，让这只先到玻璃边等着（走真实的动作）
     prepare(job) {}                                    // 当天第一次进厅时，为「job」（不带厅名）摆好场面
     onTool(id, old) {}                                 // 工具切换，id 为 null 表示放下
     down(x, y) {} move(x, y) {} up() {}                // 按住拖动的工具；坐标是屏幕像素，用 this.ctx.stage.at(x, y, z) 换成世界坐标
     tap(x, y) {}                                       // 轻点。没拿工具时点到动物要 this.ctx.card("beluga")，这样会记进图鉴
     update(dt, t) {}                                   // 每帧
     gauges() { return [["饱腹", 0到100, "可省的显示文字"]]; }   // 最多 3 个，画在厅名旁边，每 0.4 秒读一次
     get list() {}                                      // 可省
   }
   外框和墙会用 this.frame.bot / this.frame.top 两个颜色给墙和地面打反光，跟着水色设就行。

   三、照看时用的钩子
     this.job("feed")                       今天有没有这件还没照看的事（有则返回对象）
     this.ctx.progress("polar.feed", 0.4)   进度条，只增不减
     this.ctx.finish("polar.feed")          做完；没排到时调用也没事
     this.ctx.hint("一句提示") / toast("一句") / card(id) / audio.happy() .no() .pop() .splash?.() / sparks.bubbles(pos, n) .puff(...)
     一进厅 app 会调 prepare；手机横竖屏切换会调 onLayout；this.st 改完不用手动存，app 会存
   测试口：window.__ak.go("polar")、__ak.pickTool("feed")、__ak.finish("polar.feed")、__ak.adv(秒)、__ak.K.S（存档）
   相处的记忆：app 会记（S.bond[id]，认识几天、看过几回、小习惯），厅里只要做好 who()，点到动物时调 ctx.card(图鉴id)，做完调 ctx.finish，不用自己存。
   语气：写动物的感受和需要，不写差事、报酬、打分那一类的词；感情来自真实的行为；谁都不会因为你没来而生病或死掉。
   规矩：不出现人的形象；动物不加表情；不用任何影视作品里的角色名。
   ====================================================================== */
// 展厅的公共底座：场景、边界、工具状态、小特效、手持道具
import * as THREE from "three";
import { U, T, clamp, lerp } from "./gfx.js";
import { ZF } from "./stage.js";

export class Sparks { // 气泡、爱心、亮点：全馆共用一套粒子
  constructor(n = 420) {
    this.n = n; this.i = 0; this.L = Array.from({ length: n }, () => ({ life: 0 }));
    const g = (this.g = new THREE.BufferGeometry()); this.P = new Float32Array(n * 3); this.C = new Float32Array(n * 4); this.S = new Float32Array(n * 2);
    g.setAttribute("position", new THREE.BufferAttribute(this.P, 3)); g.setAttribute("aC", new THREE.BufferAttribute(this.C, 4)); g.setAttribute("aS", new THREE.BufferAttribute(this.S, 2));
    this.u = { uH: { value: 800 } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: "attribute vec4 aC; attribute vec2 aS; uniform float uH; varying vec4 vC; varying float vK; void main(){ vC = aC; vK = aS.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aS.x * uH / -mv.z; }",
      fragmentShader: `varying vec4 vC; varying float vK; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y; float d = length(p), a = 0.0; vec3 c = vC.rgb;
        if (vK < 0.5) { a = smoothstep(1.0, 0.0, d); a *= a; gl_FragColor = vec4(c * a * vC.a, a * vC.a * 0.35); return; }
        if (vK < 1.5) { float r = smoothstep(1.0, 0.86, d) * smoothstep(0.55, 0.95, d); float h = smoothstep(0.3, 0.0, length(p - vec2(-0.35, 0.4))); a = r * 0.6 + h + 0.06 * step(d, 0.95); gl_FragColor = vec4(c * a * vC.a, a * 0.4 * vC.a); return; }
        if (vK < 2.5) { vec2 q = p * 1.25; q.y -= 0.1; float h = q.x * q.x + pow(q.y * 1.1 - sqrt(abs(q.x)) * 0.62, 2.0); a = smoothstep(0.75, 0.62, h); gl_FragColor = vec4(c * a * vC.a, a * vC.a); return; }
        float s = max(0.0, 1.0 - abs(p.x) * 6.0 - abs(p.y) * 0.9) + max(0.0, 1.0 - abs(p.y) * 6.0 - abs(p.x) * 0.9); a = clamp(s, 0.0, 1.0); gl_FragColor = vec4(c * a * vC.a, a * vC.a * 0.4); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 40;
  }
  add(x, y, z, vx, vy, vz, life, size, col, kind = 0, a = 1) { const p = this.L[this.i]; this.i = (this.i + 1) % this.n; _c.set(col); Object.assign(p, { x, y, z, vx, vy, vz, life, max: life, size, r: _c.r, g: _c.g, b: _c.b, k: kind, a, w: Math.random() * 6 }); }
  bubbles(p, n = 8, sp = 0.15) { for (let i = 0; i < n; i++) this.add(p.x + (Math.random() - 0.5) * sp, p.y + (Math.random() - 0.5) * sp, p.z + 0.1, 0, 0.5 + Math.random() * 0.7, 0, 1.6 + Math.random() * 1.6, 0.05 + Math.random() * 0.09, "#dff6ff", 1); }
  /** 小小的庆祝：一串细气泡 */
  hearts(p, n = 3) { this.bubbles(p, n * 3, 0.3); }
  stars(p, n = 10, col = "#e8f0ea", sp = 0.9) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * sp * 0.6; this.add(p.x, p.y, p.z + 0.2, Math.cos(a) * r, Math.sin(a) * r, 0, 0.7 + Math.random() * 0.5, 0.025 + Math.random() * 0.03, col, 0, 0.7); } }
  puff(p, n, col, sp = 0.3, life = 1.4, size = 0.3) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * sp; this.add(p.x, p.y, p.z, Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * sp, life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8), col, 0, 0.5); } }
  update(dt, h) {
    this.u.uH.value = h; for (let i = 0; i < this.n; i++) { const p = this.L[i]; if (p.life > 0) { p.life -= dt; const f = Math.exp(-dt * (p.k === 1 ? 0.2 : 1.6)); p.vx *= f; p.vz *= f; if (p.k !== 1 && p.k !== 2) p.vy *= f; p.x += (p.vx + (p.k === 1 ? Math.sin(p.w + p.life * 7) * 0.12 : 0)) * dt; p.y += p.vy * dt; p.z += p.vz * dt; const t = p.life / p.max, a = Math.min(1, t * 3) * Math.min(1, (1 - t) * 12 + 0.2) * p.a; this.P[i * 3] = p.x; this.P[i * 3 + 1] = p.y; this.P[i * 3 + 2] = p.z; this.C[i * 4] = p.r; this.C[i * 4 + 1] = p.g; this.C[i * 4 + 2] = p.b; this.C[i * 4 + 3] = a; this.S[i * 2] = p.size * (p.k === 0 ? 1.5 - t * 0.5 : 1); this.S[i * 2 + 1] = p.k; } else this.S[i * 2] = 0; }
    for (const k of ["position", "aC", "aS"]) this.g.attributes[k].needsUpdate = true;
  }
}
const _c = new THREE.Color();

/** 玻璃滴管：喂食和吸气泡都用它 */
export function makePipette() {
  const g = new THREE.Group();
  const pts = [[0.004, 0], [0.012, 0.02], [0.016, 0.3], [0.034, 0.42], [0.04, 0.5], [0.04, 1.15], [0.046, 1.17], [0.046, 1.2], [0.036, 1.21]].map((p) => new THREE.Vector2(...p));
  const tube = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.38, roughness: 0.05, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, fog: false, envMapIntensity: 1.6 }));
  const fluid = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.01], [0.01, 0.03], [0.012, 0.3], [0.028, 0.42], [0.033, 0.52], [0.033, 0.95], [0, 0.96]].map((p) => new THREE.Vector2(...p)), 18), new THREE.MeshStandardMaterial({ color: 0xff8a3a, emissive: 0xff6a1a, emissiveIntensity: 0.35, roughness: 0.5, fog: false }));
  const bulb = new THREE.Mesh(new THREE.LatheGeometry([[0.044, 1.16], [0.05, 1.18], [0.05, 1.24], [0.075, 1.32], [0.088, 1.42], [0.078, 1.54], [0.05, 1.63], [0, 1.655]].map((p) => new THREE.Vector2(...p)), 28), new THREE.MeshPhysicalMaterial({ color: 0xe8543c, roughness: 0.5, clearcoat: 0.3, fog: false }));
  g.add(fluid, tube, bulb); g.rotation.z = -0.55; g.rotation.x = 0.25; g.visible = false; g.traverse((o) => { o.renderOrder = 45; }); fluid.renderOrder = 44;
  g.userData = { bulb, fluid, tube }; return g;
}
export const COLS = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, new THREE.Color(v)]));

export class Hall {
  constructor(ctx, id) { this.ctx = ctx; this.id = id; this.scene = new THREE.Scene(); this.tool = null; this.B = { x0: -2, x1: 2, y0: 0, y1: 6 }; this.held = null; this.frame = COLS({ bot: "#1a5aa0", top: "#3a9ad0" }); this.built = false; }
  get st() { return this.ctx.game.S.halls[this.id]; }
  /** 光照三件套 */
  lights({ sun = 2.5, sunC = "#eaf6ff", sky = "#bfe4ff", gnd = "#20303a", hemi = 0.9, front = 0.5, frontC = "#cfe6ff", pos = [1.5, 9, 4], shadow = false, area = 6 } = {}) {
    const s = this.scene, L = (this.L = {}); L.sun = new THREE.DirectionalLight(sunC, sun); L.sun.position.set(...pos); s.add(L.sun, L.sun.target); L.hemi = new THREE.HemisphereLight(sky, gnd, hemi); s.add(L.hemi); L.front = new THREE.DirectionalLight(frontC, front); L.front.position.set(-1.5, 2.5, 9); s.add(L.front);
    if (shadow) { const c = L.sun.shadow; L.sun.castShadow = true; c.mapSize.set(1024, 1024); Object.assign(c.camera, { left: -area, right: area, top: area, bottom: -area, near: 0.5, far: 24 }); c.bias = -0.0006; c.normalBias = 0.025; c.radius = 4; }
  }
  layout(W, port) { this.port = port; Object.assign(this.B, { x0: W.x0 - (port ? 0.25 : 0), x1: W.x1 + (port ? 0.25 : 0), y0: W.y0, y1: W.y1 }); Object.assign(T, { X0: this.B.x0, X1: this.B.x1, WATER: this.B.y1 - 0.1 }); this.onLayout && this.onLayout(W, port); }
  /** 构造时旧厅还亮着：先按现在的屏幕方向把地形搭好，换厅时就不用再等 */
  early() { this.onLayout({ ...this.ctx.stage.win }, innerWidth / innerHeight < 0.9); }
  /** 送上显卡之前，把平时进门才摆的东西（礁石、鱼、螃蟹）先摆好；只动本厅自己的，不碰旧厅正在用的水体参数 */
  settle() { if (this.set0) return; this.set0 = 1; const W = { ...this.ctx.stage.win }, port = innerWidth / innerHeight < 0.9; this.port = port; Object.assign(this.B, { x0: W.x0 - (port ? 0.25 : 0), x1: W.x1 + (port ? 0.25 : 0), y0: W.y0, y1: W.y1 }); this.onLayout && this.onLayout(W, port); this.sync && this.sync(); }
  /** 进入展厅：把共用的水体参数换成本厅的 */
  enter() { const W = this.water || {}; T.X0 = this.B.x0; T.X1 = this.B.x1; T.WATER = this.B.y1 - 0.1; U.uAbsK.value = W.absK ?? 0; U.uSurf.value = W.surf ?? 8; U.uCaustK.value = W.ck ?? 0.8; U.uCaustCol.value.set(W.cc || "#ffffff"); U.uCaustCol2.value.set(W.cc2 || W.cc || "#ffffff"); U.uGlow.value = W.glow ?? 0; U.uAlgae.value = 0; U.uFlow.value = 1; U.uTrans.value.setRGB(0, 0, 0); this.onEnter && this.onEnter(); }
  leave() { this.setTool(null); this.onLeave && this.onLeave(); }
  setTool(id) { const o = this.tool; this.tool = id; this.held = null; this.onTool && this.onTool(id, o); }
  fogTo(near = 0, far = 16) { const f = this.scene.fog, d = this.ctx.stage.camera.position.z - ZF; if (f) { f.near = Math.max(0.1, d + near); f.far = d + far; } }
  job(id) { return this.ctx.game.active(this.id + "." + id); }
  /** 手持道具的平滑跟手 */
  carry(obj, x, y, z, dt, tilt = -0.55) { const p = this.ctx.stage.at(x, y, z, _v); obj.position.lerp(p, obj.visible ? 1 - Math.exp(-dt * 22) : 1); obj.visible = true; obj.rotation.z = lerp(obj.rotation.z, tilt + clamp((p.x - obj.position.x) * 0.6, -0.3, 0.3), 1 - Math.exp(-dt * 10)); return obj.position; }
}
const _v = new THREE.Vector3();
export { clamp, lerp, T, U, ZF };
