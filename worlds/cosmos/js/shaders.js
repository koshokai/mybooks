// 着色器与材质工厂。所有材质输出线性 HDR 颜色，最后由 OutputPass 统一映射。
import * as THREE from 'three';

export const shared = { time: { value: 0 }, pr: { value: 1 }, scale: { value: 400 }, sun: { value: new THREE.Vector3() }, noise: { value: null }, dim: { value: 1 } };

export const SNOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;} vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);} vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy; i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx; vec4 j=p-49.*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_); vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw); vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*snoise(p); p*=2.03; a*=.5; } return s; }`;

const VW = /* glsl */`varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vE; varying vec3 vC;
  void main(){ vP = position; vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
    vE = normalize(mat3(modelMatrix) * (abs(normal.y) > .999 ? vec3(1.,0.,0.) : normalize(cross(vec3(0.,1.,0.), normal))));
    vC = modelMatrix[3].xyz; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** 行星与卫星。o: map, grad(起伏贴图 RG=经纬方向坡度), relief, night, clouds, atmo, atmoK, flow, ring{tex,inner,outer}, detail, glow */
export function planetMaterial(o) {
  const def = {};
  for (const k of ['night', 'clouds', 'ring', 'flow', 'grad', 'veil']) if (o[k]) def[k.toUpperCase()] = 1;
  if (o.relief && !o.grad) def.LUMA = 1;
  if (o.detail) def.DETAIL = 1;
  const im = o.map.image, u = {
    uMap: { value: o.map }, uSun: o.sun || shared.sun, uTime: shared.time, uNoise: shared.noise, uRelief: { value: o.relief || 0 }, uPx: { value: new THREE.Vector2(1 / ((im && im.width) || 1024), 1 / ((im && im.height) || 512)) },
    uGrad: { value: o.grad || null }, uNight: { value: o.night || null }, uClouds: { value: o.clouds || null }, uFlow: { value: o.flow || 0 }, uGain: { value: o.gain || 1 },
    uAtmo: { value: new THREE.Color(o.atmo || '#000') }, uAtmoK: { value: o.atmoK || 0 }, uDetail: { value: o.detail || 0 }, uAmb: { value: o.amb ?? 0.0035 },
    uSat: { value: o.sat ?? 1 }, uTone: { value: new THREE.Vector3(...(o.tone || [1, 1, 1])) },
    uRing: { value: o.ring ? o.ring.tex : null }, uRingR: { value: new THREE.Vector3(o.ring ? o.ring.inner : 1, o.ring ? o.ring.outer : 2, 0) }, uRingN: { value: new THREE.Vector3(0, 1, 0) },
  };
  return new THREE.ShaderMaterial({
    uniforms: u, defines: def, vertexShader: VW,
    fragmentShader: /* glsl */`
      varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vE; varying vec3 vC;
      uniform sampler2D uMap, uGrad, uNight, uClouds, uRing, uNoise; uniform vec3 uSun, uAtmo, uRingN, uRingR; uniform vec2 uPx; uniform float uTime, uRelief, uFlow, uAtmoK, uDetail, uAmb, uGain, uSat; uniform vec3 uTone;
      float lum(vec3 c){ return dot(c, vec3(.3,.55,.15)); }
      void main(){
        vec3 N0 = normalize(vN), E = normalize(vE), B = cross(N0, E), L = normalize(uSun - vW), V = cameraPosition - vW; float dist = length(V); V /= dist;
        vec2 uv = vUv; vec3 alb;
        #ifdef FLOW
          float lat = (uv.y - .5) * 3.14159; float w = sin(lat * 13.) * .6 + sin(lat * 27. + 1.) * .4;
          float a = fract(uTime * .021), b = fract(uTime * .021 + .5); vec2 f = vec2(w * uFlow, 0.);
          alb = mix(texture2D(uMap, uv + f * (a - .5)).rgb, texture2D(uMap, uv + f * (b - .5)).rgb, abs(a * 2. - 1.));
        #else
          alb = texture2D(uMap, uv).rgb;
        #endif
        #ifdef NIGHT
          float sea = smoothstep(0., .08, alb.b - alb.r * 1.15) * (1. - smoothstep(.2, .45, alb.r)); // 真实照片里的海更暗更灰，陆地没有那么鲜艳
          alb = mix(vec3(lum(alb)), alb, mix(.74, .70, sea)); alb *= mix(vec3(1.02, .97, .92), vec3(.42, .46, .52), sea);
        #endif
        alb = mix(vec3(lum(alb)), alb, uSat) * uTone;
        #ifdef VEIL // 金星：远看是云顶，贴近了换成雷达测出的地表
          vec2 vq = vec2(uv.x * 2. - uTime * .0006 + abs(uv.y - .5) * 1.3, uv.y * 5.); float vn = texture2D(uNoise, vq).b * .6 + texture2D(uNoise, vq * 2.7 + .3).b * .4; float vk = smoothstep(1.22, 1.75, dist / length(vP));
          alb = mix(alb, vec3(.80,.73,.60) * (.93 + (vn - .5) * .16), vk);
        #endif
        vec3 N = N0;
        #ifdef GRAD
          vec2 g = texture2D(uGrad, uv).rg * 2. - 1.; N = normalize(N0 - (E * g.x + B * g.y) * uRelief);
        #endif
        #ifdef LUMA
          float h0 = lum(texture2D(uMap, uv).rgb); float hx = lum(texture2D(uMap, uv + vec2(uPx.x * 1.5, 0.)).rgb) - h0, hy = lum(texture2D(uMap, uv + vec2(0., uPx.y * 1.5)).rgb) - h0;
          N = normalize(N0 - (E * hx + B * hy) * uRelief
          #ifdef VEIL
            * (1. - vk)
          #endif
          );
        #endif
        #ifdef DETAIL
          float near = uDetail * smoothstep(9., 1.5, dist / length(vP));
          if (near > .01) { vec2 q = uv * vec2(22., 11.); vec3 n1 = texture2D(uNoise, q).rgb - .5, n2 = texture2D(uNoise, q * 4.3).rgb - .5;
            N = normalize(N + (E * (n1.r + n2.r * .8) + B * (n1.g + n2.g * .8)) * near * .9); alb *= 1. + (n1.b + n2.b) * near * .55; }
        #endif
        float nd = dot(N, L), geo = dot(N0, L), soft = .008 + uAtmoK * .07;
        float mu = max(dot(N0, V), 0.); float lit = max(nd, 0.) * smoothstep(-soft * .6, soft + .03, geo);
        if (uAtmoK < .01) lit = mix(lit, 1.55 * lit / (max(geo, 0.) + mu + .06), .55); // 没有大气的天体：尘土表面反光均匀，满月边缘不发暗
        vec3 sunC = mix(vec3(1.), vec3(1., .62, .36), uAtmoK * .7 * (1. - smoothstep(0., .35, geo)));
        #ifdef RING
          vec3 rn = normalize(uRingN); float den = dot(L, rn), t = dot(vC - vW, rn) / den; float rr = length(vW + L * t - vC);
          if (t > 0. && rr > uRingR.x && rr < uRingR.y) lit *= 1. - texture2D(uRing, vec2((rr - uRingR.x) / (uRingR.y - uRingR.x), .5)).a * .82;
        #endif
        vec3 col = alb * (lit * 2.25 * sunC * uGain + uAmb);
        #ifdef NIGHT
          vec3 H = normalize(L + V);
          col += sunC * (pow(max(dot(N0, H), 0.), 90.) * 1.5 + pow(max(dot(N0, H), 0.), 16.) * .12) * sea * smoothstep(0., .1, geo);
          vec3 nt = max(texture2D(uNight, uv).rgb - vec3(.012,.014,.03), 0.); nt *= smoothstep(.05, .22, lum(nt)); col += nt * vec3(3.4, 2.5, 1.5) * smoothstep(.06, -.16, geo);
        #endif
        #ifdef CLOUDS
          vec2 cu = uv + vec2(uTime * .00035, 0.); float cl = texture2D(uClouds, cu).a, sh = texture2D(uClouds, cu + vec2(dot(E, L), dot(B, L)) * vec2(.0022, .004)).a;
          col *= 1. - sh * .55 * (1. - cl); float cn = max(geo + (cl - sh) * .5, 0.) * smoothstep(-.06, .12, geo);
          col = mix(col, vec3(.95,.97,1.) * (cn * 2.2 * sunC + .01), cl * .94);
        #endif
        float fr = pow(1. - mu, 4.); vec3 hz = mix(vec3(1., .55, .32), uAtmo, smoothstep(-.02, .22, geo));
        col = mix(col, hz * smoothstep(-.06, .3, geo) * 1.25, clamp(uAtmoK * (fr * .55 + .06), 0., .8));
        gl_FragColor = vec4(col, 1.);
      }`,
  });
}

/** 大气外壳：按视线离地心的最近距离算厚度，边缘自然散开，晨昏线偏暖 */
export function atmosphereMaterial(color, k = 1, R = 1, H = 0.018) {
  return new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: k }, uR: { value: R }, uH: { value: R * H * 0.5 }, uSun: shared.sun }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vW; varying vec3 vC; void main(){ vC = modelMatrix[3].xyz; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`varying vec3 vW; varying vec3 vC; uniform vec3 uC, uSun; uniform float uK, uR, uH;
      void main(){ vec3 rd = normalize(vW - cameraPosition), oc = vC - cameraPosition; float tca = dot(oc, rd), d2 = dot(oc, oc) - tca * tca, d = sqrt(max(d2, 0.));
        float a; vec3 p; if (d >= uR) { a = exp(-(d - uR) / uH); p = cameraPosition + rd * tca; } else { float c = sqrt(1. - d2 / (uR * uR)); a = exp(-c * 11.); p = cameraPosition + rd * (tca - c * uR); }
        vec3 n = normalize(p - vC), L = normalize(uSun - vC); float s = dot(n, L), lit = smoothstep(-.28, .35, s), fw = pow(max(dot(rd, L), 0.), 10.);
        vec3 col = mix(vec3(1., .42, .2) * .55, uC, smoothstep(-.10, .20, s)) * lit * lit * (.55 + fw * 2.6);
        gl_FragColor = vec4(col * a * uK, 1.); }`,
  });
}

/** 行星环：光照、行星阴影、逆光透亮、近看有颗粒 */
export function ringMaterial(tex, R, inner, outer, k = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uTex: { value: tex }, uIn: { value: inner }, uOut: { value: outer }, uR: { value: R }, uK: { value: k }, uSun: shared.sun, uNoise: shared.noise }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vP; varying vec3 vW; varying vec3 vC; varying vec3 vN; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * vec3(0.,0.,1.)); vC = modelMatrix[3].xyz; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`uniform sampler2D uTex, uNoise; uniform float uIn, uOut, uR, uK; uniform vec3 uSun; varying vec3 vP; varying vec3 vW; varying vec3 vC; varying vec3 vN;
      void main(){ float r = length(vP.xy), t = (r - uIn) / (uOut - uIn); if (t < 0. || t > 1.) discard; vec4 tx = texture2D(uTex, vec2(t, .5));
        vec3 L = normalize(uSun - vW), oc = vW - vC, V = normalize(cameraPosition - vW); float b = dot(oc, L), c = dot(oc, oc) - uR * uR, sh = b < 0. ? smoothstep(-uR * uR * .03, uR * uR * .03, c - b * b) : 1.;
        float same = step(0., dot(V, vN) * dot(L, vN)); float back = pow(max(dot(-V, L), 0.), 6.);
        float near = smoothstep(uR * 2.2, uR * .15, distance(cameraPosition, vW)); float g = texture2D(uNoise, vec2(t * 26., atan(vP.y, vP.x) * 40.)).b; float al = tx.a * mix(1., .55 + g * .9, near);
        vec3 col = tx.rgb * (mix(.30, 1.18, same) + back * 1.8) * (sh * .96 + .04);
        gl_FragColor = vec4(col, clamp(al * uK, 0., 1.)); }`,
  });
}

/** 恒星表面 */
export function starMaterial({ hot = '#fff0c8', mid = '#ff9a30', cool = '#d83a08', gain = 1.4, scale = 2.6, spots = 0.7 } = {}) {
  const c = (h) => ({ value: new THREE.Color(h) });
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time, uHot: c(hot), uMid: c(mid), uCool: c(cool), uGain: { value: gain }, uS: { value: scale }, uSp: { value: spots } }, vertexShader: VW,
    fragmentShader: /* glsl */`uniform float uTime, uGain, uS, uSp; uniform vec3 uHot, uMid, uCool; varying vec3 vP; varying vec3 vN; varying vec3 vW; ${SNOISE}
      void main(){ vec3 p = normalize(vP); float mu = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.), px = fwidth(p.x) + fwidth(p.y) + fwidth(p.z);
        // 米粒组织（细小、低对比）+ 超米粒 + 黑子群；整体按临边昏暗变暗变红
        float t1 = uTime * .05, g1 = snoise(p * uS * 24. + vec3(t1, 0., -t1)), g2 = snoise(p * uS * 56. + vec3(0., t1 * 2., 0.)), sg = snoise(p * uS * 6. + vec3(0., t1 * .3, 0.)), fine = (g1 * .6 * smoothstep(.09 / uS, .02 / uS, px) + g2 * .4 * smoothstep(.04 / uS, .008 / uS, px));
        float gr = snoise(p * 1.15 + vec3(7., uTime * .002, 0.)) * .5 + snoise(p * 3.1 + 2.) * .3, lat = 1. - smoothstep(.25, .62, abs(p.y)), sp = snoise(p * 9. + 3.) * .62 + snoise(p * 21.) * .28 + snoise(p * 55.) * .12; float m = sp + gr * .55 - 1.02 + (1. - lat) * -.4 + (uSp - .7) * .25;
        float pen = smoothstep(0., .05, m), umb = smoothstep(.10, .15, m); float fac = smoothstep(.30, .75, gr + sg * .35) * (1. - mu) * .5;
        float lim = .24 + .98 * mu - .22 * mu * mu; vec3 hue = mix(mix(uMid, uCool, .42), mix(uMid, uHot, .30), smoothstep(0., .85, mu));
        vec3 col = hue * lim * (1. + fine * .30 + sg * .11 + fac * .5); col *= mix(1., .58 + g2 * .10, pen); col *= mix(1., .28, umb); gl_FragColor = vec4(col * uGain, 1.); }`,
  });
}
/** 日冕（朝向镜头的面片），core = 恒星半径占面片半宽的比例 */
export function coronaMaterial(core = 0.19, tint = '#ff8a30', k = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time, uCore: { value: core }, uTint: { value: new THREE.Color(tint) }, uK: { value: k } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying float vF; void main(){ vUv = uv; float s = length(modelMatrix[0].xyz); vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); vF = mix(1., .34, smoothstep(.8, 3.6, s / length(mv.xyz))); mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }', fragmentShader: /* glsl */`varying vec2 vUv; varying float vF; uniform float uTime, uCore, uK; uniform vec3 uTint; ${SNOISE}
      void main(){ vec2 c = vUv - .5; float r = length(c) * 2.; if (r > 1.) discard; vec2 u = c / max(length(c), 1e-4); float d = max(r - uCore, 0.) / uCore;
        float s1 = snoise(vec3(u * 1.6, d * .25 + uTime * .01)) * .5 + .5, s2 = snoise(vec3(u * 6., d * .5 - uTime * .015)) * .5 + .5, s3 = snoise(vec3(u * 19., d * .7)) * .5 + .5; float st = .35 + s1 * .8 + s2 * s1 * .6 + s3 * .18;
        float a = (exp(-d * 11.) * .34 + exp(-d * 2.6) * .10 * st + exp(-d * .75) * .035 * st) * (1. - smoothstep(.45, 1., r));
        gl_FragColor = vec4(mix(uTint, vec3(1., .95, .88), .45 + .4 * exp(-d * 5.)) * a * uK * vF, 1.); }`,
  });
}
/** 朝向镜头的面片顶点着色器（忽略旋转，保留缩放） */
export const BILL = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; vec3 s = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), 1.); vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * s.xy; gl_Position = projectionMatrix * mv; }`;

/** 柔和光斑（面片） */
export function glowMaterial(color, k = 1, fall = 5, spikes = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: k }, uF: { value: fall }, uS: { value: spikes }, uTime: shared.time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: BILL,
    fragmentShader: /* glsl */`varying vec2 vUv; uniform vec3 uC; uniform float uK, uF, uS, uTime; void main(){ vec2 c = (vUv - .5) * 2.; float r = length(c); if (r > 1.) discard; float e = 1. - smoothstep(.55, 1., r);
      float a = exp(-r * uF) + exp(-r * uF * 6.) * 1.6; if (uS > 0.) { a += uS * (exp(-abs(c.y) * 70.) * exp(-abs(c.x) * 4.) + exp(-abs(c.x) * 70.) * exp(-abs(c.y) * 4.)); }
      gl_FragColor = vec4(mix(uC, vec3(1.), exp(-r * uF * 5.)) * a * e * uK, 1.); }`,
  });
}

/** 天球上的星点（固定像素大小，轻微闪烁） */
export function skyStarMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time, uPR: shared.pr, uOpacity: { value: 1 }, uTw: { value: 1 }, uDim: shared.dim }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSize; attribute vec3 aColor; attribute float aPhase; uniform float uTime, uPR, uTw; varying vec3 vC; varying float vB;
      void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); float tw = 1. - uTw * .28 * (.5 + .5 * sin(uTime * (.7 + aPhase * 2.4) + aPhase * 61.)); vB = smoothstep(4., 9., aSize); gl_PointSize = aSize * uPR * 1.25; vC = aColor * tw; }`,
    fragmentShader: `varying vec3 vC; varying float vB; uniform float uOpacity, uDim; void main(){ vec2 c = (gl_PointCoord - .5) * 2.; float d = dot(c, c); if (d > 1.) discard; float e = 1. - d; float a = exp(-d * 9.) + e * e * e * .12;
      gl_FragColor = vec4(vC * a * uOpacity * uDim, 1.); }`,
  });
}
/** 世界空间粒子（随距离变大小） */
export function dustMaterial(o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uPR: shared.pr, uScale: shared.scale, uTime: shared.time, uOpacity: { value: o.opacity ?? 1 }, uMax: { value: o.max ?? 40 }, uMin: { value: o.min ?? 0 }, uSoft: { value: o.soft ?? 1 }, uSpin: { value: o.spin ?? 0 }, uNear: { value: new THREE.Vector2(...(o.near || [0, 0])) }, uTw: { value: o.twinkle || 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSize; attribute vec3 aColor; uniform float uPR, uScale, uMax, uMin, uTime, uSpin, uTw; uniform vec2 uNear; varying vec3 vC;
      void main(){ vec3 p = position; if (uSpin != 0.) { float r = length(p.xz), a = uTime * uSpin / max(sqrt(r), 1.); p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz; }
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float s = aSize * uPR * uScale / max(-mv.z, .001), k = clamp(s, uMin * uPR, uMax * uPR); gl_PointSize = k;
        float nf = uNear.y > 0. ? smoothstep(uNear.x, uNear.y, -mv.z) : 1.; vC = aColor * nf * min(1., s / max(k, .001) + .25); if (uTw > 0.) vC *= 1. - uTw * (.5 + .5 * sin(uTime * 2. + position.x * 13.7 + position.y * 7.)); }`,
    fragmentShader: `varying vec3 vC; uniform float uOpacity, uSoft; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; float a = pow(1. - d, 1. + uSoft * 1.5); gl_FragColor = vec4(vC * a * uOpacity, 1.); }`,
  });
}

/** 黑洞：对每条视线逐步积分光线弯曲，穿过吸积盘就叠色，逃出去的光从真实天空里取样 */
export function blackHoleMaterial({ steps = 64, rv = 16, inner = 3, outer = 9.5, hot = 1, gain = 1, tint = '#ffffff' } = {}) {
  return new THREE.ShaderMaterial({
    defines: { STEPS: steps }, transparent: true, depthWrite: false, side: THREE.BackSide,
    uniforms: { uSky: { value: null }, uC: { value: new THREE.Vector3() }, uRs: { value: 1 }, uRv: { value: rv }, uM: { value: new THREE.Matrix3() }, uTime: shared.time, uNoise: shared.noise, uD: { value: new THREE.Vector4(inner, outer, hot, gain) }, uTint: { value: new THREE.Color(tint) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`varying vec3 vW; uniform samplerCube uSky; uniform sampler2D uNoise; uniform vec3 uC, uTint; uniform float uRs, uRv, uTime; uniform mat3 uM; uniform vec4 uD;
      vec3 heat(float t){ return mix(mix(vec3(.75,.10,.02), vec3(1.,.42,.10), smoothstep(0.,.45,t)), mix(vec3(1.,.82,.55), vec3(.82,.90,1.15), smoothstep(.75,1.25,t)), smoothstep(.35,.85,t)); }
      vec4 disk(vec3 q, vec3 v){ float r = length(q.xz), k = (r - uD.x) / (uD.y - uD.x); if (k < 0. || k > 1.) return vec4(0.);
        float om = sqrt(.5 / (r * r * r)) * 9., ph = atan(q.z, q.x), a = fract(uTime * .05), b = fract(uTime * .05 + .5);
        vec2 u1 = vec2((ph + om * a * 6.) * .4774, r * .16), u2 = vec2((ph + om * b * 6.) * .4774 + .37, r * .16);
        float n = mix(texture2D(uNoise, u1).b, texture2D(uNoise, u2).b, abs(a * 2. - 1.)), n2 = mix(texture2D(uNoise, u1 * vec2(2., 5.)).b, texture2D(uNoise, u2 * vec2(2., 5.)).b, abs(a * 2. - 1.));
        float band = smoothstep(.18, .8, n * .62 + n2 * .5); vec3 dir = normalize(vec3(-q.z, 0., q.x)); float vel = sqrt(.5 / (r - 1.)); float g = sqrt(max(1. - 1.5 / r, .05)) / (1. + vel * dot(dir, -normalize(v)) * -1.);
        float T = pow(uD.x / r, .75) * g * uD.z; float e = smoothstep(0., .05, k) * pow(1. - k, 1.3);
        return vec4(heat(T) * uTint * pow(g, 3.) * (band * 1.9 + .25) * e * uD.w * (.35 + 1.4 * pow(uD.x / r, 1.4)), clamp(e * (band * .9 + .2), 0., .96)); }
      void main(){
        vec3 rw = normalize(vW - cameraPosition), ro = uM * (cameraPosition - uC) / uRs, rd = uM * rw; float b = dot(ro, rd), c = dot(ro, ro) - uRv * uRv, h = b * b - c; if (h < 0.) discard; h = sqrt(h);
        float t0 = max(-b - h, 0.); vec3 p = ro + rd * t0, v = rd; vec3 L = cross(p, v); float h2 = dot(L, L), imp = sqrt(h2); vec3 col = vec3(0.); float tr = 1.; bool hit = false; float glow = 0.;
        for (int i = 0; i < STEPS; i++) { float r = length(p); if (r < 1.02) { hit = true; break; } if (r > uRv * 1.01 && dot(p, v) > 0.) break;
          float dt = clamp((r - .9) * .22, .035, 1.3) * 64. / float(STEPS); float r2 = r * r; v += -1.5 * h2 * p / (r2 * r2 * r) * dt; vec3 np = p + v * dt;
          if (p.y * np.y < 0.) { vec4 d = disk(mix(p, np, p.y / (p.y - np.y)), v); col += d.rgb * tr; tr *= 1. - d.a; if (tr < .02) break; }
          p = np; }
        if (!hit) { vec3 dv = normalize(normalize(v) + (rd - normalize(v)) * smoothstep(uRv * .55, uRv * .98, imp)); vec3 dw = dv * uM; col += textureCube(uSky, dw).rgb * tr; }
        gl_FragColor = vec4(col, hit ? 1. : 1. - tr * smoothstep(uRv * .42, uRv * .9, imp));
      }`,
  });
}

/** 推进器火焰（面片沿飞船尾部） */
export function plumeMaterial(color = '#7fd0ff') {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time, uK: { value: 0.3 }, uC: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`varying vec2 vUv; uniform float uTime, uK; uniform vec3 uC; void main(){ float y = vUv.y, w = abs(vUv.x - .5) * 2.; float sp = mix(.42, 1., sqrt(y)); float a = exp(-pow(w / sp * 1.9, 2.)) * (exp(-y * 5.5) * .9 + exp(-y * 1.8) * .22) * (1. - smoothstep(.7, 1., y)) * (.97 + .03 * sin(uTime * 60.)); gl_FragColor = vec4(mix(uC, vec3(.8,.9,1.), exp(-y * 14.) * .6) * a * uK, 1.); }`,
  });
}
/** 扫描罩：经纬网格 + 扫过的亮带 */
export function scanMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time, uP: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color('#d5dee8') } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: VW,
    fragmentShader: /* glsl */`varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec2 vUv; uniform float uTime, uP, uK; uniform vec3 uC;
      float ln(float x, float n){ float f = abs(fract(x * n) - .5), w = fwidth(x * n); return 1. - smoothstep(0., w * 1.4, .5 - f); }
      void main(){ vec3 p = normalize(vP); float y = p.y * .5 + .5, g = max(ln(vUv.x, 36.), ln(vUv.y, 18.)); float s = uP * 1.25 - .1, band = exp(-abs(y - s) * 26.), done = smoothstep(s + .02, s - .02, y);
        float a = g * (.03 + done * .13) + band * (.10 + g * .5);
        gl_FragColor = vec4(uC * a * uK, 1.); }`,
  });
}
