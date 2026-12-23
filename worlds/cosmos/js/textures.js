// 贴图：真实影像的加载，以及用显卡一次性画出来的世界（矮行星、卫星、星系、尘埃）
import * as THREE from 'three';
import { SNOISE } from './shaders.js';

export function loadImage(name, small) {
  return new Promise((res) => {
    const im = new Image(); im.decoding = 'async'; const to = setTimeout(() => res(null), 20000);
    im.onload = () => { clearTimeout(to); res(im); }; im.onerror = () => { clearTimeout(to); res(null); };
    im.src = new URL(`../assets/${name}${small ? '_s' : ''}.webp`, import.meta.url).href;
  });
}
export function imageTexture(im, srgb = true) {
  const t = new THREE.Texture(im); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
/** 灰度图 → 白色 + 透明度（云层） */
export function alphaFromGray(im) {
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const v = a[i]; a[i] = a[i + 1] = a[i + 2] = 255; a[i + 3] = Math.min(255, Math.max(0, v - 8) * 1.12); }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

/** 可平铺的噪声：RG = 坡度，B = 高度 */
export function noiseTexture(n = 256) {
  let s = 1234567; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), h = new Float32Array(n * n);
  let amp = 1, tot = 0;
  for (let f = 4; f <= 64; f *= 2) {
    const g = new Float32Array(f * f).map(rnd); tot += amp;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n * f, v = y / n * f, i = u | 0, j = v | 0, a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), I = (i + 1) % f, J = (j + 1) % f;
      h[y * n + x] += amp * ((g[j * f + i] * (1 - p) + g[j * f + I] * p) * (1 - q) + (g[J * f + i] * (1 - p) + g[J * f + I] * p) * q);
    }
    amp *= 0.55;
  }
  let lo = 9, hi = -9; for (let i = 0; i < h.length; i++) { h[i] /= tot; lo = Math.min(lo, h[i]); hi = Math.max(hi, h[i]); }
  const d = new Uint8Array(n * n * 4), at = (x, y) => (h[((y + n) % n) * n + ((x + n) % n)] - lo) / (hi - lo);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = 128 + (at(x + 1, y) - at(x - 1, y)) * 520; d[i + 1] = 128 + (at(x, y + 1) - at(x, y - 1)) * 520; d[i + 2] = at(x, y) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------- 显卡烘焙 ----------
let R = null, quad = null, qcam = null, qscene = null;
export function initBake(renderer) { R = renderer; quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qscene = new THREE.Scene(); qscene.add(quad); qcam = new THREE.Camera(); }
export function bake(frag, w, h, { srgb = false, uniforms = {}, repeat = true, mips = true } = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace });
  if (repeat) rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.anisotropy = 4;
  const m = new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vUv; ${SNOISE}\n${frag}` });
  quad.material = m; const old = R.getRenderTarget(), ac = R.autoClear; R.autoClear = false; R.setRenderTarget(rt); R.render(qscene, qcam); R.setRenderTarget(old); R.autoClear = ac; m.dispose();
  rt.texture.image = rt.texture.image || { width: w, height: h }; return rt.texture;
}

const WORLD = /* glsl */`
uniform float uSeed;
vec3 hash3(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// 陨石坑：每个格子一个坑，返回高度
float SD = 0.;
float craters(vec3 p, float f, float dens){ p *= f; vec3 c = floor(p); float h = 0.;
  for (int i=0;i<27;i++){ vec3 o = vec3(float(i%3), float((i/3)%3), float(i/9)) - 1.; vec3 g = c + o, r = hash3(g + SD); if (r.x > dens) continue; vec3 r2 = hash3(g + SD + 17.3);
    vec3 q = normalize((g + .2 + .6 * r2) ) * length(p); float rad = .14 + .36 * r.y * r.y * r.y, d = length(p - q) / rad, age = mix(.22, 1., r.z * r.z);
    if (d < 1.7) h += age * rad * (d < 1. ? max(d * d - 1., -.62 - .1 * rad) * .9 + .22 * smoothstep(.72,1.,d) : .22 * exp(-(d - 1.) * 5.)); }
  return h / f * 6.; }
float rock(vec3 p){ SD = uSeed * 13.; vec3 w = p + vec3(snoise(p * 5.), snoise(p * 5. + 9.), snoise(p * 5. + 19.)) * .012; float h = craters(w, 2.1, .30) * .55; SD += 41.; h += craters(w, 5., .36) * .62; SD += 41.; h += craters(w, 12., .5) * .62; SD += 41.; h += craters(w, 30., .6) * .6; return h + fbm(p * 3. + uSeed) * .07 + fbm(p * 11. + uSeed) * .022; }
float bowl(vec3 p, vec3 c, float r){ float d = acos(clamp(dot(p, normalize(c)), -1., 1.)) / r; return d < 1. ? (d*d - 1.) * r * 1.2 + .3 * r * smoothstep(.75,1.,d) + r * .5 * exp(-d*d*40.) : .3 * r * exp(-(d-1.)*6.); }
uniform int uKind; uniform vec3 uA, uB2;
float H(vec3 p){
  if (uKind == 1) return rock(p) + bowl(p, vec3(.9,.1,.35), .42) * 1.2;                                   // 火卫一：斯蒂克尼
  if (uKind == 2) return rock(p) * .55;                                                                    // 平滑的小石头
  if (uKind == 3) { float h = (craters(p, 5., .25) * .4 + craters(p, 13., .45) * .45) * smoothstep(-.4,.35,p.y) + fbm(p*3.)*.05; for (int i=0;i<4;i++){ float x = p.x + (float(i)-1.5)*.16 + snoise(p*5.)*.03; h -= .022*exp(-x*x*3000.)*smoothstep(-.72,-.86,p.y); } h += (abs(snoise(p*7.)) * .02 + abs(snoise(p*17. + 3.)) * .009) * smoothstep(.35,-.5,p.y); return h; }
  if (uKind == 4) return rock(p) * 1.1 + bowl(p, vec3(.95,.05,.3), .34) * 1.6;                             // 土卫一：赫歇尔
  if (uKind == 5) return rock(p) + .05 * exp(-p.y*p.y*1800.);                                              // 土卫八：赤道山脊
  if (uKind == 6) { float h = rock(p) * .7; float m = smoothstep(.05,.12, snoise(p*1.25 + 4.)); vec3 q = abs(p); return mix(h, .012*sin((q.x+q.z*.7+p.y)*60. + snoise(p*4.)) + fbm(p*9.)*.03 - .04, m); }
  if (uKind == 7) return rock(p) * .8 - .06 * exp(-pow(abs(snoise(p*1.1)) * 14., 2.));
  if (uKind == 9) { float s = smoothstep(.84,.90, dot(p, normalize(vec3(.95,.25,-.18))) + snoise(p*3.)*.05); return mix(rock(p) * .42 + fbm(p*7.)*.05, snoise(p*14.)*.003 - .03, s); }
  if (uKind == 10) return rock(p) * .9; if (uKind == 11) return rock(p) + bowl(p, vec3(.1,-1.,.05), .75) * .7 + .03*sin(p.y*60.)*exp(-p.y*p.y*20.);
  if (uKind == 12) return rock(p) * .35 + fbm(p*5.)*.06;
  return rock(p); }
vec3 albedo(vec3 p, float h){ float n = fbm(p*3. + uSeed), n2 = snoise(p*9.);
  vec3 c = mix(uA, uB2, smoothstep(-.75,.75, n + h * .35 + .25 * n2)); c *= .95 + .07 * snoise(p * 26.);
  if (uKind == 3) { for (int i=0;i<4;i++){ float x = p.x + (float(i)-1.5)*.16 + snoise(p*5.)*.03; c = mix(c, vec3(.50,.66,.70), .55*exp(-x*x*2200.)*smoothstep(-.70,-.84,p.y)); } }
  if (uKind == 5) { float d = smoothstep(-.12,.16, p.x + snoise(p*3.)*.18 - abs(p.y)*.35 + .05); c = mix(c, vec3(.075,.058,.045)*(1.+n*.5), d); }
  if (uKind == 8) c = mix(c, vec3(.24,.15,.115), smoothstep(.62,.95, p.y + n*.12)*.7);
  if (uKind == 9) { vec3 tan1 = vec3(.52,.40,.28); float dark = smoothstep(.10,.32, .30 - abs(p.y + .20 + n*.12)) * smoothstep(.45,-.1, p.x); c = mix(c, vec3(.13,.075,.052), dark*.8); c = mix(c, vec3(.56,.42,.30), smoothstep(.72,.95,p.y)*.5);
    vec3 a = normalize(vec3(.95,.25,-.18)), b = normalize(vec3(.90,.24,.36)); float s = smoothstep(.84,.90, dot(p,a) + snoise(p*3.)*.05), s2 = smoothstep(.84,.95, dot(p,b) + fbm(p*5.)*.10); c = mix(c, vec3(.46,.40,.33), s2*.7); c = mix(c, vec3(.50,.45,.385)*(1.+.05*snoise(p*14.)), s); }
  if (uKind == 10) { float s = acos(clamp(dot(p, normalize(vec3(.8,.34,.5))),-1.,1.)); c = mix(c, vec3(1.), exp(-s*s*2600.) + .5*exp(-pow((s-.055)*70.,2.))*smoothstep(.1,.5,n2)); }
  if (uKind == 13) c = mix(c, vec3(.34,.10,.05), smoothstep(.86,.95, dot(p, normalize(vec3(.6,.3,.7)))));
  return c; }
vec3 dirOf(vec2 uv){ float lon = uv.x * 6.2831853, lat = (uv.y - .5) * 3.14159265; return vec3(-cos(lat)*cos(lon), sin(lat), cos(lat)*sin(lon)); }`;

/** 画一颗岩石 / 冰封世界：返回 {map, grad} */
export function bakeWorld({ kind = 0, seed = 0, a = '#555', b = '#aaa', w = 768 }) {
  const uniforms = { uKind: { value: kind }, uSeed: { value: seed }, uA: { value: new THREE.Color(a) }, uB2: { value: new THREE.Color(b) } };
  const map = bake(`${WORLD} void main(){ vec3 p = dirOf(vUv); float h = H(p); gl_FragColor = vec4(clamp(albedo(p, h) * (1. + clamp(h, -.3, .3) * .45), 0., 1.), 1.); }`, w, w / 2, { srgb: true, uniforms });
  const grad = bake(`${WORLD} void main(){ float e = .0035, la = max(cos((vUv.y - .5) * 3.14159), .05); float h = H(dirOf(vUv)), hx = H(dirOf(vUv + vec2(e / 2. / la, 0.))), hy = H(dirOf(vUv + vec2(0., e))); gl_FragColor = vec4(clamp(vec2(hx - h, hy - h) / (e * 3.14159) * .16, -1., 1.) * .5 + .5, h * .5 + .5, 1.); }`, w, w / 2, { uniforms });
  return { map, grad };
}
/** 橙色雾气包裹的土卫六 */
export const bakeTitan = () => bake(`${WORLD} void main(){ vec3 p = dirOf(vUv); float n = fbm(p*2.) * .03 + snoise(vec3(p.y*5.)) * .02; gl_FragColor = vec4(vec3(.72,.47,.20) * (1. + n) * mix(1., .78, smoothstep(.1,.9,p.y)), 1.); }`, 512, 256, { srgb: true, uniforms: { uKind: { value: 0 }, uSeed: { value: 0 }, uA: { value: new THREE.Color() }, uB2: { value: new THREE.Color() } } });

/** 四种云絮拼成一张（星云用） */
export const bakePuffs = () => bake(`void main(){ vec2 k = floor(vUv * 2.), q = fract(vUv * 2.) - .5; float s = k.x + k.y * 2.; vec3 p = vec3(q * 3.2, s * 9.7);
  vec3 w = vec3(snoise(p * .7), snoise(p * .7 + 7.), 0.) * .55 + vec3(snoise(p * 2.1 + 3.), snoise(p * 2.1 + 11.), 0.) * .13; float n = 0., m = 0., a = .5; vec3 u = p * .8 + w; for (int i=0;i<7;i++){ n += a * snoise(u); m += a * (1. - abs(snoise(u * 1.3 + 5.))); u = u * 2.03 + 1.3; a *= .47; }
  float r = length(q) * 2.; float f = pow(smoothstep(1., 0., r + snoise(p * .8 + 3.) * .16), 1.5); float d = clamp(.42 + n * .55 + (m - .62) * .42, 0., 1.) * f; gl_FragColor = vec4(d, d * d, fbm(p * 1.4) * .5 + .5, d); }`, 1024, 1024, { repeat: false });

/** 星系盘面：rgb 发光，a 尘埃遮挡 */
export function bakeGalaxy({ arms = 2, pitch = 0.24, bar = 0, seed = 1, core = '#ffdcae', arm = '#b4c4e4', hii = '#e08a94', dust = 0.6, floc = 0.5, w = 1024, ringy = 0 }) {
  const c = (h) => ({ value: new THREE.Color(h) });
  return bake(`uniform float A, P, B, S, D, F, G; uniform vec3 uCore, uArm, uH;
    float rdg(vec3 p){ float n = 0., a = .55; for (int i = 0; i < 5; i++) { float v = 1. - abs(snoise(p)); n += a * v * v * v; p = p * 2.03 + 3.1; a *= .55; } return n; }
    float fb(vec3 p){ float n = 0., a = .5; for (int i = 0; i < 5; i++) { n += a * snoise(p); p = p * 2.1 + 1.7; a *= .55; } return n; }
    void main(){ vec2 q = (vUv - .5) * 2.; float r = length(q), th = atan(q.y, q.x); if (r > 1.) { gl_FragColor = vec4(0.); return; }
      // 沿旋臂拉长的坐标：同一条臂上的尘埃和星团顺着臂走
      float lr = log(max(r, .02) / .1), u = th - lr / P; vec3 np = vec3(q * 3., S); float wob = fb(np * .55) * .75 + fb(np * 1.6) * .28; vec3 sp = vec3(vec2(cos(u), sin(u)) * 4.2, lr * 1.5 + S);
      float ph = A * u + wob * (1. + F * .4), x = mod(ph + 3.14159, 6.2831853) - 3.14159; float seg = smoothstep(-.55, .45, fb(vec3(cos(u) * 1.1, sin(u) * 1.1, lr * 1.3 + S * 2.)) + .18);
      float a1 = x < 0. ? exp(-x * x / .34) : exp(-x * x / 1.25); float fl = fb(sp * vec3(1.7, 1.7, 1.5)), fl2 = fb(np * 5.5), fil = rdg(sp * vec3(1.15, 1.15, 1.6)), fil2 = rdg(sp * vec3(3.2, 3.2, 4.) + 5.);
      float in0 = smoothstep(.05, .22, r), disc = exp(-r * 3.1) * (1. - smoothstep(.72, 1., r)), arm = a1 * (.45 + .75 * seg) * (1. + fl * .9 * (.6 + F * .5) + fl2 * .95); float body = .34 + .16 * fl + .10 * fl2 + arm * 1.55 * in0;
      if (G > 0.) { float rg = r + fb(np * 1.1) * .035; body = mix(body, exp(-pow((rg - .76) / (rg < .76 ? .055 : .105), 2.)) * (1. + fl * .9 + fl2 * .7) * 9. + .05, G); in0 = mix(in0, smoothstep(.4, .7, r), G); }
      float bulge = exp(-r * 15.) * 2.4 + exp(-r * 6.5) * .42; if (B > 0.) { vec2 z = mat2(.84,-.54,.54,.84) * q; bulge += exp(-pow(abs(z.x) / B, 2.6) - pow(abs(z.y) / (B * .24), 1.8)) * .75; }
      vec3 dcol = mix(uCore, uArm, smoothstep(.06, .48, r + arm * .06)); vec3 col = uCore * bulge + dcol * disc * body * 1.55;
      // 年轻星团与电离氢区：小而亮的点，只在旋臂上
      float k1 = snoise(np * 17.), k2 = snoise(np * 41. + 4.), on = a1 * seg * in0 * disc; if (G > 0.) on = mix(on, disc * smoothstep(.62, .7, r) * 3., G); col += vec3(.72,.84,1.12) * smoothstep(.48, 1., k1 * .5 + k2 * .55 + fl2 * .25) * on * 2.6; col += uH * smoothstep(.55, .9, snoise(np * 29. + 9.) * .75 + fl * .3 + fl2 * .2) * on * 2.8;
      // 尘埃：旋臂内缘最浓，伸出羽毛状的细丝；透过来的光会变红
      float lane = exp(-pow((x + .62) / .34, 2.)) * (.55 + .45 * seg); float du = clamp((lane * smoothstep(.18, .95, fil + .28) * 1.25 + smoothstep(.62, 1.25, fil2 * .75 + fil * .5) * (.32 + a1 * .4)) * in0 * smoothstep(1., .55, r) * D * 1.35, 0., 1.6); col *= exp(-du * vec3(.95, 1.35, 1.75)); float ed = 1. - smoothstep(.74, 1., r);
      gl_FragColor = vec4(sqrt(clamp(col * .55 * ed, 0., 1.)), clamp(du * .32, 0., .7) * ed); }`, w, w, { repeat: false, uniforms: { A: { value: arms }, P: { value: pitch }, B: { value: bar }, S: { value: seed * 3.3 }, D: { value: dust }, F: { value: floc }, G: { value: ringy }, uCore: c(core), uArm: c(arm), uH: c(hii) } });
}

/** 宇宙微波背景：冷热斑点 */
export const bakeCMB = () => bake(`void main(){ float lon = vUv.x * 6.2831853, lat = (vUv.y - .5) * 3.14159; vec3 p = vec3(cos(lat)*cos(lon), sin(lat), cos(lat)*sin(lon)); float n = snoise(p*5.)*.35 + snoise(p*14.)*.5 + snoise(p*30.)*.55 + snoise(p*62.)*.35 + snoise(p*120.)*.2; n = clamp(n * .55 + .5, 0., 1.);
  vec3 c = mix(vec3(.02,.06,.32), vec3(.10,.42,.85), smoothstep(0.,.32,n)); c = mix(c, vec3(.85,.80,.42), smoothstep(.32,.55,n)); c = mix(c, vec3(1.,.42,.06), smoothstep(.55,.78,n)); c = mix(c, vec3(.55,.03,.01), smoothstep(.8,1.,n)); gl_FragColor = vec4(c, 1.); }`, 2048, 1024, {});

/** 土星 / 天王星的环：径向条带 */
export function ringTexture(kind) {
  const w = 1024, c = document.createElement('canvas'); c.width = w; c.height = 1; const g = c.getContext('2d'), im = g.createImageData(w, 1);
  let s = 77; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), k1 = Array.from({ length: 65 }, rnd), k2 = Array.from({ length: 257 }, rnd), k3 = Array.from({ length: 700 }, rnd);
  const vn = (k, t) => { const u = t * (k.length - 1), i = Math.min(k.length - 2, u | 0), f = u - i; return k[i] + (k[i + 1] - k[i]) * f * f * (3 - 2 * f); };
  const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let x = 0; x < w; x++) {
    const t = x / (w - 1), n = vn(k1, t) * 0.45 + vn(k2, t) * 0.35 + vn(k3, t) * 0.2; let a, v;
    if (kind === 'saturn') { // C、B、卡西尼缝、A（含恩克缝）
      const C = st(0, 0.02, t) * (1 - st(0.265, 0.285, t)), Bb = st(0.265, 0.285, t) * (1 - st(0.686, 0.694, t)), Cs = st(0.686, 0.694, t) * (1 - st(0.76, 0.768, t)), A = st(0.76, 0.768, t) * (1 - st(0.985, 1, t));
      a = C * (0.10 + n * 0.22) + Bb * (0.62 + n * 0.42) + Cs * (0.05 + n * 0.1) + A * (0.45 + n * 0.28) * (Math.abs(t - 0.945) < 0.004 ? 0.05 : 1);
      v = 0.45 + n * 0.5 + Bb * 0.12;
    } else { a = 0; for (const [r, q, wd] of [[0.1, 0.35, 0.004], [0.2, 0.3, 0.004], [0.36, 0.45, 0.005], [0.5, 0.4, 0.004], [0.62, 0.35, 0.004], [0.9, 0.95, 0.012]]) a += q * Math.exp(-(((t - r) / wd) ** 2)); v = 0.5; }
    const i = x * 4, tint = kind === 'saturn' ? [236, 214, 178] : [170, 185, 195]; for (let j = 0; j < 3; j++) im.data[i + j] = Math.min(255, tint[j] * (0.5 + v * 0.62)); im.data[i + 3] = Math.min(1, a) * 255;
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
}
