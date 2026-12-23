/* 展厅的灯光：进门时把所有灯（射灯、天窗、灯箱、环境光、遮挡）算成每面墙的光照图和每个顶点的亮度，之后每帧不再计算。
 * 单位：亮度 1 = 物体本来的颜色。 */
import * as THREE from "three";
const sm = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
export const rgb = (c, k = 1) => { const q = new THREE.Color(c); return [q.r * k, q.g * k, q.b * k]; };

export class Lights {
  constructor({ up = [0.1, 0.1, 0.1], down = [0.08, 0.07, 0.06], ao = 0.55, H = 5, spill = 0.34 } = {}) { Object.assign(this, { up, down, ao, H, spill }); this.spots = []; this.items = []; this.areas = []; this.boxes = []; this.defs = []; }
  /** 射灯：从 p 照向 t，target 是照到 t 处的亮度 */
  spot(p, t, target, col, deg = 24, soft = 0.55, rect = null, facing = null) {
    const d = [t[0] - p[0], t[1] - p[1], t[2] - p[2]], L = Math.hypot(...d); d[0] /= L; d[1] /= L; d[2] /= L;
    const cs = facing ? Math.max(0.2, -(d[0] * facing[0] + d[1] * facing[1] + d[2] * facing[2])) : 1;
    if (target > 0) this.defs.push({ k: "spot", p, t, I: (target * L * L) / cs, c: rgb(col), deg, soft, it: !!rect });
    (rect ? this.items : this.spots).push({ p, d, I: (target * L * L) / cs, c: rgb(col), c0: Math.cos((deg * Math.PI) / 180), c1: Math.cos((deg * soft * Math.PI) / 180), r2: (L * 3.4) ** 2, rect, cw: rect ? Math.cos((Math.min(74, deg * 2.7) * Math.PI) / 180) : 2 }); return this;
  }
  /** 面光源：中心 o，两条半边向量 a、b，朝向 n，辐射强度 e（颜色数组） */
  area(o, a, b, n, e, na = 6, nb = 2) {
    this.defs.push({ k: "area", o, a, b, n, e }); const A = 4 * Math.hypot(...a) * Math.hypot(...b) / (na * nb) / Math.PI;
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const s = ((i + 0.5) / na) * 2 - 1, t = ((j + 0.5) / nb) * 2 - 1; this.areas.push([o[0] + a[0] * s + b[0] * t, o[1] + a[1] * s + b[1] * t, o[2] + a[2] * s + b[2] * t, n[0], n[1], n[2], e[0] * A, e[1] * A, e[2] * A, A]); }
    return this;
  }
  /** 点光：I 为 1 米处的亮度，r 为灯泡半径 */
  point(p, I, col, r = 0.05) { this.defs.push({ k: "point", p, I, c: rgb(col), r }); this.spots.push({ p, d: [0, -1, 0], I, c: rgb(col), c0: -3, c1: -2, r2: 64, rect: null, cw: 2 }); return this; }
  /** 太阳：d 为光线方向，只在离线烘焙时使用 */
  sun(d, e, col) { this.defs.push({ k: "sun", d, e, c: rgb(col) }); return this; }
  /** 地面接触阴影：落地物体 [x0, z0, x1, z1, 高, 强度] */
  box(...b) { this.boxes.push(b); return this; }
  irr(x, y, z, nx, ny, nz, out, opt) {
    const { up, down, H } = this; let k = ny * 0.5 + 0.5;
    // 环境光 + 墙角变暗
    let ao = (1 - this.ao * Math.exp(-Math.max(0, y) / 0.55) * (1 - Math.max(0, ny))) * (1 - this.ao * 0.8 * Math.exp(-Math.max(0, H - y) / 0.6)); if (opt && opt.edge) ao *= opt.edge;
    let r = (down[0] + (up[0] - down[0]) * k) * ao, g = (down[1] + (up[1] - down[1]) * k) * ao, b = (down[2] + (up[2] - down[2]) * k) * ao, ash = 1, dsh = 1;
    if (ny > 0.6 && y < 0.1) for (const q of this.boxes) { const dx = Math.max(q[0] - x, 0, x - q[2]), dz = Math.max(q[1] - z, 0, z - q[3]), d = Math.hypot(dx, dz); const s = 1 - (q[5] ?? 0.75) * Math.exp(-d / (0.12 + 0.35 * (q[4] ?? 0.5))); ash *= s; dsh *= 0.35 + 0.65 * s; }
    if (opt && opt.rects) for (const q of opt.rects) { const du = Math.max(Math.abs(opt.u - q.u) - q.w / 2, 0), dv = Math.max(Math.abs(opt.v - q.v) - q.h / 2, 0), d = Math.hypot(du, dv); if (d < 0.8) { ash *= 1 - 0.42 * Math.exp(-d / 0.09); const dv2 = Math.abs(opt.v + 0.07 - q.v) - q.h / 2, m = Math.max(du, dv2); dsh *= 1 - 0.5 * (1 - sm(-0.02, 0.16, m)); } }
    r *= ash; g *= ash; b *= ash;
    for (const a of this.areas) { const dx = a[0] - x, dy = a[1] - y, dz = a[2] - z, c = dx * nx + dy * ny + dz * nz; if (c <= 0) continue; const co = -(dx * a[3] + dy * a[4] + dz * a[5]); if (co <= 0) continue; const d2 = dx * dx + dy * dy + dz * dz, f = ((c * co) / (d2 * (d2 + a[9] * 2.5))) * dsh * (0.35 + 0.65 * ao); r += a[6] * f; g += a[7] * f; b += a[8] * f; }
    for (let q = 0, all = this.spots, nA = all.length, nB = this.items.length; q < nA + nB; q++) { const s = q < nA ? all[q] : this.items[q - nA];
      const dx = s.p[0] - x, dy = s.p[1] - y, dz = s.p[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > s.r2) continue; const c = dx * nx + dy * ny + dz * nz; if (c <= 0) continue; const d = Math.sqrt(d2), co = -(dx * s.d[0] + dy * s.d[1] + dz * s.d[2]) / d; if (co <= s.c0 && co <= s.cw) continue;
      const wide = co > s.cw ? ((co - s.cw) / (1 - s.cw)) ** 2 * this.spill : 0; let f = ((sm(s.c0, s.c1, co) + wide) * s.I * c) / (d2 * d);
      if (opt && opt.rects) { const hz = c; for (const q of opt.rects) { if (Math.abs(opt.u - q.u) > q.w + 0.6) continue; const t = q.d / hz, qu = opt.u + (dx * opt.ux + dz * opt.uz) * t, qv = opt.v + dy * t, m = Math.max(Math.abs(qu - q.u) - q.w / 2, Math.abs(qv - q.v) - q.h / 2); f *= 1 - 0.86 * (1 - sm(-0.045, 0.02, m)); } }
      else if (ny > 0.6 && y < 0.1) f *= dsh;
      r += s.c[0] * f; g += s.c[1] * f; b += s.c[2] * f;
    }
    out[0] = r; out[1] = g; out[2] = b; return out;
  }
  /** 只算挂画的射灯（建筑部分已离线烘焙时使用） */
  only(x, y, z, nx, ny, nz, out, opt) { const { spots, areas, up, down } = this; this.spots = []; this.areas = []; this.up = this.down = [0, 0, 0]; this.irr(x, y, z, nx, ny, nz, out, opt); this.spots = spots; this.areas = areas; this.up = up; this.down = down; return out; }
  /** 平面光照图：o 左下角，u、v 两条边（长 L、W），n 法线 */
  bake(o, u, L, v, W, n, ppm, rects, cornerAO = true) {
    const w = Math.min(640, Math.max(8, Math.round(L * ppm))), h = Math.min(512, Math.max(8, Math.round(W * ppm))), a = new Uint16Array(w * h * 4), out = [0, 0, 0], F = THREE.DataUtils.toHalfFloat, one = F(1), opt = { u: 0, v: 0, ux: u[0], uz: u[2], rects, edge: 1 };
    for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++) { const s = ((k + 0.5) / w) * L, t = ((j + 0.5) / h) * W; opt.u = s; opt.v = t; opt.edge = cornerAO ? (1 - 0.42 * Math.exp(-s / 0.4)) * (1 - 0.42 * Math.exp(-(L - s) / 0.4)) * (n[1] ? (1 - 0.42 * Math.exp(-t / 0.4)) * (1 - 0.42 * Math.exp(-(W - t) / 0.4)) : 1) : 1; this.irr(o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t, n[0], n[1], n[2], out, opt); a[i++] = F(Math.min(60, out[0])); a[i++] = F(Math.min(60, out[1])); a[i++] = F(Math.min(60, out[2])); a[i++] = one; }
    const tx = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.HalfFloatType); tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.channel = 1; tx.needsUpdate = true; return tx;
  }
  /** 给几何体的每个顶点写入亮度 aL */
  paint(geo, gain = 1) {
    const p = geo.attributes.position.array, n = geo.attributes.normal.array, N = p.length / 3, a = new Float32Array(N * 3), o = [0, 0, 0];
    for (let i = 0; i < N; i++) { const j = i * 3; this.irr(p[j], p[j + 1], p[j + 2], n[j], n[j + 1], n[j + 2], o); a[j] = Math.min(8, o[0] * gain); a[j + 1] = Math.min(8, o[1] * gain); a[j + 2] = Math.min(8, o[2] * gain); }
    geo.setAttribute("aL", new THREE.BufferAttribute(a, 3)); return geo;
  }
}
