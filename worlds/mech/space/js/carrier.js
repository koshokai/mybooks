/*
 * 长明号：退役四十年的双体航空母舰（模型在 src/carrier.py 里建）。
 * 坐标：+Y 上，+Z 舰艏，+X 左舷，原点在飞行甲板面中央；1 单位约 0.9 米，全长约 350。
 * 近处 10 次绘制：舰体一个网格，炮塔 / 吊车 / 飞机 / 救生筏 / 栏杆 / 灯各一组实例；离开 900 以外换成一万面的简模。
 */
import * as THREE from "three";

const V = THREE.Vector3, FAR = 900, NEAR = 840, FINE = 460;
// 甲板标线画布：横向是舰长 z，纵向是 x；两个舰艏之间的空档拿来放舷侧船名
const Z0 = -162, X0 = -80, LZ = 338, LX = 172, NAME = { z: 82, x: -14, w: 60, h: 24 };

const loadTex = (u, { srgb = false, rep = false, an = 4 } = {}) => new Promise((ok, no) => new THREE.TextureLoader().load(u, (t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; ok(t); }, undefined, () => no(new Error("贴图没有载入：" + u))));

/** 可平铺的四通道噪声：锈、污渍、掉漆都从这里取，省掉手机上逐像素算噪声 */
function noiseTex(n = 256) {
  let s = 20461; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), d = new Uint8Array(n * n * 4);
  for (let c = 0; c < 4; c++) {
    const a = new Float32Array(n * n); let amp = 1, sum = 0;
    for (let o = 0; o < 6; o++) { const g = 4 << o, L = new Float32Array(g * g).map(rnd); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n) * g, v = (y / n) * g, i = u | 0, j = v | 0, f = u - i, h = v - j, p = f * f * (3 - 2 * f), q = h * h * (3 - 2 * h), i1 = (i + 1) % g, j1 = (j + 1) % g; a[y * n + x] += amp * ((L[j * g + i] * (1 - p) + L[j * g + i1] * p) * (1 - q) + (L[j1 * g + i] * (1 - p) + L[j1 * g + i1] * p) * q); } sum += amp; amp *= 0.62; }
    for (let i = 0; i < n * n; i++) d[i * 4 + c] = Math.max(0, Math.min(255, ((a[i] / sum - 0.5) * 1.9 + 0.5) * 255));
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** 甲板标线：R 白漆，G 黄漆，R+G 红漆，B 污渍（轮胎印、系留点、焦痕） */
function deckTex(meta, W, an) {
  const H = W / 2, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), sx = W / LZ, sy = H / LX, S = (sx + sy) / 2;
  const WHITE = "#f00", YEL = "#0f0", RED = "#ff0", P = (x, z) => [(z - Z0) * sx, (x - X0) * sy];
  g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "lighter"; let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const line = (col, w, pts, dash) => { g.strokeStyle = col; g.lineWidth = w * S; g.setLineDash(dash ? dash.map((q) => q * S) : []); g.beginPath(); pts.forEach(([x, z], i) => g[i ? "lineTo" : "moveTo"](...P(x, z))); g.stroke(); };
  const rect = (col, w, x0, x1, z0, z1, dash) => line(col, w, [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], dash);
  /** 字：面朝舰艏时能读（右 = -x，上 = +z） */
  const text = (col, str, x, z, h) => { g.save(); g.translate(...P(x, z)); g.transform(0, -1, -1, 0, 0, 0); g.font = `900 ${h * S}px "Noto Sans SC","PingFang SC","Microsoft YaHei","WenQuanYi Zen Hei",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = col; g.fillText(str, 0, 0); g.restore(); };
  // 斜角着舰跑道
  const A = [50, -157], B = [71, 46], at = (t, o) => [A[0] + (B[0] - A[0]) * t + o, A[1] + (B[1] - A[1]) * t - o * 0.103];
  for (const o of [-12.6, 12.6]) { line(WHITE, 0.5, [at(0, o - 1.3), at(1, o - 1.3)]); line(WHITE, 0.5, [at(0, o + 1.3), at(1, o + 1.3)]); for (let i = 0; i <= 26; i++) line(WHITE, 0.5, [at(i / 26, o - 1.3), at(i / 26, o + 1.3)]); }
  line(YEL, 0.8, [at(0, 0), at(1, 0)], [9, 5]); line(RED, 0.32, [[37, -150], [44, 40], [60, 56]], [2.6, 2]);
  for (let i = 0; i < 6; i++) line(WHITE, 0.6, [at(0.02, -8.5 + i * 3.4), at(0.07, -8.5 + i * 3.4)]);
  // 右舷滑行线、停机位
  line(WHITE, 0.42, [[-33, -152], [-33, -22]]); line(WHITE, 0.42, [[-50, -152], [-50, 36]]); line(WHITE, 0.3, [[-68, -148], [-68, 60]], [6, 4]); line(YEL, 0.45, [[-41, -150], [-41, 20], [-49, 40]], [5, 2.4]);
  for (let i = 0; i < 5; i++) line(WHITE, 0.3, [[-68, -52 - i * 9], [-53, -44 - i * 9]]);
  // 升降机
  for (const [x0, x1, z0, z1] of [[-73, -53, 2, 30], [-30, -8, -128, -100], [20, 38, -148, -122]]) { rect(YEL, 0.9, x0, x1, z0, z1, [2.2, 1.6]); rect("#00c", 0.35, x0 + 1, x1 - 1, z0 + 1, z1 - 1); line(WHITE, 0.3, [[x0 + 3, (z0 + z1) / 2], [x1 - 3, (z0 + z1) / 2]], [1.5, 1.5]); }
  // 井口警戒边、舰岛禁区
  const [wa, wb, wc, wd] = meta.well; rect(YEL, 1.0, wa - 1.9, wb + 1.9, wc - 1.9, wd + 1.4, [1.6, 1.6]); rect(RED, 0.3, wa - 3.4, wb + 3.4, wc - 3.4, wd + 3); rect(RED, 0.3, -21, 32, -76, -17, [2.4, 1.6]);
  // 弹射区
  meta.cat.x.forEach((x, i) => { const [a, b] = meta.cat.z; for (const o of [-4.6, 4.6]) line(WHITE, 0.34, [[x + o, a + 6], [x + o, b]], [5, 3]); text(WHITE, String(4 - i), x + 6.9 * (i % 2 ? -1 : 1), a + 12, 5); rect(YEL, 0.5, x - 6.2, x + 6.2, a - 5.6, a + 4.6); for (let k = 0; k < 5; k++) line(YEL, 0.35, [[x - 5 + k * 2.5, a - 5.6], [x - 3.6 + k * 2.5, a - 3.8]]); line("#006", 3.2, [[x, a - 8], [x, b]]); line("#005", 7, [[x, a - 13], [x, a + 8]]); });
  for (const x of [-49, 41]) { line(WHITE, 0.4, [[x, 84], [x, 158]], [3.4, 3.4]); line(RED, 0.4, [[x - 17.5, 80], [x - 17.5, 158]], [2, 2]); line(RED, 0.4, [[x + 17.5, 80], [x + 17.5, 158]], [2, 2]); line(YEL, 0.5, [[x - 21, 157], [x + 21, 157]]); }
  text(WHITE, "长 明", -51, -132, 17); text(WHITE, "长明", 2, -146, 8);
  // 污渍：系留点、轮胎印、焊缝、油斑
  g.fillStyle = "#00b"; for (let z = -154; z < 164; z += 4.2) for (let x = -74; x < 88; x += 4.2) { const [px, py] = P(x, z); g.fillRect(px - 0.7, py - 0.7, 1.5, 1.5); }
  for (let i = 0; i < 130; i++) { const t0 = R() * 0.8, o = (R() + R() - 1) * 9; line(`rgba(0,0,255,${0.05 + R() * 0.15})`, 0.3 + R() * 0.7, [at(t0, o), at(Math.min(1, t0 + 0.08 + R() * 0.25), o + (R() - 0.5) * 2)]); }
  for (let i = 0; i < 90; i++) { const x = -72 + R() * 40, z = -150 + R() * 180; line(`rgba(0,0,255,${0.05 + R() * 0.12})`, 0.4, [[x, z], [x + (R() - 0.5) * 9, z + 8 + R() * 30]]); }
  for (let i = 0; i < 70; i++) { const [px, py] = P(-74 + R() * 160, -154 + R() * 310), r = (0.6 + R() * 3) * S, q = g.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, `rgba(0,0,255,${0.2 + R() * 0.35})`); q.addColorStop(1, "rgba(0,0,255,0)"); g.fillStyle = q; g.fillRect(px - r, py - r, r * 2, r * 2); }
  // 舷侧船名（着色器按 z、y 取）
  g.globalCompositeOperation = "source-over"; g.fillStyle = "#000"; const [nx, ny] = P(NAME.x - NAME.h / 2, NAME.z - NAME.w / 2 + 40); g.fillRect(nx, ny, NAME.w * sx, NAME.h * sy); g.fillStyle = WHITE; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `900 ${NAME.h * 0.86 * sy}px "Noto Sans SC","PingFang SC","Microsoft YaHei","WenQuanYi Zen Hei",sans-serif`; g.fillText("长明", nx + (NAME.w * sx) / 2, ny + (NAME.h * sy) / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = an; return t;
}

function hullMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 1 }); m.name = "carrier";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
      attribute vec4 aC, aS; attribute vec2 aM; varying vec4 vC, vS; varying vec2 vM; varying vec3 vOp, vOn;`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vC = aC; vS = aS; vM = aM; vOp = position; vOn = normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec4 vC, vS; varying vec2 vM; varying vec3 vOp, vOn; uniform sampler2D tMask, tPan, tNor, tNz, tDeck; uniform float uK, uT; uniform vec4 uCat, uBell[4]; uniform vec2 uCatZ; uniform vec4 uName; uniform mat3 normalMatrix;
      float cls_, big_, ao_, li_, rust_, wear_; vec3 emi_; vec3 T_, B_, tn_;`)
      .replace("#include <map_fragment>", `
      cls_ = floor(vC.a * 255.0 + 0.5); big_ = step(-0.5, vM.x);
      vec3 mk = texture2D(tMask, max(vM, vec2(0.0))).rgb; ao_ = mix(vS.z, mk.r, big_); li_ = mix(vS.w, mk.b, big_); li_ *= li_; wear_ = mk.g * big_;
      vec3 base = pow(max(vC.rgb, vec3(0.0)), vec3(2.2));
      vec3 an = abs(vOn); float ax = an.x > an.y && an.x > an.z ? 0.0 : an.y > an.z ? 1.0 : 2.0;
      vec2 q; vec3 px = dFdx(vOp), py = dFdy(vOp); vec2 gx, gy;
      if (ax < 0.5) { q = vOp.zy; gx = px.zy; gy = py.zy; T_ = vec3(0.0, 0.0, 1.0); B_ = vec3(0.0, 1.0, 0.0); } else if (ax < 1.5) { q = vOp.xz; gx = px.xz; gy = py.xz; T_ = vec3(1.0, 0.0, 0.0); B_ = vec3(0.0, 0.0, 1.0); } else { q = vOp.xy; gx = px.xy; gy = py.xy; T_ = vec3(1.0, 0.0, 0.0); B_ = vec3(0.0, 1.0, 0.0); }
      float hull = 1.0 - step(0.5, abs(cls_ - 1.0)), deck = 1.0 - step(0.5, abs(cls_ - 2.0)), metal = 1.0 - step(0.5, abs(cls_ - 3.0)), glass = 1.0 - step(0.5, abs(cls_ - 4.0)), eng = 1.0 - step(0.5, abs(cls_ - 5.0)), up = step(0.5, ax) * step(ax, 1.5);
      float sc = hull > 0.5 ? 1.0 / 34.0 : deck > 0.5 ? 1.0 / 44.0 : cls_ > 5.5 ? 1.0 / 9.0 : 1.0 / 15.0;
      float pan = textureGrad(tPan, q * sc, gx * sc, gy * sc).r; tn_ = textureGrad(tNor, q * sc, gx * sc, gy * sc).xyz * 2.0 - 1.0;
      vec4 n1 = textureGrad(tNz, q * 0.0105, gx * 0.0105, gy * 0.0105), n2 = textureGrad(tNz, q * 0.071 + 0.37 + n1.ab * 0.55, gx * 0.071, gy * 0.071);     // 用大尺度噪声扭一下坐标，看不出重复
      vec2 kS = vec2(0.085, 0.0065); vec4 st = textureGrad(tNz, q * kS + 0.13, gx * kS, gy * kS);   // 竖向流痕
      float grime = mix(st.r * 0.62 + n1.g * 0.38, n1.g * 0.6 + n2.r * 0.4, up);
      base *= mix(1.0, 0.45 + 0.78 * pan, (hull > 0.5 ? 0.75 : deck > 0.5 ? 0.22 : up > 0.5 ? 0.38 : 0.45) * (1.0 - glass)) * (0.80 + 0.42 * n1.r);
      vec4 n3 = textureGrad(tNz, q * 0.33 + 0.71 + n2.rg * 0.4, gx * 0.33, gy * 0.33); vec2 kF = vec2(0.34, 0.021); float run = textureGrad(tNz, q * kF + 0.5, gx * kF, gy * kF).g; float clean = step(5.5, cls_);
      float seed = n1.b * 0.34 + n2.b * 0.33 + n3.b * 0.33 + (1.0 - ao_) * 0.05;                                      // 三个尺度叠起来：斑点碎，不成片
      rust_ = smoothstep(0.60, 0.72, seed) * 0.45; rust_ = max(rust_, (1.0 - up) * smoothstep(0.55, 0.76, run * 0.66 + n1.g * 0.34) * 0.6); rust_ *= (1.0 - glass) * (1.0 - 0.80 * deck) * (1.0 - 0.45 * up) * (1.0 - 0.7 * metal) * (1.0 - clean) * (0.55 + 0.6 * n3.g);
      base *= 1.0 - 0.34 * (1.0 - up) * (1.0 - clean) * smoothstep(0.45, 0.72, st.g * 0.6 + run * 0.4);              // 雨水留下的黑灰流痕
      emi_ = vec3(0.0); float paint = 0.0;
      if (hull > 0.5) {
        float side = step(0.35, an.x), y = vOp.y + (n2.r - 0.5) * 0.7, z = vOp.z;
        float red = (1.0 - smoothstep(-29.7, -29.0, y)); base = mix(base, vec3(0.092, 0.021, 0.014) * (0.55 + 0.75 * n1.r) * (0.6 + 0.6 * pan), red * 0.92);          // 旧船底漆
        float sea = smoothstep(-30.6, -29.2, y) * (1.0 - smoothstep(-28.6, -26.2, y)); base = mix(base, vec3(0.115, 0.120, 0.095) * (0.5 + n2.g), sea * 0.6 * smoothstep(0.35, 0.6, n2.b + 0.1)); // 四十年的水线
        float y0 = z > 104.0 ? -26.0 : z > 90.0 ? mix(-13.2, -26.0, (z - 90.0) / 14.0) : z > -52.0 ? -13.2 : z > -66.0 ? mix(-24.5, -13.2, (z + 66.0) / 14.0) : -24.5;
        float w = (z > 88.0 && z < 106.0) || (z < -50.0 && z > -68.0) ? 2.3 : 0.62; paint = side * (1.0 - smoothstep(w - 0.12, w + 0.12, abs(vOp.y - y0))) * smoothstep(0.30, 0.44, n2.b * 0.55 + pan * 0.35 + 0.04); base = mix(base, vec3(0.42, 0.135, 0.024) * (0.65 + 0.6 * n1.r), paint * 0.9);
        vec2 nq = (vec2(z, vOp.y) - uName.xy) / uName.zw; nq.x *= sign(-vOn.x); if (side > 0.5 && abs(nq.x) < 0.5 && abs(nq.y) < 0.5) { vec2 nu = vec2(${(NAME.z + 40).toFixed(1)} - ${Z0.toFixed(1)} + nq.x * ${NAME.w.toFixed(1)}, ${NAME.x.toFixed(1)} - (${X0.toFixed(1)}) - nq.y * ${NAME.h.toFixed(1)}) / vec2(${LZ.toFixed(1)}, ${LX.toFixed(1)}); base = mix(base, vec3(0.52, 0.53, 0.50), texture2D(tDeck, nu).r * smoothstep(0.26, 0.48, n2.b * 0.5 + pan * 0.4) * 0.85); }
      }
      if (deck > 0.5 && up > 0.5) {
        vec3 d = texture2D(tDeck, vec2((vOp.z - ${Z0.toFixed(1)}) / ${LZ.toFixed(1)}, (vOp.x - ${X0.toFixed(1)}) / ${LX.toFixed(1)})).rgb; { float mp = max(length(gx), length(gy)) * 6.0; d.rg = mix(smoothstep(vec2(0.28), vec2(0.72), d.rg), d.rg, smoothstep(0.4, 1.2, mp)); } float chip = smoothstep(0.22, 0.52, n2.b * 0.6 + pan * 0.3 + n2.r * 0.1) * 0.86;
        base *= (1.0 - 0.62 * d.b) * (0.84 + 0.36 * n2.g); base = mix(base, vec3(0.115, 0.080, 0.055), smoothstep(0.56, 0.78, n1.g * 0.6 + n2.a * 0.4) * 0.5);
        float w = d.r * (1.0 - d.g), ye = d.g * (1.0 - d.r), re = d.r * d.g; base = mix(base, vec3(0.60, 0.60, 0.56), w * chip); base = mix(base, vec3(0.52, 0.31, 0.035), ye * chip); base = mix(base, vec3(0.36, 0.035, 0.022), re * chip); paint = max(w, max(ye, re));
        if (vOp.z > uCatZ.x - 14.0) { vec4 e = abs(vec4(vOp.x) - uCat); float dx = min(min(e.x, e.y), min(e.z, e.w)); float zf = smoothstep(uCatZ.x - 5.0, uCatZ.x + 4.0, vOp.z) * (1.0 - smoothstep(uCatZ.y - 3.0, uCatZ.y + 5.0, vOp.z)); emi_ += base * vec3(0.30, 1.5, 3.0) * zf * exp(-dx * 0.70) * 1.1; }   // 弹射轨把两侧甲板照蓝
      }
      base = mix(base, vec3(0.105, 0.037, 0.015) * (0.45 + n2.r), clamp(rust_ * (1.0 - 0.5 * paint), 0.0, 1.0));
      base = mix(base, base * 1.35 + 0.055, clamp(wear_ * smoothstep(0.35, 0.62, n2.a) * 0.9, 0.0, 1.0));
      if (metal > 0.5 && vOp.z < -140.0) for (int i = 0; i < 4; i++) { vec2 r = vOp.xy - uBell[i].xy; float l = length(r); if (l < uBell[i].z + 0.6) { float dep = clamp((uBell[i].w - vOp.z) / (uBell[i].z * 1.1), 0.0, 1.0); base = mix(base, mix(vec3(0.10, 0.12, 0.22), vec3(0.26, 0.15, 0.08), dep), 0.55); if (dot(r, vOn.xy) < 0.0) emi_ += vec3(0.35, 1.0, 1.9) * uK * (1.0 - dep) * (1.0 - dep) * 0.75 + vec3(0.02, 0.012, 0.006); } }
      base *= mix(vec3(0.60, 0.63, 0.68), vec3(1.0), smoothstep(0.0, 0.8, ao_)); emi_ += base * vec3(1.0, 0.66, 0.36) * li_ * 5.0;
      diffuseColor.rgb = base;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vS.y + (n2.g - 0.5) * 0.22 + rust_ * 0.35 - wear_ * 0.1, cls_ > 5.5 ? 0.62 : 0.05, 1.0);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vS.x * (1.0 - clamp(rust_, 0.0, 1.0) * 0.85) * (1.0 - paint * 0.7) * (cls_ > 5.5 ? 0.4 : 1.0);")
      .replace("#include <normal_fragment_maps>", `
      #ifndef USE_INSTANCING
      if (glass < 0.5) { vec3 nn_ = normal + (normalMatrix * (T_ * tn_.x + B_ * tn_.y)) * mix(0.9, 0.55, deck); if (dot(nn_, nn_) > 1e-4) normal = normalize(nn_); }
      #endif`)
      // 没有整舰阴影：井里、檐下的直射光按烘焙的遮蔽压暗
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n { float k = smoothstep(0.02, 0.42, ao_); reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k; reflectedLight.indirectDiffuse *= 0.15 + 0.85 * ao_; reflectedLight.indirectSpecular *= smoothstep(0.05, 0.9, ao_); }")
      .replace("#include <opaque_fragment>", "outgoingLight += emi_;\n#include <opaque_fragment>");
  };
  return m;
}

export async function loadCarrier({ base = "assets/space/", tier = {}, onProgress } = {}) {
  const tick = (n) => onProgress && onProgress(n), low = tier.name === "low", an = tier.aniso || 4, up = base.replace(/[^/]+\/$/, "");
  const get = (u, k) => fetch(base + u).then((r) => { if (!r.ok) throw new Error("航母模型没有载入：" + u); return r[k](); }).then((x) => { tick(u); return x; });
  const [meta, buf, mask, pan, nor] = await Promise.all([get("carrier.json", "json"), get("carrier.bin", "arrayBuffer"), loadTex(base + "carrier_mask.webp", { an }), loadTex(up + "level/panel.webp", { rep: true, an }), loadTex(up + "tex/metal_plate_02_nor.jpg", { rep: true, an })]); tick("tex"); mask.flipY = false; mask.needsUpdate = true;

  const geo = (k) => {
    const g = meta.geo[k], n = g.nv, s = g.sc / 32767, P = new Int16Array(buf, g.pos, n * 3), N = new Int8Array(buf, g.nor, n * 3), U = new Uint16Array(buf, g.uv, g.nb * 2), D = new Uint8Array(buf, g.dat, n * 3);
    const p = new Float32Array(n * 3), nn = new Int8Array(n * 4), m = new Float32Array(n * 2).fill(-1), c = new Uint8Array(n * 4), q = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 3; j++) { p[i * 3 + j] = P[i * 3 + j] * s; nn[i * 4 + j] = N[i * 3 + j]; }
      const [hex, me, ro, cl] = meta.palette[D[i * 3]]; c.set([hex >> 16, (hex >> 8) & 255, hex & 255, cl], i * 4); q.set([me * 255, ro * 255, D[i * 3 + 1], D[i * 3 + 2]], i * 4);
      if (i < g.nb) { m[i * 2] = U[i * 2] / 65535; m[i * 2 + 1] = 1 - U[i * 2 + 1] / 65535; }
    }
    const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.BufferAttribute(p, 3)); G.setAttribute("normal", new THREE.BufferAttribute(nn, 4, true)); G.setAttribute("aM", new THREE.BufferAttribute(m, 2)); G.setAttribute("aC", new THREE.BufferAttribute(c, 4, true)); G.setAttribute("aS", new THREE.BufferAttribute(q, 4, true));
    G.setIndex(new THREE.BufferAttribute(g.i32 ? new Uint32Array(buf, g.idx, g.ni) : new Uint16Array(buf, g.idx, g.ni), 1)); G.computeBoundingSphere(); return G;
  };
  const bells = meta.thr.slice().sort((a, b) => b[4] - a[4]).slice(0, 4), uK = { value: 0.6 }, uT = { value: 0 };
  const U = { tMask: { value: mask }, tPan: { value: pan }, tNor: { value: nor }, tNz: { value: noiseTex() }, tDeck: { value: deckTex(meta, low ? 1024 : 2048, an) }, uK, uT, uCat: { value: new THREE.Vector4(...meta.cat.x) }, uCatZ: { value: new THREE.Vector2(...meta.cat.z) }, uName: { value: new THREE.Vector4(130, -19.4, 20, 8.0) }, uBell: { value: bells.map((b) => new THREE.Vector4(b[0], b[1], b[4], b[2])) } };
  const mat = hullMaterial(U), group = new THREE.Group(), near = new THREE.Group(), fine = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V(), P = new V(), Y = new V(0, 1, 0); group.name = "长明号"; near.add(fine); group.add(near);
  const solid = (m, p) => { m.receiveShadow = true; m.castShadow = false; p.add(m); return m; };
  const many = (g, m, n, f, p) => { const o = new THREE.InstancedMesh(g, m, n); for (let i = 0; i < n; i++) o.setMatrixAt(i, f(i)); o.computeBoundingSphere(); p.add(o); return o; };
  const f32 = ([n, off], k) => new Float32Array(buf, off, n * k);
  solid(new THREE.Mesh(geo("body"), mat), near); const lo = solid(new THREE.Mesh(geo("lo"), mat), group); lo.visible = false;
  const inst = {}; for (const k of ["turret", "crane", "jet", "tilt"]) (inst[k] = many(geo(k), mat, meta.inst[k].length, (i) => { const [x, y, z, a, s] = meta.inst[k][i]; return M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, a), S.setScalar(s)); }, near)).receiveShadow = true;
  { const a = f32(meta.inst.raft, 4); many(geo("raft"), mat, a.length / 4, (i) => M.compose(P.fromArray(a, i * 4), Q.setFromAxisAngle(Y, a[i * 4 + 3]), S.setScalar(1)), fine); }
  const spin = many(geo("radar"), mat, meta.radar.length, () => M.identity(), near); spin.frustumCulled = false; spin.name = "radar"; inst.turret.name = "turret"; // 会转的零件，碰撞体要跟着转
  // 栏杆：一根立柱三道横杆，三棱柱
  { const p = [], n = [], bar = (a, b, r) => { const d = b.clone().sub(a).normalize(), u = new V(0, 0, 1), w = d.clone().cross(u), c = [0, 1, 2].map((i) => u.clone().multiplyScalar(Math.cos(i * 2.0944)).addScaledVector(w, Math.sin(i * 2.0944))); for (let i = 0; i < 3; i++) { const e = c[i], f = c[(i + 1) % 3], q = [[a, e], [b, e], [b, f], [a, e], [b, f], [a, f]]; for (const [o, k] of q) { p.push(o.x + k.x * r, o.y + k.y * r, o.z + k.z * r); n.push(k.x, k.y, k.z); } } };
    bar(new V(0, 0, 0), new V(0, 1.25, 0), 0.055); for (const h of [0.45, 0.85, 1.25]) bar(new V(0, h, 0), new V(1, h, 0), 0.055);
    const g = new THREE.BufferGeometry(), c = p.length / 3; g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.computeBoundingSphere(); g.setAttribute("aM", new THREE.Float32BufferAttribute(new Float32Array(c * 2).fill(-1), 2)); const C = new Uint8Array(c * 4), q = new Uint8Array(c * 4); for (let i = 0; i < c; i++) { C.set([0x8a, 0x8e, 0x90, 0], i * 4); q.set([60, 150, 235, 0], i * 4); } g.setAttribute("aC", new THREE.BufferAttribute(C, 4, true)); g.setAttribute("aS", new THREE.BufferAttribute(q, 4, true));
    const a = f32(meta.inst.rail, 8); many(g, mat, a.length / 8, (i) => M.compose(P.fromArray(a, i * 8), Q.fromArray(a, i * 8 + 3), S.set(a[i * 8 + 7], 1, 1)), fine); }

  // 灯：窗、舷灯、弹射轨全在一次绘制里
  const gl = f32(meta.inst.glow, 13), gn = gl.length / 13, gc = new Float32Array(gn * 4), gp = new Float32Array(gn), gg = new THREE.BoxGeometry(1, 1, 1); gg.deleteAttribute("uv");
  const gmat = new THREE.ShaderMaterial({ uniforms: { uT, uK, uZ: U.uCatZ }, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3,
    vertexShader: `attribute vec4 aG; attribute float aP; uniform float uT; uniform vec2 uZ; varying vec3 vC; varying float vZ, vF;
      void main(){ vec4 p = instanceMatrix * vec4(position, 1.0); float k = 1.0; vF = aG.a; vZ = (p.z - uZ.x) / (uZ.y - uZ.x);
        if (aG.a > 0.5 && aG.a < 1.5) { float s = max(0.0, sin((uT * 0.75 + aP) * 6.28318)); k = 0.10 + 1.15 * smoothstep(0.75, 0.95, s); }
        else if (aG.a > 1.5 && aG.a < 2.5) { float f = fract(aP * 1.4 - uT * 0.85); k = 0.22 + 0.95 * smoothstep(0.55, 1.0, f); }
        else if (aG.a > 2.5 && aG.a < 3.5) k = 0.55 + 0.45 * step(0.12, fract(sin(floor(uT * 0.23 + aP * 7.0) * 12.9898 + aP * 78.233) * 43758.5453));
        vC = aG.rgb * k; gl_Position = projectionMatrix * modelViewMatrix * p; }`,
    fragmentShader: "varying vec3 vC; varying float vZ, vF; uniform float uT; void main(){ vec3 c = vC; if (vF > 3.5) c *= 0.55 + 0.5 * smoothstep(0.4, 1.0, fract(vZ * 1.4 - uT * 0.85)); gl_FragColor = vec4(c, 1.0); }" });
  for (let i = 0; i < gn; i++) { const o = i * 13; gc.set([...meta.glowCol[gl[o + 10]], gl[o + 11]], i * 4); gp[i] = gl[o + 12]; } gg.setAttribute("aG", new THREE.InstancedBufferAttribute(gc, 4)); gg.setAttribute("aP", new THREE.InstancedBufferAttribute(gp, 1));
  const glow = many(gg, gmat, gn, (i) => M.compose(P.fromArray(gl, i * 13), Q.fromArray(gl, i * 13 + 3), S.fromArray(gl, i * 13 + 7)), group);

  // 推进器：喷口里的亮盘 + 一小截半透明的焰
  const tp = [], tn = [], tu = [], ti = []; { const n = 24; tp.push(0, 0, 0); tn.push(0, 0, -1); tu.push(0, 0); for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283185; tp.push(Math.cos(a), Math.sin(a), 0); tn.push(0, 0, -1); tu.push(1, 0); if (i < n) ti.push(0, i + 2, i + 1); } const b = tp.length / 3; for (let j = 0; j <= 4; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283185, r = 1.42 - j * 0.24; tp.push(Math.cos(a) * r, Math.sin(a) * r, -0.9 - j * 0.9); tn.push(Math.cos(a), Math.sin(a), 0); tu.push(j / 4, 1); if (i < n && j < 4) { const q = b + j * (n + 1) + i; ti.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } } }
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute("normal", new THREE.Float32BufferAttribute(tn, 3)); tg.setAttribute("uv", new THREE.Float32BufferAttribute(tu, 2)); tg.setIndex(ti);
  const tm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT, uK }, vertexShader: "varying vec2 vU; varying float vF; void main(){ vU = uv; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vec3 n = mat3(modelViewMatrix) * mat3(instanceMatrix) * normal; float l = max(length(n) * length(p.xyz), 1e-4); vF = abs(dot(n, p.xyz)) / l; gl_Position = projectionMatrix * p; }",
    fragmentShader: `varying vec2 vU; varying float vF; uniform float uT, uK; void main(){ vec3 c; if (vU.y < 0.5) { float r = clamp(vU.x, 0.0, 1.0); float e = 1.0 - r * r; c = mix(vec3(0.05, 0.42, 1.3), vec3(0.9, 1.7, 2.6), e * e) * (0.10 + 1.15 * e * e) * (0.2 + 1.1 * uK); } else { float a = clamp(1.0 - vU.x, 0.0, 1.0); c = vec3(0.10, 0.48, 1.05) * a * a * vF * vF * uK * (0.92 + 0.08 * sin(uT * 31.0 + vU.x * 9.0)) * 0.85; } gl_FragColor = vec4(c, 1.0); }` });
  many(tg, tm, meta.thr.length, (i) => { const [x, y, z, r] = meta.thr[i]; return M.compose(P.set(x, y, z - 0.25), Q.identity(), S.setScalar(r)); }, group).renderOrder = 5;

  const inv = new THREE.Matrix4(), c = new V(); let far = false;
  function update(t, camera, k = 0.5) {
    uT.value = t % 3600; uK.value += (Math.max(0, Math.min(1, k)) - uK.value) * 0.08;
    if (camera) {
      camera.getWorldPosition(c).applyMatrix4(inv.copy(group.matrixWorld).invert()); const d = c.length(); far = d > (far ? NEAR : FAR) * (low ? 0.34 : 1); near.visible = !far; lo.visible = far;
      const dx = Math.max(0, Math.abs(c.x) - 85), dy = Math.max(0, Math.abs(c.y) - 40), dz = Math.max(0, Math.abs(c.z) - 170); fine.visible = Math.hypot(dx, dy, dz) < (low ? FINE * 0.6 : FINE);
    }
    { meta.radar.forEach(([x, y, z, s, w], i) => spin.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, t * 0.55 * w), S.setScalar(s)))); spin.instanceMatrix.needsUpdate = true; }
  }
  /** 第 i 座炮塔转向世界坐标 p（只转水平方向，每次转一点） */
  const aimA = {}; function aim(i, p) { if (far) return; const [x, y, z, a, s] = meta.inst.turret[i]; let t = a; if (p) { c.copy(p).applyMatrix4(inv.copy(group.matrixWorld).invert()); t = Math.atan2(c.x - x, c.z - z); } const n = aimA[i] === undefined ? a : aimA[i]; let d = (t - n) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; if (Math.abs(d) < 0.002) return; aimA[i] = n + d * 0.12; inst.turret.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, aimA[i]), S.setScalar(s))); inst.turret.instanceMatrix.needsUpdate = true; }
  return { group, update, aim, boxes: meta.boxes, anchors: meta.anchors, meta };
}
