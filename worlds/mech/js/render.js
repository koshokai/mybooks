/*
 * 画面管线：HDR 场景（MSAA）→ 去坏点 + 逐级降采样泛光 → 太阳光束 → 最终合成
 * 最终合成里做：电影曲线、分离色调、暗角、速度线、径向模糊、动画「冲击帧」、色散、上下黑边。
 */
import * as THREE from "three";
import { guessTier, gpuInfo, getChoice } from "../../../park/js/quality.js";

export const MOBILE = matchMedia("(pointer:coarse)").matches || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
const TIERS = {
  high: { msaa: 4, pr: MOBILE ? 1.6 : 1.75, shadow: 2048, mirror: 0.5, physical: true, lm: "", particles: 1, rays: true, aniso: 8 },
  medium: { msaa: 2, pr: 1.4, shadow: 1536, mirror: 0.38, physical: false, lm: "", particles: 0.75, rays: true, aniso: 4 },
  low: { msaa: 0, pr: 1, shadow: 1024, mirror: 0.28, physical: false, lm: "_s", particles: 0.5, rays: false, aniso: 2 },
};

const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

/* 认无效值用位运算：手机显卡的编译器会把“小于某个数”这类判断当成多余的删掉，位运算删不掉。（每个着色器出口的总防护在 shared/gl-safe.js） */
const OK = "bool bad(vec3 c){ uvec3 b = floatBitsToUint(c) & 0x7f800000u; return any(equal(b, uvec3(0x7f800000u))); }\n";
/** 顶点颜色只在三角形内部取样：不然开了抗锯齿，远处细小零件的边缘会外推出上万的负数，变成黑点 */
function inside(gl) {
  if (gl.wxIn || typeof WebGL2RenderingContext === "undefined" || !(gl instanceof WebGL2RenderingContext)) return; gl.wxIn = true; const put = gl.shaderSource;
  gl.shaderSource = function (sh, src) { return put.call(gl, sh, src.startsWith("#version 300 es") ? src.replace(/^([ \t]*)varying (vec[34]) vColor;/gm, "$1centroid varying $2 vColor;") : src); };
}

export function createPipeline(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
  const gpu = gpuInfo(renderer), choice = getChoice();
  const tierName = choice === "auto" ? guessTier(MOBILE, gpu) : choice, tier = { ...TIERS[tierName], name: tierName };
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = tierName === "high" ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false; renderer.info.autoReset = false; renderer.debug.checkShaderErrors = false; /* 每编一个着色器就停下来问一次对错，手机上会卡 */

  inside(renderer.getContext());
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const main = rt({ depthBuffer: true, samples: tier.msaa });
  const N = 5, down = [], up = []; for (let i = 0; i < N; i++) { down.push(rt()); if (i < N - 1) up.push(rt()); }
  const rays = rt();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
  const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });

  const mDown = mat(OK + `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
    vec3 s(vec2 o){ vec3 c = texture2D(t, vUv + o * px).rgb; if (first > 0.5) { if (bad(c)) c = vec3(0.0); c = clamp(c, 0.0, 24.0); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.75, 1.9, l); c /= 1.0 + 0.10 * l; } return c; }
    void main(){ vec3 a = s(vec2(0.0)) * 4.0; a += s(vec2(-1.0,-1.0)) + s(vec2(1.0,-1.0)) + s(vec2(-1.0,1.0)) + s(vec2(1.0,1.0)); gl_FragColor = vec4(a / 8.0, 1.0); }`,
    { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const mUp = mat(`varying vec2 vUv; uniform sampler2D t, b; uniform vec2 px; uniform float k;
    void main(){ vec3 a = vec3(0.0); a += texture2D(t, vUv + vec2(-2.0,0.0)*px).rgb + texture2D(t, vUv + vec2(2.0,0.0)*px).rgb + texture2D(t, vUv + vec2(0.0,2.0)*px).rgb + texture2D(t, vUv + vec2(0.0,-2.0)*px).rgb;
      a += 2.0 * (texture2D(t, vUv + vec2(-1.0,1.0)*px).rgb + texture2D(t, vUv + vec2(1.0,1.0)*px).rgb + texture2D(t, vUv + vec2(1.0,-1.0)*px).rgb + texture2D(t, vUv + vec2(-1.0,-1.0)*px).rgb);
      gl_FragColor = vec4(texture2D(b, vUv).rgb + a / 12.0 * k, 1.0); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.9 } });
  const mRays = mat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 sun; uniform float k;
    void main(){ vec2 d = (sun - vUv) / 18.0; vec2 p = vUv; float w = 1.0; vec3 a = vec3(0.0); for (int i = 0; i < 18; i++) { a += texture2D(t, p).rgb * w; p += d; w *= 0.93; } gl_FragColor = vec4(a / 10.0 * k, 1.0); }`,
    { t: { value: null }, sun: { value: new THREE.Vector2(0.5, 0.5) }, k: { value: 0 } });
  const fin = {
    t: { value: null }, tB: { value: null }, tR: { value: null }, uBloom: { value: 0.55 }, uExp: { value: 1 }, uTime: { value: 0 }, uAsp: { value: 1 },
    uSpeed: { value: 0 }, uRadial: { value: 0 }, uC: { value: new THREE.Vector2(0.5, 0.5) }, uImpact: { value: 0 }, uImpCol: { value: new THREE.Color(0.02, 0.05, 0.10) }, uImpHi: { value: new THREE.Color(1, 0.98, 0.92) },
    uCA: { value: 0 }, uBars: { value: 0 }, uFade: { value: 1 }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uHurt: { value: 0 }, uSat: { value: 1.08 }, uCool: { value: 1 },
    uDim: { value: 0 }, uMono: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uDuo: { value: 0 }, uGrain: { value: 0.009 }, uDith: { value: 0 }, uSharp: { value: 0 }, uPx: { value: new THREE.Vector2(1e-3, 1e-3) }, tOld: { value: null }, uOld: { value: 0 },
  };
  const mFin = mat(OK + `varying vec2 vUv; uniform sampler2D t, tB, tR, tOld; uniform float uOld, uBloom, uExp, uTime, uAsp, uSpeed, uRadial, uImpact, uCA, uBars, uFade, uHurt, uSat, uCool, uMono, uDuo, uGrain, uDith, uDim, uSharp; uniform vec3 uTint; uniform vec2 uC, uPx; uniform vec3 uImpCol, uImpHi; uniform vec4 uFlash;
    float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
    vec3 g(vec2 p){ vec3 c = texture2D(t, p).rgb; if (bad(c)) c = texture2D(t, p + uPx * 2.0).rgb; if (bad(c)) c = vec3(0.0); return clamp(c, 0.0, 40.0); }
    vec3 K(vec2 o){ vec3 c = g(vUv + o * uPx); return c / (1.0 + max(c.r, max(c.g, c.b))); }
    vec3 aces(vec3 v){ v = mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777) * v; vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return clamp(mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602) * (a / b), 0.0, 1.0); }
    void main(){
      vec2 d = vUv - uC; vec3 c;
      if (uRadial > 0.001 || uCA > 0.001) {
        c = vec3(0.0); float r = uRadial * smoothstep(0.05, 0.6, length(d * vec2(uAsp, 1.0)));
        for (int i = 0; i < 7; i++) { float k = float(i) / 7.0; vec2 q = uC + d * (1.0 - r * 0.16 * k); c.r += g(q + d * uCA * 0.02).r; c.g += g(q).g; c.b += g(q - d * uCA * 0.02).b; }
        c /= 7.0;
      } else if (uSharp > 0.001) { /* 手机：按周围反差锐化，边缘不出白边 */
        vec3 C = K(vec2(0.0)), N = K(vec2(0.0, 1.0)), S = K(vec2(0.0, -1.0)), E = K(vec2(1.0, 0.0)), W = K(vec2(-1.0, 0.0)), a = min(C, min(min(N, S), min(E, W))), b = max(C, max(max(N, S), max(E, W)));
        vec3 k = -sqrt(clamp(min(a, 1.0 - b) / max(b, 1e-3), 0.0, 1.0)) * 0.2 * uSharp; C = clamp((C + (N + S + E + W) * k) / (1.0 + 4.0 * k), 0.0, 0.975); c = C / (1.0 - max(C.r, max(C.g, C.b)));
      } else c = g(vUv);
      vec3 bl = texture2D(tB, vUv).rgb; float ry = 1.0;
      if (uDim > 0.001) { /* 大招：画面本身一点都不压暗（手机上看着像黑了一块），只把泛光收一收，免得一片白 */ bl *= 1.0 - 0.38 * uDim; ry = 1.0 - 0.75 * uDim; }
      vec3 ad = bl * uBloom + texture2D(tR, vUv).rgb * ry; float am = max(ad.r, max(ad.g, ad.b)); ad *= 1.0 / (1.0 + am * 0.55); /* 泛光叠得再多也有上限，不把机体和敌人盖掉 */
      float cm = max(c.r, max(c.g, c.b)); c *= 1.0 - 0.45 * smoothstep(0.35, 1.5, am) * smoothstep(0.5, 2.0, cm); c += ad; cm = max(c.r, max(c.g, c.b)); if (cm > 1.5) c *= (1.5 + 1.5 * (1.0 - exp(-(cm - 1.5) * 0.35))) / cm; /* 强光按原来的颜色收，不冲成一片白 */
      c *= uExp;
      float l0 = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(c, c * mix(vec3(0.84, 0.98, 1.20), vec3(1.06, 1.0, 0.93), smoothstep(0.0, 0.55, l0)), uCool);
      float hot = smoothstep(1.1, 3.2, max(c.r, max(c.g, c.b))); // 发光体不参与换色，刀光和眼睛在夜里才够亮
      c = aces(c * 1.55);
      c = mix(c, dot(c, vec3(0.3, 0.6, 0.1)) * uTint, uDuo * (1.0 - hot));
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, uSat); c = clamp(c, 0.0, 1.0);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);
      vec2 e = (vUv - 0.5) * vec2(mix(1.0, uAsp, 0.35), 1.0);
      c *= 1.0 - 0.42 * smoothstep(0.32, 0.95, length(e));
      if (uSpeed > 0.01) { // 漫画速度线
        float a = atan(d.y, d.x * uAsp), s = floor(a * 46.0), f = fract(a * 46.0), tt = floor(uTime * 22.0);
        float n = h1(s + tt * 17.0), ln = smoothstep(0.62, 1.0, n), len = 0.42 + 0.35 * h1(s * 3.1 + tt);
        float w = smoothstep(0.5, 0.1, abs(f - 0.5) / max(0.12, n * 0.9)) * smoothstep(len, len + 0.30, length(d * vec2(uAsp * 0.62, 1.0)));
        c += vec3(0.80, 0.92, 1.0) * w * ln * uSpeed * 0.42;
      }
      if (uImpact > 0.001) { // 冲击帧：两三帧的高反差
        float q = smoothstep(0.30, 0.36, dot(c, vec3(0.3, 0.6, 0.1)) + (h1(floor(atan(d.y, d.x) * 30.0)) - 0.5) * 0.18 * smoothstep(0.1, 0.5, length(d)));
        c = mix(c, mix(uImpCol, uImpHi, q), clamp(uImpact, 0.0, 1.0));
      }
      if (uMono > 0.001) { float m = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(c, vec3(m * 0.85, m, m * 1.08), uMono); }
      c = mix(c, vec3(0.75, 0.06, 0.02), uHurt * smoothstep(0.52, 1.0, length(e)) * 0.6);
      c = mix(c, uFlash.rgb, uFlash.a);
      float gr = h1(dot(gl_FragCoord.xy, vec2(0.0671, 0.0583)) + fract(uTime) * 3.7) - 0.5;
      if (uBars > 0.001) c *= step(uBars * 0.105, vUv.y) * step(vUv.y, 1.0 - uBars * 0.105);
      c *= uFade;
      c = pow(max(c, 0.0), vec3(1.0 / 2.2)) + gr * (uDith + uGrain); /* 颗粒放在伽马之后：之前加会把暗处放大成一片麻点 */ if (uOld > 0.0) c = mix(c, texture2D(tOld, vUv).rgb, uOld); /* 换场：旧画面化进新画面，不经过黑 */
      gl_FragColor = vec4(c, 1.0);
    }`, fin);

  const P = {
    renderer, tier, tierName, fin, mRays, gpu, w: 1, h: 1, sunVis: 0, bloomOn: true, raysK: 1, stats: { calls: 0, tris: 0 }, overlay: null,
    setSize(w, h, pr) {
      renderer.setPixelRatio(pr); renderer.setSize(w, h, false); const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)); P.w = W; P.h = H; fin.uAsp.value = w / h;
      main.setSize(W, H); fin.uPx.value.set(1 / W, 1 / H); fin.uSharp.value = MOBILE ? Math.min(0.5, 0.25 + Math.max(0, (devicePixelRatio || 1) / pr - 1) * 0.35) : 0; const bk = MOBILE ? Math.min(1, 1.4 / pr) : 1; let a = Math.round(W * bk), b = Math.round(H * bk); /* 光晕本来就是糊的，不跟着提清晰度：省时间，光的大小也不变 */ for (let i = 0; i < N; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); down[i].setSize(a, b); if (i < N - 1) up[i].setSize(a, b); if (i === 1) rays.setSize(a, b); }
    },
    /** 换场前把眼前这一帧留住，换好之后在 sec 秒里化开。做法是把上一帧的成品重画一遍再存进显卡，不读回内存 */
    keep(sec = 0.5) {
      if (!fin.t.value) return; P.pass(mFin, null); const t = new THREE.FramebufferTexture(P.w, P.h); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
      renderer.copyFramebufferToTexture(zero, t); if (old) old.dispose(); old = t; oldT = -1; oldD = sec * 1000; fin.tOld.value = t; fin.uOld.value = 1;
    },
    /** 画布被清空了（转屏）又还没到画新一帧的时候：把留着的那一帧补上 */
    hold() { if (fin.t.value) P.pass(mFin, null); },
    /** 按真实时间化开；从换好之后画出的第一帧算起，所以中间备东西花多久都不会露出半成品 */
    melt() { if (!old) return; const n = performance.now(); if (oldT < 0) oldT = n; const k = 1 - Math.min(1, (n - oldT) / oldD); if (k <= 0) { fin.uOld.value = 0; fin.tOld.value = null; old.dispose(); old = null; } else fin.uOld.value = k * k * (3 - 2 * k); },
    pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, qc); },
    render(scene, camera, sunPos) {
      P.melt();
      renderer.info.reset();
      renderer.setRenderTarget(main); renderer.setClearColor(0x05070a, 1); renderer.clear(true, true, false); renderer.render(scene, camera);
      if (P.overlay) { renderer.clearDepth(); renderer.render(P.overlay.scene, P.overlay.camera); }
      P.stats.calls = renderer.info.render.calls; P.stats.tris = renderer.info.render.triangles;
      let src = main;
      for (let i = 0; i < N; i++) { mDown.uniforms.t.value = src.texture; mDown.uniforms.px.value.set(i ? 1 / src.width : 0.5 / down[0].width, i ? 1 / src.height : 0.5 / down[0].height); mDown.uniforms.first.value = i ? 0 : 1; P.pass(mDown, down[i]); src = down[i]; }
      let cur = down[N - 1];
      for (let i = N - 2; i >= 0; i--) { mUp.uniforms.t.value = cur.texture; mUp.uniforms.b.value = down[i].texture; mUp.uniforms.px.value.set(1 / cur.width, 1 / cur.height); P.pass(mUp, up[i]); cur = up[i]; }
      let rk = 0;
      if (tier.rays && sunPos) {
        const v = tmp.copy(sunPos).project(camera), f = tmp2.setFromMatrixColumn(camera.matrixWorld, 2).negate(); const facing = f.dot(tmp3.copy(sunPos).sub(camera.position).normalize());
        rk = Math.max(0, Math.min(1, (facing - 0.45) * 3)) * P.raysK; mRays.uniforms.sun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
      }
      mRays.uniforms.t.value = down[1].texture; mRays.uniforms.k.value = rk; if (rk > 0.001) P.pass(mRays, rays); else { renderer.setRenderTarget(rays); renderer.setClearColor(0, 1); renderer.clear(true, false, false); }
      fin.t.value = main.texture; fin.tB.value = cur.texture; fin.tR.value = rays.texture; P.pass(mFin, null);
    },
  };
  let old = null, oldT = -1, oldD = 500; const zero = new THREE.Vector2(); const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();
  return P;
}
/** 手机的清晰度：最高几倍、“还算清楚”的底线、实在卡才用的最低档 */
export const phonePR = (tier) => { const d = devicePixelRatio || 1, lo = tier.name === "low"; return { top: Math.min(d, lo ? 1.6 : 2.25), soft: Math.min(d, lo ? 1.2 : 1.6), floor: lo ? 0.8 : 1 }; };
