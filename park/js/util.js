/*
 * 万象乐园 · 工具
 * - Batcher：把成百上千个静态小零件按「材质 + 区块」合并成少量网格（手机上 draw call 少才流畅）
 * - Kit：带坐标系的积木工具，所有建筑都用它在本地坐标里搭（+z 朝向入口前方）
 * - 画布贴图（招牌文字）、发光材质（夜里窗户 / 霓虹 / 路灯变亮）
 */
import * as THREE from "three";

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** 可复现的随机数（布局每次都一样） */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 角度 a（从 +z 方向起算）与半径 → 世界坐标 xz */
export const polar = (aDeg, r) => [Math.sin(aDeg * DEG) * r, Math.cos(aDeg * DEG) * r];

export const FONT_SERIF = '"Noto Serif SC","Songti SC","STSong","SimSun","Source Han Serif SC","WenQuanYi Zen Hei",serif';
export const FONT_SANS = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Source Han Sans SC","WenQuanYi Zen Hei",sans-serif';

/* ---------- 单位几何体（底部在 y=0，便于摆放；靠矩阵缩放） ---------- */
export const U = {
  box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  cyl: (seg = 12) => cache(`cyl${seg}`, () => new THREE.CylinderGeometry(0.5, 0.5, 1, seg).translate(0, 0.5, 0)),
  cone: (seg = 12) => cache(`cone${seg}`, () => new THREE.ConeGeometry(0.5, 1, seg).translate(0, 0.5, 0)),
  sphere: (w = 14, h = 10) => cache(`sph${w}_${h}`, () => new THREE.SphereGeometry(0.5, w, h)),
  ico: (d = 0) => cache(`ico${d}`, () => new THREE.IcosahedronGeometry(0.5, d)),
  plane: new THREE.PlaneGeometry(1, 1),
};
const geoCache = new Map();
function cache(k, f) { if (!geoCache.has(k)) geoCache.set(k, f()); return geoCache.get(k); }

/** 三角棱柱（坡屋顶 / 山墙）：底宽 1、高 1、深 1，底边中点在原点 */
export const prismGeo = (() => {
  const g = new THREE.BufferGeometry();
  const A = [-0.5, 0], B = [0.5, 0], C = [0, 1];
  const v = [];
  const tri = (p, q, r, z) => v.push(p[0], p[1], z, q[0], q[1], z, r[0], r[1], z);
  tri(A, B, C, 0.5); // 前
  tri(B, A, C, -0.5); // 后
  const quad = (p, q, z0, z1) => { v.push(p[0], p[1], z1, p[0], p[1], z0, q[0], q[1], z0, p[0], p[1], z1, q[0], q[1], z0, q[0], q[1], z1); };
  quad(B, C, 0.5, -0.5); quad(C, A, 0.5, -0.5); quad(A, B, 0.5, -0.5);
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
})();

/* ---------- 合并器 ---------- */
const _c = new THREE.Color();
const _v = new THREE.Vector3();
export class Batcher {
  constructor() { this.lists = new Map(); this.count = 0; }
  add(key, geo, matrix, color) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "color") g.deleteAttribute(k);
    if (matrix) g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    if (color != null || !g.attributes.color) {
      _c.set(color == null ? 0xffffff : color);
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
      g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    }
    g.computeBoundingBox();
    g.boundingBox.getCenter(_v);
    const k = `${key}|${chunkOf(_v.x, _v.z)}`;
    if (!this.lists.has(k)) this.lists.set(k, []);
    this.lists.get(k).push(g);
    this.count += n;
  }
  /** 合并成网格；mats[key] 必须存在 */
  build(mats, parent) {
    const out = [];
    for (const [k, list] of this.lists) {
      const key = k.split("|")[0];
      const mat = mats[key];
      let total = 0;
      for (const g of list) total += g.attributes.position.count;
      const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
      let o = 0;
      for (const g of list) {
        pos.set(g.attributes.position.array, o * 3);
        nor.set(g.attributes.normal.array, o * 3);
        col.set(g.attributes.color.array, o * 3);
        o += g.attributes.position.count;
        g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const sc = mat.userData.worldUV;
      if (sc) geo.setAttribute("uv", new THREE.BufferAttribute(triplanarUV(pos, nor, sc), 2));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = !!mat.userData.cast;
      mesh.receiveShadow = mat.userData.receive !== false;
      mesh.matrixAutoUpdate = false;
      mesh.name = k;
      parent.add(mesh);
      out.push(mesh);
    }
    this.lists.clear();
    return out;
  }
}
/** 按区块切分：湖心 / 环湖 10 个扇区 / 大道分段 —— 让视锥剔除起作用 */
function chunkOf(x, z) {
  if (z > 62 && Math.abs(x) < 34) return "b" + Math.floor(z / 28);
  const r = Math.hypot(x, z);
  if (r < 30) return "c";
  const a = (Math.atan2(x, z) + TAU) % TAU;
  return (r > 120 ? "far" : "s") + Math.floor(a / (TAU / 10));
}
function triplanarUV(pos, nor, sc) {
  const n = pos.length / 3, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const ax = Math.abs(nor[i * 3]), ay = Math.abs(nor[i * 3 + 1]), az = Math.abs(nor[i * 3 + 2]);
    if (ay >= ax && ay >= az) { uv[i * 2] = x * sc; uv[i * 2 + 1] = z * sc; }
    else if (ax >= az) { uv[i * 2] = z * sc; uv[i * 2 + 1] = y * sc; }
    else { uv[i * 2] = x * sc; uv[i * 2 + 1] = y * sc; }
  }
  return uv;
}

/* ---------- 积木工具 ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export class Kit {
  /**
   * @param ctx { batch, cols, signs:Group, redraws:[] }
   */
  constructor(ctx, m = new THREE.Matrix4(), yaw = 0) { this.ctx = ctx; this.m = m; this.yaw = yaw; }
  at(x, y, z, ry = 0, s = 1) {
    _q.setFromEuler(_e.set(0, ry, 0));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(s, s, s));
    return new Kit(this.ctx, this.m.clone().multiply(m), this.yaw + ry);
  }
  /** 局部点 → 世界坐标 */
  world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
  matrix(x, y, z, o = {}) {
    _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, o.order || "XYZ"));
    _m.compose(_p.set(x, y, z), _q, _s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
    return _m.premultiply(this.m);
  }
  put(geo, color, x = 0, y = 0, z = 0, o = {}) { this.ctx.batch.add(o.key || "std", geo, this.matrix(x, y, z, o), color); return this; }
  /** 盒子：y 为底面高度 */
  box(w, h, d, color, x = 0, y = 0, z = 0, o = {}) { return this.put(U.box, color, x, y, z, { ...o, sx: w, sy: h, sz: d }); }
  cyl(rTop, rBot, h, color, x = 0, y = 0, z = 0, o = {}) {
    const seg = o.seg || 12;
    const key = `cyl:${rTop / Math.max(rBot, 1e-6)}:${seg}:${o.open ? 1 : 0}:${o.theta0 || 0}:${o.theta || ""}`;
    const g = cache(key, () => new THREE.CylinderGeometry(rTop / Math.max(rBot, 1e-6) * 0.5, 0.5, 1, seg, 1, !!o.open, o.theta0 || 0, o.theta || TAU).translate(0, 0.5, 0));
    return this.put(g, color, x, y, z, { ...o, sx: rBot * 2 * (o.sxm || 1), sy: h, sz: rBot * 2 * (o.szm || 1) });
  }
  cone(r, h, color, x = 0, y = 0, z = 0, o = {}) { return this.put(U.cone(o.seg || 12), color, x, y, z, { ...o, sx: r * 2 * (o.sxm || 1), sy: h, sz: r * 2 * (o.szm || 1) }); }
  /** 球：y 为球心 */
  sphere(r, color, x = 0, y = 0, z = 0, o = {}) { return this.put(o.geo || U.sphere(o.w || 14, o.h || 10), color, x, y, z, { ...o, sx: r * 2 * (o.sxm || 1), sy: r * 2 * (o.sym || 1), sz: r * 2 * (o.szm || 1) }); }
  ico(r, color, x = 0, y = 0, z = 0, o = {}) { return this.put(U.ico(o.detail || 0), color, x, y, z, { key: "flat", ...o, sx: r * 2 * (o.sxm || 1), sy: r * 2 * (o.sym || 1), sz: r * 2 * (o.szm || 1) }); }
  prism(w, h, d, color, x = 0, y = 0, z = 0, o = {}) { return this.put(prismGeo, color, x, y, z, { ...o, sx: w, sy: h, sz: d }); }

  /* 碰撞体（只在 xz 平面） */
  colBox(w, d, x = 0, z = 0, ry = 0) {
    const c = this.world(x, 0, z), a = this.yaw + ry;
    this.ctx.cols.boxes.push({ x: c.x, z: c.z, hw: w / 2, hd: d / 2, c: Math.cos(a), s: Math.sin(a) });
    return this;
  }
  colCircle(r, x = 0, z = 0) { const c = this.world(x, 0, z); this.ctx.cols.circles.push({ x: c.x, z: c.z, r }); return this; }
  /** 可行走区域（例如伸进湖里的栈桥） */
  walkBox(w, d, x = 0, z = 0, ry = 0) {
    const c = this.world(x, 0, z), a = this.yaw + ry;
    this.ctx.cols.walk.push({ x: c.x, z: c.z, hw: w / 2, hd: d / 2, c: Math.cos(a), s: Math.sin(a) });
    return this;
  }

  /** 画布招牌：w×h 米的平面，draw(ctx, W, H) 画内容 */
  sign(w, h, draw, x = 0, y = 0, z = 0, o = {}) {
    const px = o.px || 512;
    const W = px, H = Math.max(32, nextPow2(Math.round(px * h / w)));
    const ct = canvasTex(W, H, draw);
    const mat = new THREE.MeshBasicMaterial({ map: ct.tex, transparent: true, toneMapped: false, side: o.double ? THREE.DoubleSide : THREE.FrontSide, alphaTest: 0.02, fog: o.fog !== false });
    mat.userData.glow = o.glow ?? 1.25;
    const mesh = new THREE.Mesh(U.plane, mat);
    mesh.matrixAutoUpdate = false;
    _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0));
    mesh.matrix.compose(_p.set(x, y, z), _q, _s.set(w, h, 1)).premultiply(this.m);
    mesh.matrixWorldNeedsUpdate = true;
    mesh.renderOrder = 2;
    this.ctx.signs.add(mesh);
    this.ctx.redraws.push(ct.redraw);
    return mesh;
  }
}
const nextPow2 = (v) => Math.pow(2, Math.round(Math.log2(Math.max(1, v))));

export function canvasTex(W, H, draw) {
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");
  draw(ctx, W, H);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, cv, ctx, redraw() { ctx.clearRect(0, 0, W, H); draw(ctx, W, H); tex.needsUpdate = true; } };
}

/** 圆角矩形路径 */
export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** 标准招牌：底板 + 大字 + 小字 */
export function drawSign(ctx, W, H, { bg = "#1b2230", fg = "#fff", accent = "#e3b866", title, sub, font = FONT_SERIF, border = true, radius = 0.18, glow = 0, titleSize = 0.5, subSize = 0.17 }) {
  const r = H * radius;
  if (bg) { rr(ctx, 4, 4, W - 8, H - 8, r); ctx.fillStyle = bg; ctx.fill(); }
  if (border) { rr(ctx, H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12, r * 0.75); ctx.lineWidth = Math.max(3, H * 0.025); ctx.strokeStyle = accent; ctx.stroke(); }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const ty = sub ? H * 0.43 : H * 0.52;
  ctx.font = `900 ${Math.round(H * titleSize)}px ${font}`;
  fitText(ctx, title, W * 0.86);
  if (glow) { ctx.shadowColor = accent; ctx.shadowBlur = glow; }
  ctx.fillStyle = fg;
  ctx.fillText(title, W / 2, ty);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.font = `600 ${Math.round(H * subSize)}px ${font}`;
    fitText(ctx, sub, W * 0.8);
    ctx.fillStyle = accent;
    ctx.fillText(sub, W / 2, H * 0.78);
  }
}
export function fitText(ctx, text, maxW) {
  const m = ctx.measureText(text).width;
  if (m > maxW) { const size = parseFloat(ctx.font.match(/(\d+(\.\d+)?)px/)[1]); ctx.font = ctx.font.replace(/\d+(\.\d+)?px/, `${Math.floor(size * maxW / m)}px`); }
}

/**
 * 发光材质：白天显示 dayColor（如暗色玻璃），夜里显示顶点色 × gain（窗户亮灯 / 霓虹）。
 * 不受光照影响，雾效照常。
 */
export function glowMaterial({ day = null, dayMix = 0, dayGain = 1, nightGain = 2 } = {}) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true });
  const u = {
    uNight: { value: 0 },
    uDayGain: { value: dayGain },
    uNightGain: { value: nightGain },
    uDay: { value: new THREE.Color(day || "#000") },
    uDayMix: { value: day ? dayMix : 0 },
  };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", "uniform float uNight, uDayGain, uNightGain, uDayMix; uniform vec3 uDay;\nvoid main() {")
      .replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb = mix(mix(diffuseColor.rgb * uDayGain, uDay, uDayMix), diffuseColor.rgb * uNightGain, uNight);");
  };
  m.customProgramCacheKey = () => "wxglow";
  return m;
}

/**
 * 摆动的布 / 旗：MeshLambert + 顶点位移。几何体须是 x∈[0,1] 的平面（旗：左边固定；布条：上边固定）。
 */
export function wavyMaterial({ mode = "flag", amp = 0.25, speed = 4 } = {}) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const u = { uTime: { value: 0 } };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("void main() {", "uniform float uTime;\nvoid main() {")
      .replace("#include <begin_vertex>", mode === "flag"
        ? `#include <begin_vertex>
  float ph = 0.0;
  #ifdef USE_INSTANCING
  ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.21;
  #endif
  float f = clamp(position.x, 0.0, 1.0);
  transformed.z += sin(f * 5.0 - uTime * ${speed.toFixed(2)} + ph) * ${amp.toFixed(3)} * f;
  transformed.y += sin(f * 3.0 - uTime * ${(speed * 0.7).toFixed(2)} + ph) * ${(amp * 0.3).toFixed(3)} * f;`
        : `#include <begin_vertex>
  float ph = 0.0;
  #ifdef USE_INSTANCING
  ph = instanceMatrix[3].x * 0.53 + instanceMatrix[3].z * 0.29;
  #endif
  float f = clamp(-position.y, 0.0, 1.0);
  transformed.z += sin(uTime * ${speed.toFixed(2)} + ph + f * 2.0) * ${amp.toFixed(3)} * f * f;
  transformed.x += sin(uTime * ${(speed * 0.6).toFixed(2)} + ph * 1.7) * ${(amp * 0.4).toFixed(3)} * f;`);
  };
  m.onBeforeCompile = ((prev) => (sh) => {
    prev(sh);
    sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.38;");
  })(m.onBeforeCompile);
  m.customProgramCacheKey = () => "wxwavy" + mode;
  return m;
}

/** 径向光斑贴图（路灯地面光晕、烟花） */
export function radialTexture(size = 64, stops = [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]) {
  const { tex } = canvasTex(size, size, (ctx) => {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [o, c] of stops) g.addColorStop(o, c);
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  });
  return tex;
}
