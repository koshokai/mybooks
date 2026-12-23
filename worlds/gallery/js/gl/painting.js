/* 画面材质：真实颜色显示（不做色调映射），受画灯照明，远看干净、近看有笔触起伏 */
import * as THREE from "three";
const VS = `varying vec2 vU; varying vec3 vP; varying vec3 vN; void main(){ vU = uv; vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const FS = `varying vec2 vU; varying vec3 vP; varying vec3 vN; uniform sampler2D tA, tB; uniform float uMix, uK, uGloss, uRel; uniform sampler2D uL; uniform vec3 uTop; uniform vec2 uPx; uniform float uFold;
float lum(vec2 u){ return dot(texture2D(tB, u).rgb, vec3(.35, .5, .15)); }
void main(){ vec3 a = texture2D(tA, vU).rgb, c = a; if (uMix > .001) c = mix(a, texture2D(tB, vU).rgb, uMix);
  vec3 n = normalize(gl_FrontFacing ? vN : -vN), t = normalize(cross(vec3(0., 1., 0.), n)), b = vec3(0., 1., 0.), v = normalize(cameraPosition - vP); float g = 0.;
  if (uRel > 0. && uMix > .001) { float w = max(length(dFdx(vU) / uPx), length(dFdy(vU) / uPx)), k = uRel * uMix * smoothstep(3.0, .8, w); if (k > .001) { float l0 = lum(vU), lx = lum(vU + vec2(uPx.x, 0.)) - l0, ly = lum(vU + vec2(0., uPx.y)) - l0; vec3 q = normalize(n - (t * lx + b * ly) * 2.2 * k); vec3 L = normalize(n * .55 + b); g = dot(q, L) - dot(n, L); n = q; } }
  vec3 li = texture2D(uL, vU).rgb; if (uFold > .5) li *= .80 + .30 * dot(n, normalize(vec3(.5, .2, 1.)));
  c *= li * (1. + g * .9) * uK; vec3 h = normalize(v + normalize(n * .5 + b)); c += uGloss * pow(max(dot(n, h), 0.), 40.) * .10 * uTop;
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
const ph = new Map();
/** 用极小预览图先占位 */
function lqTex(src) { if (ph.has(src)) return ph.get(src); const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = src; ph.set(src, t); return t; }
export function paintingMat(art, { gloss = 1, relief = 1 } = {}) { const t = lqTex(art.lqip || "data:image/gif;base64,R0lGODlhAQABAIAAAHh4eAAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw=="); return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { tA: { value: t }, tB: { value: t }, uMix: { value: 0 }, uK: { value: 1 }, uGloss: { value: gloss }, uRel: { value: relief }, uTop: { value: new THREE.Vector3(1, 1, 1) }, uL: { value: null }, uPx: { value: new THREE.Vector2(1 / 1500, 1 / 1500) }, uFold: { value: 0 } }, toneMapped: false }); }
export function loadTex(url, cors) { return new Promise((res, rej) => { const im = new Image(); if (cors) im.crossOrigin = "anonymous"; im.onload = () => { const go = () => { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; res(t); }; im.decode ? im.decode().then(go, go) : go(); }; im.onerror = () => rej(new Error("img")); im.src = url; }); }
/** 门洞：画面里是隔壁展厅的真实画面，用视线求交做出进深 */
export function portalMat(tex, w, h, { jamb = "#cfc4ae", arch = 0, round = 0, depth = 0.9, far = 6.5, size = [9, 7.2], cy = 1.9, glow = 1 } = {}) {
  return new THREE.ShaderMaterial({ uniforms: { tP: { value: tex }, uS: { value: new THREE.Vector2(w, h) }, uD: { value: depth }, uF: { value: far }, uZ: { value: new THREE.Vector2(...size) }, uCy: { value: cy }, uJ: { value: new THREE.Color(jamb) }, uArch: { value: arch }, uRound: { value: round }, uGl: { value: glow } }, toneMapped: false,
    vertexShader: `varying vec2 vU; varying vec3 vL; attribute vec3 tanA; varying vec3 vP; varying vec3 vN2; varying vec3 vT; void main(){ vU = uv; vP = position; vN2 = normal; vT = tanA; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vU; varying vec3 vP, vN2, vT; uniform sampler2D tP; uniform vec2 uS, uZ; uniform float uD, uF, uCy, uArch, uRound, uGl; uniform vec3 uJ;
void main(){ vec2 p = vec2((vU.x - .5) * uS.x, vU.y * uS.y); if (uArch > .5) { float r = uS.x * .5, y = p.y - (uS.y - r); if (y > 0. && length(vec2(p.x, y)) > r) discard; } if (uRound > .5 && length(p - vec2(0., uS.y * .5)) > uS.x * .5) discard;
  vec3 d3 = vP - cameraPosition; vec3 d = vec3(dot(d3, vT), d3.y, -dot(d3, vN2)); d /= max(d.z, 1e-3);
  float tz = uD, tx = d.x > 0. ? (uS.x * .5 - p.x) / d.x : d.x < 0. ? (-uS.x * .5 - p.x) / d.x : 1e3, ty = d.y > 0. ? (uS.y - p.y) / d.y : d.y < 0. ? -p.y / d.y : 1e3; vec3 c;
  if (uRound > .5) { vec2 q = p + d.xy * uD - vec2(0., uS.y * .5); if (length(q) > uS.x * .5) { tx = uD * .5; } else tx = 1e3; ty = 1e3; }
  if (min(tx, ty) < tz) { float t = min(tx, ty); vec2 hp = p + d.xy * t; c = uJ * (ty < tx ? (d.y > 0. ? .55 : .30) : .75) * mix(.75, 1.0, t / uD) * (.55 + .45 * smoothstep(0., 1.2, hp.y)) ; }
  else { vec2 q = p + d.xy * uF; vec2 u = vec2(q.x / uZ.x + .5, (q.y - uCy) / uZ.y + .5); u = clamp(u, .004, .996); c = texture2D(tP, u).rgb * uGl; vec2 e = min(p + d.xy * uD, vec2(uS.x * .5) - (p + d.xy * uD)); c *= .86 + .14 * smoothstep(0., .25, uS.x * .5 - abs(p.x + d.x * uD)); }
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}` });
}
