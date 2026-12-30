// 展厅舞台：共用的渲染器与后期、观景窗外的墙与地面倒影、水体背景与光束、漂浮微粒、镜头
import { due, rest } from "./slice.js";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { autoQuality } from "../../../shared/perf.js";
import { U, clamp, lerp } from "./gfx.js";
import { pre, tex } from "./real.js";

// 水体：从玻璃开始算光程，红光先被吸收，远处溶进水色（不是空气里的雾）
THREE.ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  { float wk = 1.0 / max(fogFar - fogNear, 0.1), wd = max(vFogDepth - fogNear, 0.0) * wk;
    gl_FragColor.rgb = gl_FragColor.rgb * exp(-wd * vec3(1.5, 0.42, 0.3)) ;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - exp(-pow(wd * 1.55, 1.25))); }
#endif
  gl_FragColor = clamp(gl_FragColor, vec4(0.0), vec4(16.0, 16.0, 16.0, 1.0));`; // 细长三角形的边上，多重采样偶尔会算出大得离谱的一点，光晕会把它糊成一片白，这里先收住

export const ZF = 2.6; // 观景窗玻璃所在的平面
const vs = "varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
const SDF = /* glsl */ `uniform vec4 uWin; uniform vec2 uRad;
float sdWin(vec2 p){ p -= uWin.xy; float r = p.y > 0.0 ? uRad.x : uRad.y; vec2 q = abs(p) - uWin.zw + r; return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r; }`;

export class Stage {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.outputColorSpace = THREE.SRGBColorSpace;
    r.debug.checkShaderErrors = false; /* 不回头去问显卡编译得对不对：一问就要停下来等 */ r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 160);
    this.win = { x0: -2, x1: 2, y0: 0, y1: 6, cx: 0, cy: 3, hx: 2, hy: 3 };
    this.view = { az: 0, el: 0, zoom: 1, taz: 0, tel: 0, tzoom: 1, slide: 0, lift: 0, tlift: 0, fx: 0, fy: 0, tfx: 0, tfy: 0 };
    this.inset = { t: 96, b: 104, l: 0, r: 0 };
    this.buildFrame();
    const DPR = devicePixelRatio || 1, apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent), rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, rt);
    this.pass = new RenderPass(new THREE.Scene(), this.camera); this.composer.addPass(this.pass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.45, 0.6, 0.8); this.composer.addPass(this.bloom);
    { const f = this.bloom.setSize.bind(this.bloom); this.bloom.setSize = (w, h) => { const k = Math.min(1, 1.5 / (this.pr || 1)); f(w * k, h * k); }; } /* 光晕本来就是糊的，不用跟着提清晰度 */
    /* 最后一遍：锐化 → 色调 → 颜色 → 颗粒与暗角，一次做完，少占一张大图的显存 */
    this.grain = new ShaderPass(new THREE.RawShaderMaterial({ uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: r.toneMappingExposure }, uT: U.uTime, uDark: { value: 0 }, uPx: { value: new THREE.Vector2(1e-3, 1e-3) }, uSharp: { value: 0.3 }, uGrain: { value: DPR > 1.4 ? 0.35 : 1 }, uVivid: { value: 0.9 }, tOld: { value: null }, uOld: { value: 0 } },
      vertexShader: "precision highp float; uniform mat4 modelViewMatrix, projectionMatrix; attribute vec3 position; attribute vec2 uv; varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `precision highp float; uniform sampler2D tDiffuse;
      #include <tonemapping_pars_fragment>
      #include <colorspace_pars_fragment>
      uniform sampler2D tOld; uniform float uT, uDark, uSharp, uGrain, uVivid, uOld; uniform vec2 uPx; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 K(vec2 o){ vec3 c = max(texture2D(tDiffuse, vUv + o * uPx).rgb, 0.0); return c / (1.0 + max(c.r, max(c.g, c.b))); }
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; if (!(c.r == c.r)) c = vec3(0.0, 0.004, 0.006);
        else { vec3 C = K(vec2(0.0)), N = K(vec2(0.0, 1.0)), S = K(vec2(0.0, -1.0)), E = K(vec2(1.0, 0.0)), W = K(vec2(-1.0, 0.0)), a = min(C, min(min(N, S), min(E, W))), b = max(C, max(max(N, S), max(E, W)));
          vec3 k = -sqrt(clamp(min(a, 1.0 - b) / max(b, 1e-3), 0.0, 1.0)) * mix(0.0, 0.2, uSharp); C = clamp((C + (N + S + E + W) * k) / (1.0 + 4.0 * k), 0.0, 0.995); if (C.r == C.r) c = C / (1.0 - max(C.r, max(C.g, C.b))); }
        c = sRGBTransferOETF(vec4(ACESFilmicToneMapping(c), 1.0)).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, uVivid); c += (h(vUv * 900.0 + fract(uT * 7.3) * 90.0) - 0.5) * (0.030 - 0.016 * l) * uGrain; vec2 d = vUv - 0.5; c *= (1.0 - dot(d, d) * 0.7) * (1.0 - uDark); if (uOld > 0.0) c = mix(c, texture2D(tOld, vUv).rgb, uOld); gl_FragColor = vec4(c, 1.0); }` }));
    this.composer.addPass(this.grain);
    this.q = autoQuality({ id: "aquarium3", crisp: DPR > 2.4 ? 1.7 : DPR > 1.4 ? Math.min(1.5, DPR) : 0, slowMs: DPR > 1.4 ? 20 : 30, /* 每秒不到五十帧就算卡 */ maxPR: DPR < 1.5 ? 1.5 : Math.min(2.5, DPR), cap: 2.5, start: 2.1, setPR: (pr) => { this.pr = pr; const n = DPR > 2.4 || pr > 2.05 || (!apple && pr > 1.55) ? 2 : 4; /* 像素很细的屏幕两倍抗锯齿就够；降清晰度时不能反过来加抗锯齿，那等于没降 */ for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) if (t.samples !== n) { t.samples = n; t.dispose(); } this.grain.uniforms.uSharp.value = clamp(0.2 + (DPR / pr - 1) * 0.35, 0.2, 0.45); r.setPixelRatio(pr); this.composer.setPixelRatio(pr); if (this.ready) this.resize(); }, setBloom: (on) => { this.bloom.enabled = on; } });
    this.ready = true;
    this.ray = new THREE.Raycaster();
  }

  /** 反光环境：真实展厅的全景照片，顶上加一排缸灯 */
  makeEnv() {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { m: { value: tex("room") } }, vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform sampler2D m; varying vec3 p; void main(){ vec3 n = normalize(p); vec3 c = texture2D(m, vec2(atan(n.z, n.x) / 6.28318 + 0.5, acos(-n.y) / 3.14159)).rgb; float l = dot(c, vec3(0.33)); c *= 0.5 + 3.0 * smoothstep(0.35, 0.9, l); c += vec3(2.6, 2.7, 2.8) * smoothstep(0.80, 0.90, n.y) * smoothstep(0.55, 0.35, abs(fract(atan(n.z, n.x) * 1.91) - 0.5)); gl_FragColor = vec4(c, 1.0); }" })));
    const pm = new THREE.PMREMGenerator(this.renderer), t = pm.fromScene(s, 0.02).texture; pm.dispose(); return t;
  }
  /** 等墙面、地面、全景照片载入后再装上 */
  async load() { await pre("room", "wallc", "floorc"); this.env = this.makeEnv(); this.fU.tWall.value = tex("wallc"); this.fU.tFloor.value = tex("floorc"); this.fU.tRoom.value = tex("room"); }

  buildFrame() {
    const g = (this.frame = new THREE.Group());
    this.fU = { uWin: { value: new THREE.Vector4() }, uRad: { value: new THREE.Vector2(1, 0.3) }, uCol: { value: new THREE.Color("#1a5aa0") }, uTop: { value: new THREE.Color("#3a9ad0") }, uTime: U.uTime, uWall: { value: new THREE.Color("#5a636c") }, tWall: { value: null }, tFloor: { value: null }, tRoom: { value: null }, uFloorY: { value: -0.5 }, uK: { value: 1 }, uGlow: { value: 1 } };
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 44), new THREE.ShaderMaterial({ uniforms: this.fU, transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: SDF + /* glsl */ `
      uniform vec3 uCol; uniform vec3 uTop; uniform vec3 uWall; uniform float uTime; uniform float uK, uGlow; varying vec3 vW;
      uniform sampler2D tWall, tRoom;
      void main(){ float d = sdWin(vW.xy); float e = max(fwidth(d), 1e-4);
        float hy = clamp((vW.y - uWin.y + uWin.w) / (2.0 * uWin.w), 0.0, 1.0); vec3 lc = mix(uCol, uTop, hy);
        vec3 v = normalize(vW - cameraPosition);
        if (d < 0.0) { // 亚克力：很淡的室内倒影、擦拭留下的水痕、厚边的折射线
          vec3 r = vec3(v.x, v.y, -v.z); vec3 rm = texture2D(tRoom, vec2(atan(r.z, r.x) / 6.28318 + 0.5, acos(-r.y) / 3.14159)).rgb;
          float sm = texture2D(tWall, vW.xy * vec2(0.09, 0.05) + 0.3).g; sm = smoothstep(0.42, 0.62, sm);
          // 亚克力厚度：贴边一圈是板材侧面，颜色偏青绿，内沿有一道折射亮线，上亮下暗
          vec2 dr = normalize(vW.xy - uWin.xy + 1e-3); float th = 0.085 + 0.03 * dot(dr, normalize(vec2(-v.x, 0.35 - v.y)));
          float bw = smoothstep(-th - 0.012, -th + 0.012, d), li = exp(-pow((d + th) / 0.009, 2.0)), l2 = exp(-pow((d + 0.02) / 0.012, 2.0)); float up = 0.35 + 0.65 * smoothstep(0.1, 1.0, hy);
          vec3 edge = (lc * vec3(0.55, 0.85, 0.8) + vec3(0.004, 0.014, 0.014)) * mix(0.35, 0.9, smoothstep(-th, 0.0, d)) * up;
          // 对面墙上的射灯和走廊，隔着玻璃只剩一点影子
          vec2 q = (vW.xy - uWin.xy) / uWin.w + v.xy * 0.8;
          float band = smoothstep(0.03, 0.0, abs(q.x * 0.94 + q.y * 0.34 - 0.36) - 0.055) * 0.5 + smoothstep(0.05, 0.0, abs(q.x * 0.94 + q.y * 0.34 - 0.57) - 0.012) * 0.35;
          vec3 rf = rm * rm * 0.34 + (vec3(0.55, 0.62, 0.68) + sm * 0.25) * band * 0.55 * smoothstep(-0.9, 0.9, q.y) + vec3(0.6, 0.7, 0.75) * sm * 0.16 * hy; float a = 0.085;
          vec3 c = mix(rf, edge, bw); a = mix(a, 0.62, bw); float ln = clamp(li * 0.85 + l2 * 0.25, 0.0, 1.0) * up; c = mix(c, lc * 1.5 + vec3(0.10, 0.15, 0.15), ln); a = max(a, ln * 0.55);
          gl_FragColor = vec4(c * uK, a); return; }
        // 窗洞：黑色硅胶缝、斜着切进去的窗沿、刷漆的灰泥墙
        float seal = 1.0 - smoothstep(0.022, 0.022 + e, d), rev = 1.0 - smoothstep(0.15, 0.15 + e, d);
        vec4 t = texture2D(tWall, vW.xy * 0.16); float g = dot(t.rgb, vec3(0.333)); float g2 = dot(texture2D(tWall, vW.xy * 0.61 + 0.37).rgb, vec3(0.333));
        float tone = 0.62 + (g - 0.3) * 1.1 + (g2 - 0.3) * 0.5;
        vec2 dir = normalize(vW.xy - uWin.xy + 1e-3); float side = 0.55 - 0.45 * dir.y;
        vec3 paint = uWall * tone * 2.0;
        float down = 0.35 + 0.65 * exp(-pow((fract(vW.x * 0.36 + 0.5) - 0.5) * 2.6, 2.0));
        float am = 0.85 * down * smoothstep(-3.0, 6.0, vW.y) + 0.2;
        float sh = 0.8 + 0.2 * sin(vW.x * 5.0 + sin(vW.y * 3.0 + uTime * 0.5) * 1.6 + uTime * 0.35) * sin(vW.y * 4.0 - uTime * 0.28 + sin(vW.x * 2.6) * 1.3);
        vec3 w = paint * (vec3(1.0, 0.93, 0.84) * am + lc * uGlow * (0.7 * exp(-(d - 0.15) * 1.25) * sh + 0.10)) + lc * uGlow * tone * 0.10 * exp(-(d - 0.15) * 1.1);
        w *= 1.0 - 0.45 * exp(-(d - 0.15) * 16.0);
        vec3 rv = uWall * (0.75 + 0.25 * g2) * (lc * uGlow * mix(2.6, 0.7, d / 0.15) * (0.35 + 0.65 * side) + 0.02);
        vec3 c = mix(w, rv, rev); c = mix(c, vec3(0.006, 0.008, 0.01) + lc * 0.03, seal);
        gl_FragColor = vec4(c * mix(1.0, uK, 0.6), 1.0); }` }));
    wall.position.set(0, 14, ZF); wall.renderOrder = 60; wall.frustumCulled = false; g.add(wall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 30), new THREE.ShaderMaterial({ uniforms: this.fU, vertexShader: vs, fragmentShader: SDF + /* glsl */ `
      uniform vec3 uCol; uniform vec3 uTop; uniform vec3 uWall; uniform float uTime; uniform float uK, uGlow; varying vec3 vW;
      uniform sampler2D tFloor;
      void main(){ vec3 v = normalize(vW - cameraPosition); vec3 r = vec3(v.x, -v.y, v.z);
        vec3 tx = texture2D(tFloor, vW.xz * 0.55).rgb; float g = dot(tx, vec3(0.333)), big = dot(texture2D(tFloor, vW.xz * 0.043).rgb, vec3(0.333));
        float t = (${ZF.toFixed(2)} - vW.z) / min(r.z, -1e-3); vec2 h = vW.xy + r.xy * t;
        float bl = 0.10 + t * 0.20; h.x += (g - 0.2) * 0.16 * bl; h.y += (big - 0.2) * 0.3 * bl; float d = sdWin(h); float ins = 1.0 - smoothstep(-bl, bl, d);
        float hy = clamp((h.y - uWin.y + uWin.w) / (2.0 * uWin.w), 0.0, 1.0); vec3 lc = mix(uCol, uTop, hy);
        float fr = 0.05 + 0.95 * pow(1.0 - abs(v.y), 5.0);
        float spill = exp(-t * 0.42) * exp(-max(abs(vW.x - uWin.x) - uWin.z, 0.0) * 0.8) * smoothstep(0.0, 0.35, t);
        float ca = 0.75 + 0.5 * pow(0.5 + 0.5 * sin(vW.x * 4.6 + sin(vW.z * 3.4 + uTime * 0.5) * 1.8 + uTime * 0.3), 3.0) * (0.5 + 0.5 * sin(vW.z * 5.2 - uTime * 0.36 + sin(vW.x * 2.1) * 1.4));
        vec3 al = tx * 0.75 + 0.02; vec3 c = al * (vec3(1.0, 0.93, 0.84) * 0.2 + lc * spill * 3.4 * uGlow * ca * uK) + lc * ins * (0.05 + fr) * (0.55 + big) * uK * (0.8 + 0.6 * uGlow);
        c *= 1.0 - 0.75 * exp(-t * 7.0);
        gl_FragColor = vec4(c, 1.0); }` }));
    floor.rotation.x = -Math.PI / 2; floor.renderOrder = 59; floor.frustumCulled = false; g.add(floor); this.floor = floor;
  }

  /* ---------------- 版面与镜头 ---------------- */
  setHall(h) {
    if (this.hall === h) return; this.hall = h; this.shNew = true; h.scene.add(this.frame); this.pass.scene = h.scene; h.scene.environment = this.env;
    [this.bloom.strength, this.bloom.threshold] = h.bloom || [0.45, 0.8]; this.grain.uniforms.uVivid.value = h.vivid || 0.95; this.layout();
  }
  /** 一个厅用到的全部贴图 */
  texs(h, deep) { const T = new Set(), P = this.renderer.properties; h.scene.traverse((o) => { for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k] && m[k].isTexture) T.add(m[k]); for (const us of [m.uniforms, deep && P.get(m).uniforms]) for (const k in us || {}) { const v = us[k] && us[k].value; if (v && v.isTexture) T.add(v); } } }); for (const x of (h.texMore && h.texMore()) || []) if (x) T.add(x); return T; }
  /** 走远了的厅先把显存还回来；再去时照 warm() 重新传一遍，几个厅共用的沙石贴图留着 */
  chill(h, keep) { const K = new Set([this.env]); for (const k of keep) for (const x of this.texs(k)) K.add(x); for (const x of this.texs(h)) if (!K.has(x) && !x.isRenderTargetTexture && x.image && !/^(sand|reef|rk)/.test(x.name)) x.dispose(); h.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); h.cold = true; }
  /** 换厅前先把新厅的着色程序编译好、贴图传上显卡，旧厅照常亮着 */
  async warm(h) {
    const r = this.renderer, old = [this.hall, h.scene.environment], tg = r.getRenderTarget(); h.scene.environment = this.env; h.scene.add(this.frame); r.setRenderTarget(this.composer.renderTarget2);
    try { const p = r.getContext().getExtension("KHR_parallel_shader_compile") ? r.compileAsync(h.scene, this.camera) : r.compile(h.scene, this.camera); r.setRenderTarget(tg); if (old[0]) old[0].scene.add(this.frame); await Promise.race([p, new Promise((f) => setTimeout(f, 5000))]); } catch (e) { console.warn(e); r.setRenderTarget(tg); if (old[0]) old[0].scene.add(this.frame); }
    const T = this.texs(h, true); /* 连写在着色器里的沙石贴图也算上 */
    let t0 = performance.now(), mb = 0; const calm = () => !this.rush; for (const x of T) { if (x.isRenderTargetTexture || !x.image || x.image.data === null) continue; if (x.image.decode) await x.image.decode().catch(() => {}); /* 先在后台解码，再上传 */ try { r.initTexture(x); } catch (e) { /* 还没载完的，等用到再传 */ } mb += ((x.image.width || 0) * (x.image.height || 0)) / 262144; /* 按传了多少兆来歇：手机上传图是排队的，光看用时看不出来 */ if (mb >= 8 || performance.now() - t0 > 6) { await rest(); if (calm()) { await rest(); await rest(); } t0 = performance.now(); mb = 0; } }
    await this.soak(h); h.hot = 1;
  }
  /** 新厅先在后台一件一件地画过（连影子）：显卡第一次画一种材质要现做一遍准备，全挤在一帧里会顿住。每帧只占几毫秒，旧厅照常动着 */
  async soak(h) {
    const r = this.renderer, L = [], seen = new Set(), geo = new Set(), lights = [], LY = 30, S = r.shadowMap; h.scene.traverse((o) => { if (o.isLight) { lights.push(o); return; } if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine) || !o.material) return; const k = [].concat(o.material).map((m) => m.uuid).join() + (o.isInstancedMesh ? "i" : "") + (o.isSkinnedMesh ? "s" : "") + (o.castShadow ? "c" : "") + (o.receiveShadow ? "r" : ""); const g = o.geometry && o.geometry.uuid; if (!seen.has(k)) { seen.add(k); geo.add(g); L.push([o, 1]); } else if (g && !geo.has(g)) { geo.add(g); L.push([o, 0]); } /* 材质一样、模型不一样的，也得把模型先传上去 */ });
    const cam = this.camera.clone(); cam.layers.set(LY); for (const l of lights) l.layers.enable(LY);
        for (const [o, first] of L) {
      const cull = o.frustumCulled, hid = [], au = S.autoUpdate, nu = S.needsUpdate, tg = r.getRenderTarget(), env = h.scene.environment;
      o.layers.enable(LY); o.frustumCulled = false; for (let q = o; q; q = q.parent) if (!q.visible) { hid.push(q); q.visible = true; }
      h.scene.environment = this.env; S.autoUpdate = !!first && o.castShadow; S.needsUpdate = false; r.setRenderTarget(this.composer.renderTarget2); try { r.render(h.scene, cam); } catch (e) { console.warn(e); }
      r.setRenderTarget(tg); S.autoUpdate = au; S.needsUpdate = nu; h.scene.environment = env; o.layers.disable(LY); o.frustumCulled = cull; for (const q of hid) q.visible = false;
      const w = due(); if (w) await w;
    }
    for (const l of lights) l.layers.disable(LY); await rest();
  }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); this.composer.setSize(w, h); this.grain.uniforms.uPx.value.set(1 / (w * this.pr), 1 / (h * this.pr)); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.hall) this.layout(); }
  layout() {
    this.fU.uGlow.value = (this.hall && this.hall.glowK) || 1; const w = innerWidth, h = innerHeight, asp = w / h, port = asp < 0.9, I = this.inset, hh = this.hall, W = this.win; let { t: It, b: Ib } = I;
    const tan = Math.tan((this.camera.fov * Math.PI) / 360);
    let Hv; // 玻璃平面上可见的高度
    if (port) { const winW = hh.winW || 3.9; Hv = (winW * (1.075 + 0.15 * (this.home || 0))) / asp; W.x1 = winW / 2; W.x0 = -W.x1; if (hh.tall) { const ex = Math.max(0, h - It - Ib - (winW * hh.tall * h) / Hv); It += ex * 0.45; Ib += ex * 0.55; } }
    else { Hv = hh.landH || 6.1; const mx = Hv * asp / w; W.x1 = Math.min(Hv * asp * 0.5 - mx * (I.r + 14), 7.6); W.x0 = -Math.min(Hv * asp * 0.5 - mx * (I.l + 14), 7.6); }
    const u = Hv / h; W.y0 = 0; W.y1 = Hv - (It + Ib) * u;
    this.port = port; this.Hv = Hv; W.cx = (W.x0 + W.x1) / 2; W.cy = (W.y0 + W.y1) / 2; W.hx = (W.x1 - W.x0) / 2; W.hy = (W.y1 - W.y0) / 2;
    this.dist = Hv / 2 / tan; this.camY = W.y0 + Hv / 2 - Ib * u;
    const rt = hh.arch ? (port ? W.hx : W.hy * 0.42) : port ? 0.42 : 0.4, rb = port ? 0.3 : 0.28;
    this.fU.uWin.value.set(W.cx, W.cy, W.hx, W.hy); this.fU.uRad.value.set(rt, rb);
    this.floorY = W.y0 - (port ? 0.34 : 0.3); this.floor.position.set(0, this.floorY, ZF + 15);
    hh.layout && hh.layout(W, port);
  }
  px(y = 0) { return innerHeight / this.Hv; }
  look(dx, dy) { const v = this.view; v.taz = clamp(v.taz - dx * 0.0022, -0.3, 0.3); v.tel = clamp(v.tel + dy * 0.0016, -0.06, 0.2); }
  zoom(k) { const v = this.view; v.tzoom = clamp(v.tzoom * k, 1, 2.4); if (v.tzoom < 1.02) { v.tfx = v.tfy = 0; } }
  focus(p, z) { const v = this.view; v.tfx = p ? p.x - this.win.cx : 0; v.tfy = p ? p.y - this.camY : 0; v.tzoom = p ? z || 1.7 : 1; }
  resetView() { Object.assign(this.view, { taz: 0, tel: 0, tzoom: 1, tfx: 0, tfy: 0 }); }

  update(dt, t) {
    const v = this.view, k = 1 - Math.exp(-dt * 6), c = this.camera, W = this.win;
    v.az = lerp(v.az, v.taz, k); v.el = lerp(v.el, v.tel, k); v.zoom = lerp(v.zoom, v.tzoom, k); v.fx = lerp(v.fx, v.tfx, k); v.fy = lerp(v.fy, v.tfy, k); v.lift = lerp(v.lift, v.tlift, k);
    const z0 = v.zoom - 1, pz = clamp(z0 / 0.7, 0, 1), d = this.dist / v.zoom, tx = v.fx * pz, ty = this.camY + v.fy * pz - v.lift / v.zoom;
    const az = v.az + Math.sin(t * 0.13) * 0.008, el = v.el + Math.sin(t * 0.17 + 1) * 0.004;
    c.position.set(tx + Math.sin(az) * d + v.slide, ty + Math.sin(el) * d, ZF + Math.cos(az) * Math.cos(el) * d);
    c.lookAt(tx + v.slide, ty, ZF); c.updateMatrixWorld();
  }
  /** 影子隔一帧重画一次：动物游得慢，看不出差别，却省掉一整遍几何 */
  render() { const S = this.renderer.shadowMap; S.autoUpdate = false; S.needsUpdate = !((this.shN = (this.shN || 0) + 1) & 1) || !!this.shNew; this.shNew = false; this.composer.render(); S.autoUpdate = true; }
  /** 把眼前这一帧存在显卡里，等下叠着淡掉 */
  keep() { this.melt(0); this.render(); const r = this.renderer, s = r.getDrawingBufferSize(new THREE.Vector2()), t = new THREE.FramebufferTexture(s.x, s.y); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; r.copyFramebufferToTexture(new THREE.Vector2(), t); this.old = t; this.melt(1); }
  /** 旧画面还剩几成；到 0 就扔掉 */
  melt(k) { const u = this.grain.uniforms; if (!this.old) { u.uOld.value = 0; return; } u.tOld.value = this.old; u.uOld.value = k * k * (3 - 2 * k); if (k <= 0) { u.tOld.value = null; u.uOld.value = 0; this.old.dispose(); this.old = null; } }
  /** 显卡画面被系统收走又还回来：图和模型会自己重新上传，只有当场拍的反光图要重拍 */
  reborn() { if (this.old) { this.old = null; this.grain.uniforms.tOld.value = null; this.grain.uniforms.uOld.value = 0; } this.env = this.makeEnv(); if (this.hall) this.hall.scene.environment = this.env; for (const f of this.born || []) f(this.renderer); this.shNew = true; this.q.reset(); this.q.pause(4); }
  /** 去水草厅时，把大厅的画布内存先还回去，回来会自动再建 */
  free() { this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose(); }
  /** 在后台画一遍，不上屏 */
  prime() { const r = this.renderer; r.setRenderTarget(this.composer.renderTarget2); r.clear(); r.render(this.hall.scene, this.camera); r.setRenderTarget(null); }

  setRay(x, y) { this.ray.setFromCamera(_n.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), this.camera); return this.ray; }
  /** 屏幕坐标 → 深度为 z 的平面上的点 */
  at(x, y, z = 0, out = new THREE.Vector3()) { this.setRay(x, y); _p.set(_nz, -z); return this.ray.ray.intersectPlane(_p, out) || out.set(0, 3, z); }
  screen(p) { _v.copy(p).project(this.camera); return { x: (_v.x * 0.5 + 0.5) * innerWidth, y: (-_v.y * 0.5 + 0.5) * innerHeight, ok: _v.z < 1 }; }
}
const _n = new THREE.Vector2(), _nz = new THREE.Vector3(0, 0, 1), _p = new THREE.Plane(), _v = new THREE.Vector3();

/* ---------------- 各展厅共用的水体 ---------------- */
/** 背景幕：上下渐变、中央柔光、缓缓摇动的光束 */
export function makeBackdrop(scene, { z = -3.2, top, bot, mid = null, rays = 0.5, glow = 0.4, w = 60, h = 26, s = 1 }) {
  const u = { uTop: { value: new THREE.Color(top) }, uBot: { value: new THREE.Color(bot) }, uMid: { value: new THREE.Color(mid || bot) }, uRays: { value: rays }, uGlow: { value: glow }, uTime: U.uTime, uY: { value: new THREE.Vector2(0, 6.5) }, uS: { value: s } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: u, depthWrite: false, vertexShader: vs, fragmentShader: /* glsl */ `
    uniform vec3 uTop, uBot, uMid; uniform float uRays, uGlow, uTime, uS; uniform vec2 uY; varying vec3 vW;
    float n1(float x){ return 0.5 + 0.5 * sin(x + sin(x * 1.7 + 1.3) * 1.2); }
    void main(){ float y = clamp((vW.y - uY.x) / (uY.y - uY.x), -0.2, 1.3);
      vec3 c = mix(uBot, uMid, smoothstep(-0.1, 0.5, y)); c = mix(c, uTop, smoothstep(0.4, 1.1, y));
      c += uMid * uGlow * exp(-pow(vW.x * uS * 0.34, 2.0) - pow((y - 0.55) * 1.9, 2.0));
      float a = vW.x * uS + (1.2 - y) * vW.x * uS * 0.14 + (1.0 - y) * 0.9; float r = pow(n1(a * 1.1 + uTime * 0.09), 3.0) * 0.6 + pow(n1(a * 2.9 - uTime * 0.13 + 2.0), 4.0) * 0.45 + pow(n1(a * 6.1 + uTime * 0.17), 6.0) * 0.25;
      r *= 0.35 + 0.65 * n1(vW.x * 0.31 + uTime * 0.02); c += uTop * r * uRays * smoothstep(0.1, 1.15, y) * 0.22;
      gl_FragColor = vec4(max(c, 0.0), 1.0); }` }));
  m.position.set(0, h / 2 - 8, z); m.renderOrder = -10; m.frustumCulled = false; scene.add(m); return { mesh: m, u };
}
/** 近处的光束：叠加在动物身上，让水有厚度 */
export function makeShafts(scene, { z = 0.4, col = "#bfe8ff", k = 0.12 }) {
  const u = { uCol: { value: new THREE.Color(col) }, uK: { value: k }, uTime: U.uTime };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vs, fragmentShader: /* glsl */ `
    uniform vec3 uCol; uniform float uK, uTime; varying vec3 vW; float n1(float x){ return 0.5 + 0.5 * sin(x + sin(x * 1.7 + 1.3) * 1.2); }
    void main(){ float y = vW.y / 6.5; float a = vW.x * (1.0 + (1.0 - y) * 0.1) + (1.0 - y) * 1.3; float r = pow(n1(a * 1.7 + uTime * 0.11), 4.0) + 0.6 * pow(n1(a * 4.3 - uTime * 0.17), 5.0); r *= 0.45 + 0.55 * n1(a * 0.8 - uTime * 0.05 + 3.0);
      gl_FragColor = vec4(uCol * r * uK * pow(smoothstep(-0.15, 1.15, y), 1.6), 1.0); }` }));
  m.position.set(0, 4, z); m.renderOrder = 20; m.frustumCulled = false; scene.add(m); return { mesh: m, u };
}
/** 漂浮微粒（海雪） */
export function makeSnow(scene, n = 150, { col = "#cfeaff", size = 0.03, box = [16, 7.5, 5], a = 0.5 } = {}) {
  const P = new Float32Array(n * 3), S = new Float32Array(n); for (let i = 0; i < n; i++) { P[i * 3] = (Math.random() - 0.5) * box[0]; P[i * 3 + 1] = Math.random() * box[1]; P[i * 3 + 2] = (Math.random() - 0.5) * box[2]; S[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aS", new THREE.BufferAttribute(S, 1));
  const u = { uTime: U.uTime, uCol: { value: new THREE.Color(col) }, uSize: { value: size }, uH: { value: 800 }, uA: { value: a }, uV: { value: new THREE.Vector2(0.05, -0.02) } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aS; uniform float uTime, uSize, uH; uniform vec2 uV; varying float vA; void main(){ vec3 p = position; p.x = mod(p.x + uTime * uV.x * (0.5 + aS) + sin(uTime * 0.3 + aS * 40.0) * 0.2 + ${(box[0] / 2).toFixed(1)}, ${box[0].toFixed(1)}) - ${(box[0] / 2).toFixed(1)}; p.y = mod(p.y + uTime * uV.y * (0.5 + aS) + sin(uTime * 0.23 + aS * 70.0) * 0.12, ${box[1].toFixed(1)}); vec4 mv = modelViewMatrix * vec4(p, 1.0); vA = 0.35 + 0.65 * fract(aS * 7.3); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.5, uSize * (0.4 + aS) * uH / -mv.z); }`,
    fragmentShader: "uniform vec3 uCol; uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uCol * smoothstep(1.0, 0.1, d) * vA * uA, 1.0); }" }));
  m.frustumCulled = false; m.renderOrder = 18; scene.add(m); return { mesh: m, u };
}
export { clamp, lerp };
