/* 皮肤画法：只在烘焙贴图时用，运行时不载入。每种动物一个函数 () => (部件, u, w, p, s, t) → { c: 线性颜色, a }
   身体上 w 从腹 0 到背 1，t = 体侧仰角（弧度，-90° 腹中线，90° 背中线），s 是从吻端起的比例。
   硬鳍上 w 绕一圈：0 前缘 → 0.5 后缘（朝上/左的一面）→ 1 前缘（另一面）；膜鳍上 w 从根 0 到边 1。 */
import { noise3, fbm3, col, clamp, lerp, smooth, rng } from "./gfx.js";
const L3 = (a, b, t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }, mk = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const gs = (d, w) => Math.exp(-((d / w) ** 2)), N = noise3, F = fbm3, BLK = [0.006, 0.007, 0.009];
/** 细密的皮肤纹理：盾鳞的砂感、顺着水流的细纹、大块的深浅 */
const grain = (p, k = 1) => 1 + k * (0.36 * F(p[0] * 70, p[1] * 70, p[2] * 70, 3, 5) + 0.22 * F(p[0] * 9, p[1] * 40, p[2] * 40, 3, 9) + 0.22 * F(p[0] * 5, p[1] * 5, p[2] * 5, 3, 2));
const scratch = (p, c, k = 0.25, s = 1) => { const r = smooth(0.52, 0.6, N(p[0] * 40 + p[1] * 90, p[1] * 600 + p[0] * 70, p[2] * 50, 17 + s)) * smooth(0.15, 0.4, N(p[0] * 9, p[1] * 9, p[2] * 9, 31 + s)) * smooth(0.02, 0.035, Math.abs(p[2])); return L3(c, [0.4, 0.42, 0.41], r * k * 0.7); };
/** 鳃裂：一排竖缝，后面一片略鼓起反光 */
const gills = (c, s, t, { s0, n = 5, d = 0.014, lo = -0.5, hi = 0.62, w = 0.0017, lean = 0.012 }) => { for (let g = 0; g < n; g++) { const sc = s0 + g * d - (t - 0.05) * lean - (t - 0.05) ** 2 * 0.012, x = s - sc, l = smooth(hi, hi - 0.12, t) * smooth(lo, lo + 0.12, t); c = L3(c, BLK, gs(x, w) * l * 0.88); c = mk(c, 1 - 0.22 * smooth(0.007, 0, x) * smooth(-0.004, 0, x) * l + 0.22 * gs(x + 0.004, 0.002) * l); } return c; };
const te2 = (w) => (w < 0.5 ? w * 2 : 2 - w * 2); // 硬鳍：0 前缘 → 1 后缘
/** 散点：在 (a, b) 平面上撒一层抖动的圆点，返回到最近点的 (距离 / 半径) 和随机数 */
const spots = (a, b, f, seed, r0 = 0.24, r1 = 0.4, jit = 0.7, skip = 0) => { const X = Math.floor(a * f), Y = Math.floor(b * f); let bd = 9, id = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const h = (k) => N((X + i) * 3.7 + k * 11.3, (Y + j) * 5.1 - k * 7.7, k * 3.3 + seed, seed) * 0.5 + 0.5; if (h(9) < skip) continue; const cx = X + i + 0.5 + (h(1) - 0.5) * jit * 1.6, cy = Y + j + 0.5 + (h(2) - 0.5) * jit * 1.6, r = lerp(r0, r1, h(3)), d = Math.hypot(a * f - cx, b * f - cy) / r; if (d < bd) { bd = d; id = h(4); } } return [bd, id]; };
/** 鱼鳞：交错排列的圆片，返回 [离鳞缘的明暗 0–1, 这一片的随机数]；nx 是沿体长的片数 */
const scales = (x, y, nx, asp = 1) => { const gx = x * nx, gy = y * nx * asp; let best = 1e9, hv = 0, id = 0; for (let j = Math.floor(gy) - 1; j <= Math.floor(gy) + 1; j++) for (let i = Math.floor(gx) - 1; i <= Math.floor(gx) + 1; i++) { const cx = i + (j & 1 ? 0.5 : 0) + 0.5, cy = j + 0.5, dx = gx - cx, dy = gy - cy, d = Math.hypot(dx, dy) / 0.74; if (d < 1 && cx < best && dx > -0.2) { best = cx; hv = Math.pow(1 - d, 0.6); id = N(i * 7.3, j * 3.1, 0, 9) * 0.5 + 0.5; } } return [hv, id]; };
/** 膜鳍上的鳍条：n 根，越往边上越分叉 */
const rays = (u, w, n, k = 0.35) => { const a = Math.pow(Math.abs(Math.cos(u * n * 3.14159)), 6), b = Math.pow(Math.abs(Math.cos(u * n * 6.28318 + 1.57)), 8) * smooth(0.4, 0.75, w); return 1 - k + k * 1.6 * Math.max(a, b * 0.8); };
/** 反荫蔽：腹白背深，ln 是交界的仰角 */
const shade = (wh, md, bk, t, ln, n, soft = 0.14) => L3(wh, L3(md, bk, smooth(0, 1.2, t) + n * 0.45), smooth(ln - soft, ln + soft, t + n * 0.2));
/** 鲨鱼的嘴：头下一道弯月，x0 是嘴角前的最前点 */
const sharkMouth = (c, p, t, { x, b = 26, wmax = 0.05, w = 0.0022, lip = [0.5, 0.48, 0.45] }) => { const m = p[0] - x + p[2] * p[2] * b, l = smooth(-0.2, -0.42, t) * smooth(wmax, wmax * 0.78, Math.abs(p[2])); c = L3(c, lip, gs(m - w * 2.4, w * 1.5) * l * 0.4); return L3(c, [0.012, 0.01, 0.01], gs(m, w) * l * 0.92); };
const nostril = (c, p, x, z, t, r = 0.0042) => L3(c, [0.012, 0.012, 0.012], smooth(r, r * 0.55, Math.hypot(p[0] - x - (Math.abs(p[2]) - z) * 0.5, (Math.abs(p[2]) - z) * 1.3)) * smooth(0.1, -0.2, t));
const socket = (c, p, x, y, r, k = 0.5) => mk(c, 1 - k * smooth(r * 1.9, r, Math.hypot(p[0] - x, p[1] - y)));

export const SKIN = {
  greyreef() {
    const bk = col("#55595a"), md = col("#85888a"), wh = col("#dcdfda"), dk = col("#17191b");
    return (q, u, w, p, s, t) => {
      const n = F(p[0] * 6, p[1] * 6, p[2] * 6, 4, 3);
      if (q.id === "body") { // 背灰腹白，交界从吻下斜到尾柄，体侧有一道浅色楔形
        const ln = -0.12 + 0.2 * smooth(0.02, 0.2, s) - 0.05 * s + 0.12 * gs(s - 0.62, 0.12); let c = shade(wh, md, bk, t, ln, n);
        c = L3(c, L3(wh, md, 0.45), smooth(0.4, 0.7, s) * smooth(0.95, 0.75, s) * gs(t - 0.26 - (0.7 - s) * 0.3, 0.09) * 0.5);
        c = gills(c, s, t, { s0: 0.232 }); c = sharkMouth(c, p, t, { x: 0.437, wmax: 0.046 }); c = nostril(c, p, 0.468, 0.026, t); c = socket(c, p, 0.446, 0.008, 0.0085, 0.4);
        return { c: scratch(p, mk(c, grain(p))) };
      }
      let c = L3(md, bk, 0.45 + n * 0.5); const e = te2(w);
      if (q.id === "tup") c = L3(c, dk, smooth(0.6, 0.78, e + 0.1 * n) + smooth(0.84, 0.95, u) * 0.7); if (q.id === "tlo") c = L3(c, dk, smooth(0.5, 0.75, e + 0.1 * n) + smooth(0.55, 0.9, u) * 0.8);
      if (q.id === "dor") c = L3(c, wh, smooth(0.86, 0.96, e) * 0.35 * smooth(1, 0.5, u)); if (q.id === "dor2" || q.id === "anal") c = L3(c, dk, smooth(0.4, 0.8, u) * 0.75);
      if (q.pair) { if (w > 0.5) c = L3(wh, c, 0.12 + 0.2 * smooth(0.5, 1, u)); c = L3(c, dk, (w > 0.5 ? 0.8 : 0.45) * smooth(0.72, 1, u)); }
      return { c: mk(c, grain(p) * (0.9 + 0.16 * (1 - e))) };
    };
  },
  hammer() {
    const bk = col("#5b5a50"), md = col("#8d8a7c"), wh = col("#dedbd0"), dk = col("#2a2a28");
    return (q, u, w, p, s, t) => {
      const n = F(p[0] * 6, p[1] * 6, p[2] * 6, 4, 13);
      if (q.id === "body") { const ln = -0.02 + 0.1 * smooth(0.1, 0.3, s) - 0.05 * s; let c = shade(wh, md, bk, t, ln, n, 0.2); c = gills(c, s, t, { s0: 0.188, d: 0.0145, w: 0.0016 }); return { c: scratch(p, mk(c, grain(p)), 0.3, 4) }; }
      if (q.id === "head") { const up = smooth(-0.004, 0.006, p[1] + 0.004 + n * 0.004); let c = L3(wh, L3(md, bk, 0.4 + n * 0.6), up); const z = Math.abs(p[2]); c = L3(c, BLK, gs(p[0] - (0.484 - 0.16 * Math.max(0, z - 0.095)) + 0.006, 0.0018) * smooth(0.075, 0.09, z) * smooth(0.128, 0.115, z) * smooth(0.004, -0.002, p[1]) * 0.8); // 长长的鼻沟
        const m = p[0] - 0.425 + z * z * 24; if (p[1] < -0.004) { c = L3(c, [0.012, 0.01, 0.01], gs(m, 0.0022) * smooth(0.042, 0.034, z)); } c = socket(c, [p[0], z], 0.437, 0.138, 0.008, 0.45); for (let i = 0; i < 1; i++) { const pr = smooth(0.38, 0.46, N(p[0] * 160, p[1] * 160, p[2] * 160, 8)) * (1 - up) * 0.25; c = mk(c, 1 - pr); } return { c: mk(c, grain(p, 0.9)) }; }
      let c = L3(md, bk, 0.45 + n * 0.5); const e = te2(w); if (q.pair) { if (w > 0.5) c = L3(wh, c, 0.1 + 0.3 * smooth(0.5, 1, u)); c = L3(c, dk, (w > 0.5 ? 0.85 : 0.2) * smooth(0.74, 0.98, u)); } if (q.id === "tlo") c = L3(c, dk, smooth(0.7, 1, u) * 0.4);
      return { c: mk(c, grain(p) * (0.9 + 0.16 * (1 - e))) };
    };
  },
  sandtiger() {
    const bk = col("#5e5648"), md = col("#8f8672"), wh = col("#d9d4c5"), sp = col("#4b3a28");
    return (q, u, w, p, s, t) => {
      const n = F(p[0] * 6, p[1] * 6, p[2] * 6, 4, 23); if (q.id === "teU" || q.id === "teL") return { c: mk([0.72, 0.68, 0.58], 0.55 + 0.45 * w) };
      const [d, id] = spots(p[0] + 0.04 * n, t * 0.08 + (p[1] + p[2]) * 0.5, 17, 5, 0.12, 0.34, 0.9, 0.42), sk = smooth(1.05, 0.55, d + 0.5 * N(p[0] * 60, p[1] * 60, p[2] * 60, 4)) * (0.35 + 0.4 * id);
      if (q.id === "body") { const ln = -0.12 + 0.12 * smooth(0.05, 0.3, s); let c = shade(wh, md, bk, t, ln, n, 0.22); c = L3(c, sp, sk * smooth(0.3, 0.5, s) * smooth(-0.3, 0.1, t));
        c = gills(c, s, t, { s0: 0.215, d: 0.0165, lo: -0.75, hi: 0.5, w: 0.002 }); const z = p[2], m = p[0] - 0.462 + z * z * 40, l = smooth(-0.12, -0.35, t) * smooth(0.046, 0.04, Math.abs(z)); // 半张着的嘴
        c = L3(c, mk(wh, 0.75), gs(m + 0.006, 0.02) * l * 0.5); c = L3(c, [0.022, 0.012, 0.011], smooth(0.0058, 0.0038, Math.abs(m + 0.0015)) * l); c = nostril(c, p, 0.468, 0.02, t, 0.0036); c = socket(c, p, 0.435, 0.014, 0.0075, 0.45); return { c: scratch(p, mk(c, grain(p)), 0.3, 7) }; }
      let c = L3(L3(md, bk, 0.4 + n * 0.6), sp, sk * 0.8); const e = te2(w); if (q.pair && w > 0.5) c = L3(wh, c, 0.3); c = L3(c, mk(bk, 0.55), smooth(0.82, 1, e) * 0.35); return { c: mk(c, grain(p) * (0.9 + 0.16 * (1 - e))) };
    };
  },
  zebra() {
    const a = col("#c6a876"), b = col("#a5854f"), wh = col("#e4dac0"), sp = col("#38281a"), pal = col("#dcc596");
    return (q, u, w, p, s, t) => {
      const n = F(p[0] * 5, p[1] * 5, p[2] * 5, 4, 33), nf = N(p[0] * 45, p[1] * 45, p[2] * 45, 6); let c = L3(a, b, 0.4 + n * 0.9), lat = q.id === "body" ? t : 0;
      // 成年的斑：大小不一的深褐圆点，头上细密，越往尾越大
      const dens = q.id === "body" ? lerp(46, 25, smooth(0.05, 0.4, s)) : q.pair ? 40 : 28, Y = q.id === "body" ? t * lerp(0.06, 0.045, s) : p[1] + p[2]; const [d, id] = spots(p[0] + 0.004 * nf, Y + 0.004 * nf, dens, 7, 0.2, 0.42, 0.62, 0.05), k = smooth(1.0, 0.72, d + 0.22 * nf); 
      if (q.id === "body") { let rd = 0; for (const e of [0.95, 0.5, 0.05]) rd += gs(t - e + s * 0.2, 0.05); c = L3(c, pal, rd * 0.35 * smooth(0.1, 0.25, s)); c = L3(wh, c, smooth(-0.75, -0.25, t + n * 0.3)); c = L3(c, sp, k * smooth(-0.55, -0.2, t) * (0.72 + 0.25 * id)); c = gills(c, s, t, { s0: 0.165, d: 0.011, lo: -0.35, hi: 0.42, w: 0.0014 }); c = sharkMouth(c, p, t, { x: 0.464, b: 12, wmax: 0.04, w: 0.0018 }); c = nostril(c, p, 0.486, 0.013, t, 0.003); c = socket(c, p, 0.442, 0.018, 0.006, 0.5); c = L3(c, BLK, smooth(0.0045, 0.003, Math.hypot(p[0] - 0.43, p[1] - 0.012)) * 0.9); return { c: mk(c, grain(p, 0.8)) }; }
      if (q.pair && w > 0.5) c = L3(wh, c, 0.25); c = L3(c, sp, k * (0.7 + 0.25 * id) * (q.pair && w > 0.5 ? 0.15 : 1)); if (q.sheet) c = L3(c, mk(b, 0.55), smooth(0.8, 1, w) * 0.3); void lat; return { c: mk(c, grain(p, 0.8) * (q.sheet ? 0.92 + 0.12 * Math.cos(u * 160) * w : 1)) };
    };
  },
  grouper() {
    const a = col("#8a7d5e"), b = col("#4a4232"), y = col("#b8a25a"), wh = col("#b5aa8a");
    return (q, u, w, p, s, t) => {
      const n = F(p[0] * 5.5, p[1] * 7, p[2] * 4, 4, 43), m = F(p[0] * 11 + 3, p[1] * 13, p[2] * 5, 4, 47), nf = N(p[0] * 60, p[1] * 60, p[2] * 40, 6);
      let c = L3(a, b, smooth(-0.12, 0.2, n + 0.4 * m)); c = L3(c, y, smooth(0.08, 0.26, m - 0.3 * n) * 0.6); c = L3(c, wh, smooth(0.16, 0.3, F(p[0] * 9 + 7, p[1] * 9, p[2] * 5, 3, 51)) * 0.5);
      if (q.id === "body") { const [h, id] = scales((0.5 - p[0]) * 1.02, t * 0.13, 82); c = mk(c, (0.68 + 0.5 * h) * (0.84 + 0.34 * id)); c = L3(c, L3(wh, a, 0.35), smooth(-0.35, -1.2, t) * 0.55); // 上颌、嘴裂、鳃盖
        const jy = -0.028 - (0.485 - p[0]) * 0.42, mo = gs(p[1] - jy, 0.0032) * smooth(0.385, 0.4, p[0]); c = L3(c, BLK, mo * 0.95); c = L3(c, y, gs(p[1] - jy + 0.013, 0.007) * smooth(0.385, 0.41, p[0]) * 0.35); c = mk(c, 1 - 0.4 * gs(Math.hypot((p[0] - 0.392) * 1.1, p[1] + 0.052) - 0.02, 0.003) * smooth(0.41, 0.39, p[0]));
        const go = p[0] - (0.232 - 0.9 * (p[1] + 0.01) ** 2 * 6); c = mk(c, 1 - 0.6 * gs(go, 0.0035) * smooth(0.105, 0.06, Math.abs(p[1] + 0.012))); c = mk(c, 1 + 0.2 * gs(go - 0.01, 0.006)); const pre = p[0] - (0.3 - 5 * (p[1] + 0.01) ** 2); c = mk(c, 1 - 0.3 * gs(pre, 0.003) * smooth(0.09, 0.05, Math.abs(p[1] + 0.01))); c = socket(c, p, 0.415, 0.052, 0.0105, 0.3); return { c: mk(c, 1 + 0.16 * nf) }; }
      const [d] = spots(p[0], p[1] + p[2], 38, 9, 0.2, 0.42, 0.7); c = L3(L3(a, y, 0.35 + n), b, smooth(1, 0.7, d) * 0.85); c = mk(c, rays(u, w, q.id === "dor" ? 26 : 15, 0.3) * (1.0 - 0.25 * w)); return { c };
    };
  },
  wrasse() {
    const a = col("#4f8f7d"), b = col("#1f4c50"), g = col("#7fae7a"), bl = col("#3f7fae"), dk = col("#12262e"), y = col("#d8d06a"), pal = col("#a9c9b0");
    return (q, u, w, p, s, t) => {
      const n = F(p[0] * 5, p[1] * 5, p[2] * 5, 4, 53), nf = N(p[0] * 60, p[1] * 60, p[2] * 40, 6), wx = F(p[0] * 16, p[1] * 16, p[2] * 10, 3, 57);
      // 头上的迷宫纹：弯弯曲曲的细蓝线
      const mz = Math.min(Math.abs(N(p[0] * 30 + wx * 2, p[1] * 38, p[2] * 20, 59)), Math.abs(N(p[0] * 34 + 9, p[1] * 30 + wx * 2, p[2] * 20, 61)) * 1.2), line = smooth(0.17, 0.05, mz);
      if (q.id === "body") { let c = L3(a, b, 0.3 + n * 0.7 + 0.35 * smooth(0.2, 1.4, t)); c = L3(c, pal, smooth(-0.2, -1.3, t) * 0.45); const hd = smooth(0.31, 0.24, s + 0.03 * n);
        // 体侧：每片鳞上一道竖的深绿纹
        const [h, id] = scales((0.5 - p[0]) * 1.0, t * 0.17, 33); let cb = mk(L3(c, g, 0.35 * id + 0.2), 0.72 + 0.42 * h); const gx = ((0.5 - p[0]) * 33) % 1; cb = L3(cb, dk, gs(Math.abs(h - 0.52), 0.14) * 0.42 + 0.12 * gx); let ch = L3(L3(c, bl, 0.45 + n), pal, 0.15); ch = L3(ch, mk(b, 0.6), line * 0.62); ch = L3(ch, pal, smooth(0.25, 0.5, mz) * 0.3); c = L3(cb, ch, hd);
        for (const o of [0.013, -0.006]) { const ly = p[1] - 0.036 - o - (0.39 - p[0]) * 0.22; c = L3(c, dk, gs(ly, 0.0028) * smooth(0.385, 0.375, p[0]) * smooth(0.27, 0.31, p[0]) * 0.9); } // 眼后两道黑线
        const go = p[0] - (0.245 - 3.2 * (p[1] + 0.01) ** 2); c = mk(c, 1 - 0.5 * gs(go, 0.004) * smooth(0.14, 0.08, Math.abs(p[1] + 0.012))); const jy = -0.054 - (0.49 - p[0]) * 0.1; c = L3(c, BLK, gs(p[1] - jy, 0.003) * smooth(0.445, 0.46, p[0]) * 0.9); c = socket(c, p, 0.39, 0.036, 0.0115, 0.25); return { c: mk(c, 1 + 0.12 * nf) }; }
      if (q.id === "lipU" || q.id === "lipL") return { c: mk(L3(L3(a, bl, 0.4 + n), pal, 0.25), 0.8 + 0.2 * nf) };
      let c = L3(L3(a, bl, 0.4 + n), b, 0.4 * w); const st = Math.pow(0.5 + 0.5 * Math.sin((q.id === "tail" ? u * 60 : u * 90) + w * 6), 2); c = L3(c, g, st * 0.4); if (q.id === "tail") c = L3(c, y, smooth(0.88, 0.94, w)); else c = L3(c, y, smooth(0.94, 1, w) * 0.4); return { c: mk(c, rays(u, w, q.id === "dor" ? 22 : 14, 0.3)) };
    };
  },
  mola() {
    const a = col("#8f979a"), b = col("#4c555c"), wh = col("#d3d6d0"), dk = col("#33393e");
    return (q, u, w, p, s, t) => {
      const n = F(p[0] * 4, p[1] * 4, p[2] * 4, 5, 63), m = F(p[0] * 10, p[1] * 10, p[2] * 6, 4, 67), sd = F(p[0] * 90, p[1] * 90, p[2] * 60, 2, 3); let c = L3(a, b, 0.35 + n * 0.8 + (q.id === "body" ? 0.4 * smooth(0.2, 1.2, t) - 0.25 * smooth(-0.2, -1, t) : 0.3)); c = L3(c, wh, smooth(0.02, 0.34, m + 0.25 * n) * 0.42); c = mk(c, 1 + 0.36 * sd + 0.2 * F(p[0] * 30, p[1] * 30, p[2] * 30, 3, 12));
      if (q.id === "body") { const wr = Math.sin((p[0] + 0.1 * p[1] * p[1]) * 90 + n * 8) * smooth(0.78, 0.94, s); c = mk(c, 1 + 0.16 * wr); // 靠后的皮褶
        c = L3(c, BLK, smooth(0.0145, 0.009, Math.hypot((p[0] - 0.235) * 1.5, p[1] - 0.004)) * 0.9); const mo = Math.hypot(p[0] - 0.497, (p[1] + 0.004) * 0.55); c = L3(c, mk(wh, 0.8), smooth(0.018, 0.01, mo) * 0.6); c = L3(c, BLK, smooth(0.0085, 0.006, mo)); const er = Math.hypot(p[0] - 0.372, p[1] - 0.03); c = mk(c, 1 - 0.35 * gs(er - 0.027, 0.005)); return { c }; }
      if (q.id === "clav") { c = L3(c, dk, smooth(0.5, 1, w) * 0.4 + 0.3 * Math.pow(Math.abs(Math.sin(u * 38)), 6)); return { c }; } const e = te2(w); c = L3(c, dk, smooth(0.3, 1, u) * 0.35); c = mk(c, 0.9 + 0.12 * Math.sin(e * 60 + n * 5)); return { c: q.sheet ? mk(c, rays(u, w, 9, 0.2)) : c };
    };
  },
  tuna() {
    const bk = col("#13233c"), md = col("#4f6c8c"), sv = col("#c4ccd0"), wh = col("#e8ecec"), y = col("#d9a92c"), dk = col("#0d141e");
    return (q, u, w, p, s, t) => {
      const n = F(p[0] * 8, p[1] * 10, p[2] * 8, 4, 73), st = F(p[0] * 14, p[1] * 130, p[2] * 60, 3, 75);
      if (q.id === "body") { const ln = 0.42 - 0.1 * s; let c = L3(sv, L3(md, bk, smooth(ln, ln + 0.5, t)), smooth(ln - 0.28, ln + 0.18, t + n * 0.25)); c = L3(c, wh, smooth(-0.2, -1, t) * 0.7); const pt = Math.pow(0.5 + 0.5 * Math.sin((s * 46 + t * 1.5) * 3.14159), 6) * smooth(-0.1, -0.5, t) * smooth(0.3, 0.45, s); c = L3(c, wh, pt * 0.35); c = L3(c, y, gs(t - ln + 0.12, 0.07) * smooth(0.15, 0.3, s) * smooth(0.9, 0.7, s) * 0.16); c = mk(c, 1 + 0.32 * st + 0.25 * n);
        const go = p[0] - (0.268 - 3 * (p[1] + 0.005) ** 2); c = mk(c, 1 - 0.5 * gs(go, 0.0028) * smooth(0.1, 0.07, Math.abs(p[1]))); c = mk(c, 1 - 0.25 * gs(p[0] - (0.335 - 4 * (p[1] + 0.01) ** 2), 0.0025) * smooth(0.07, 0.05, Math.abs(p[1]))); c = L3(c, BLK, gs(p[1] + 0.012 + (0.49 - p[0]) * 0.16, 0.0018) * smooth(0.428, 0.44, p[0]) * 0.9); c = L3(c, dk, smooth(0.86, 0.93, s) * gs(t, 0.35) * 0.8); return { c }; }
      if (q.id === "finU" || q.id === "finL") return { c: L3(y, dk, smooth(0.75, 1, w) * 0.75) }; if (q.id === "dor2" || q.id === "anal") return { c: mk(L3(md, y, smooth(0.2, 0.8, u) * 0.6), 0.8 + 0.3 * n) }; if (q.id === "dor") return { c: mk(L3(md, y, 0.25), rays(u, w, 12, 0.35)) }; return { c: mk(L3(bk, dk, 0.4), 1 + 0.4 * n) };
    };
  },
  mahi() {
    const bl = col("#0f6a8e"), gr = col("#3f9a6c"), y = col("#e0c02c"), yl = col("#f0dc6a"), sv = col("#dfe6c8"), el = col("#1a8fd0"), dk = col("#0e3350");
    return (q, u, w, p, s, t) => {
      const n = F(p[0] * 7, p[1] * 8, p[2] * 8, 4, 83), nf = N(p[0] * 60, p[1] * 60, p[2] * 40, 6);
      if (q.id === "body") { let c = L3(y, L3(gr, bl, smooth(0.5, 1.1, t)), smooth(0.05, 0.75, t + n * 0.3)); c = L3(c, yl, gs(t + 0.1, 0.4) * 0.45); c = L3(c, sv, smooth(-0.5, -1.2, t) * 0.7); c = L3(c, bl, smooth(0.09, 0.02, s) * smooth(-0.2, 0.5, t) * 0.7);
        const [d, id] = spots(p[0], t * 0.09, 30, 11, 0.13, 0.27, 0.9, 0.2); c = L3(c, el, smooth(1, 0.6, d) * (0.4 + 0.5 * id) * smooth(1.2, 0.7, t)); const [h] = scales((0.5 - p[0]) * 1.0, t * 0.1, 150); c = mk(c, 0.9 + 0.2 * h + 0.14 * nf + 0.2 * n);
        const go = p[0] - (0.305 - 3 * (p[1] + 0.005) ** 2); c = mk(c, 1 - 0.4 * gs(go, 0.0026) * smooth(0.09, 0.06, Math.abs(p[1] + 0.005))); c = L3(c, BLK, gs(p[1] + 0.034 + (0.49 - p[0]) * 0.12, 0.002) * smooth(0.425, 0.44, p[0]) * 0.9); return { c }; }
      if (q.id === "dor") { let c = L3(el, dk, 0.35 + 0.5 * w + n * 0.4); const [d] = spots(p[0], p[1] * 0.8, 60, 13, 0.16, 0.3, 0.8, 0.2); c = L3(c, [0.12, 0.62, 0.86], smooth(1, 0.6, d) * 0.55); return { c: mk(c, rays(u, w, 48, 0.4)) }; }
      if (q.id === "tail") return { c: mk(L3(y, gr, 0.3 + 0.5 * w + n * 0.3), rays(u, w, 18, 0.35)) }; if (q.id === "anal") return { c: mk(L3(y, sv, 0.3), rays(u, w, 30, 0.35)) }; return { c: mk(L3(el, dk, u * 0.7), 1 + 0.3 * n) };
    };
  },
  eagleray() {
    const a = col("#1f2324"), b = col("#3a3f3c"), wh = col("#e9ebe4"), g = col("#b9beb8");
    return (q, u, w, p) => {
      const n = F(p[0] * 6, p[1] * 6, p[2] * 6, 4, 93), nf = N(p[0] * 60, p[1] * 60, p[2] * 60, 6), z = Math.abs(p[2]), up = q.id === "top" || (q.id === "head" && w > 0.42) || q.id === "tail" || q.id === "pel" || q.id === "dor"; let c = L3(a, b, 0.35 + n); 
      const f = lerp(17, 25, smooth(0.3, 0.05, z)), [d, id] = spots(p[0] + 0.01 * n, z + 0.01 * n, f, 15, 0.17, 0.33, 0.68, 0.06), k = smooth(1, 0.72, d + 0.12 * nf); const ringed = smooth(0.34, 0.2, Math.abs(d - 0.0)) * smooth(0.55, 0.9, id) * smooth(-0.02, -0.1, p[0]); 
      if (q.id === "bot" || (q.id === "head" && !up)) { c = L3(wh, g, smooth(0.36, 0.5, z) * 0.9 + smooth(0.86, 1, w) * 0.4 + 0.25 * n); if (q.id === "bot") { for (let i = 0; i < 5; i++) c = L3(c, mk(g, 0.35), gs(p[0] - 0.135 + i * 0.03 + (z - 0.07) * 0.25, 0.003) * smooth(0.045, 0.055, z) * smooth(0.1, 0.088, z) * 0.75); c = L3(c, BLK, gs(p[0] - 0.225 + z * z * 5, 0.003) * smooth(0.045, 0.036, z) * 0.9); } return { c: mk(c, 1 + 0.12 * nf) }; }
      if (q.id === "head") { const sn = smooth(0.35, 0.4, p[0]); c = L3(c, g, sn * 0.25); const [d2] = spots(p[0], p[1] * 0.5 + z, 34, 17, 0.14, 0.24, 0.6, 0.35); return { c: mk(L3(c, wh, smooth(1, 0.7, d2) * 0.8 * (1 - sn)), 1 + 0.2 * nf) }; } if (q.id === "top") { c = L3(c, wh, k * 0.9); c = L3(c, a, ringed * 0.9); return { c: mk(c, 1 + 0.2 * nf) }; } return { c: mk(c, 1 + 0.2 * nf) };
    };
  },
  bluespot() {
    const a = col("#8a6224"), b = col("#533a14"), o = col("#74602a"), el = col("#0a5cf4"), wh = col("#e9e2cf");
    return (q, u, w, p) => {
      const n = F(p[0] * 7, p[1] * 7, p[2] * 7, 4, 103), nf = N(p[0] * 70, p[1] * 70, p[2] * 70, 6), z = Math.abs(p[2]); let c = L3(a, b, 0.4 + n * 0.9); c = L3(c, o, 0.35);
      if (q.id === "bot") return { c: mk(L3(wh, a, smooth(0.28, 0.36, z) * 0.4), 1 + 0.1 * nf) }; if (q.id === "tail") { const an = Math.abs(Math.cos(w * 6.283)); c = L3(c, el, smooth(0.6, 0.8, an) * smooth(0.02, 0.1, u)); return { c: mk(c, 1 + 0.2 * nf) }; } if (q.id === "tfin") return { c: L3(b, el, 0.15) };
      const [d, id] = spots(p[0] + 0.005 * nf, z + 0.005 * nf, 15, 19, 0.22, 0.42, 0.85, 0.12), k = smooth(1, 0.8, d); c = L3(c, mk(b, 0.6), smooth(1.35, 1.05, d) * 0.45); c = L3(c, mk(el, 0.85 + 0.5 * id), k); return { c: mk(c, 1 + 0.18 * nf) };
    };
  },
  /* 蝠鲼：背黑，肩上两片浅色斜斑拼成「丫」字；腹白，每一只的斑点都不一样（variant） */
  manta(parts, id = 1) {
    const dk = col("#14171b"), md = col("#2f363c"), wh = col("#dfe2de"), g = col("#7d858a"), R = rng(id * 97 + 11), sp = [];
    const n0 = [9, 15, 22][id - 1] || 12; for (let i = 0; i < n0; i++) { const a = R(); sp.push(a < 0.55 ? [0.02 - R() * 0.2, 0.03 + R() * 0.1, 0.006 + R() * 0.012] : a < 0.8 ? [0.12 - R() * 0.12, 0.012 + R() * 0.03, 0.005 + R() * 0.008] : [-0.02 - R() * 0.1, 0.14 + R() * 0.16, 0.006 + R() * 0.012]); }
    return (q, u, w, p) => {
      const n = F(p[0] * 5, p[1] * 5, p[2] * 5, 5, 111 + id), nf = N(p[0] * 70, p[1] * 70, p[2] * 70, 6), z = Math.abs(p[2]), m = F(p[0] * 13, p[1] * 13, p[2] * 13, 4, 7);
      if (q.id === "mouth") { const a = w * 6.283, open = smooth(0.15, 0.55, Math.cos(a)) * smooth(0.6, 0.35, Math.abs(Math.sin(a) + 0.12)); let c = L3(L3(dk, md, 0.4 + n), wh, smooth(0, -0.6, Math.sin(a)) * 0.9); c = L3(c, wh, gs(Math.sin(a) + 0.62, 0.16) * 0.5); return { c: L3(c, [0.004, 0.004, 0.005], open * smooth(1, 0.9, u)) }; }
      if (q.id === "bot") { let c = L3(wh, g, smooth(0.34, 0.47, z + 0.05 * n) * 0.85 + smooth(0.84, 1, w) * 0.5 + Math.max(0, n) * 0.25); let k = 0; for (const [x, zz, r] of sp) k = Math.max(k, smooth(r, r * 0.62, Math.hypot(p[0] - x, z - zz) + 0.004 * nf)); c = L3(c, [0.02, 0.022, 0.026], k * 0.92);
        for (let i = 0; i < 5; i++) { const x = 0.135 - i * 0.034 - (z - 0.05) * 0.34, e = gs(p[0] - x, 0.0032) * smooth(0.036, 0.044, z) * smooth(0.098, 0.088, z); c = L3(c, BLK, e * 0.85); c = mk(c, 1 - 0.2 * gs(p[0] - x + 0.009, 0.008) * smooth(0.036, 0.044, z) * smooth(0.098, 0.088, z)); } return { c: mk(c, 1 + 0.12 * nf + 0.15 * m) }; }
      let c = L3(dk, md, 0.3 + n * 1.2 + 0.25 * m); if (q.id === "lobe") { c = L3(c, wh, smooth(0.25, 0.75, 0.5 - 0.5 * Math.sin(w * 6.283) + n * 0.3) * 0.5 * smooth(1, 0.6, u)); return { c: mk(c, 1 + 0.15 * nf) }; }
      if (q.id === "top") { const e = p[0] - 0.15 + z * 0.5 + 0.03 * n; let k = smooth(0.012, -0.03, e) * smooth(-0.2 - id * 0.012, -0.03, e + 0.09 * m) * smooth(0.035, 0.085, z + 0.02 * m) * smooth(0.33, 0.2, z); c = L3(c, wh, k * (0.62 + 0.5 * m)); c = L3(c, g, smooth(0.43, 0.5, z) * 0.55 + smooth(0.9, 1, w) * 0.25); }
      return { c: mk(c, 1 + 0.2 * nf + 0.25 * m) };
    };
  },
  remora() { const g = col("#5d6466"), dk = col("#33383b"), wh = col("#c9ccc4"); return (q, u, w, p, s, t) => { const n = F(p[0] * 9, p[1] * 20, p[2] * 9, 3, 121); let c = L3(g, dk, 0.4 + n); if (q.id === "body") { c = L3(c, dk, gs(t - 0.05, 0.22)); c = L3(c, wh, gs(t - 0.42, 0.07) * 0.6 + gs(t + 0.3, 0.07) * 0.6 + smooth(-0.6, -1.2, t) * 0.4); const di = smooth(0.95, 1.15, t) * smooth(0.02, 0.035, s) * smooth(0.3, 0.27, s); c = L3(c, mk(dk, 0.6), di); c = L3(c, wh, di * Math.pow(Math.abs(Math.sin(s * 200)), 3) * 0.45); } return { c: mk(c, 1 + 0.3 * N(p[0] * 60, p[1] * 60, p[2] * 60, 2)) }; }; },
};
/* ---------------- 小鱼：眼睛、鳃缝都画在贴图上 ---------------- */
const eyeP = (c, p, x, y, r, ir, pu = 0.55) => { ir = mk(ir, 0.62); pu = Math.min(0.85, pu + 0.14); const d = Math.hypot(p[0] - x, p[1] - y) / r; if (d > 1.3) return c; c = L3(c, mk(c, 0.45), smooth(1.3, 1, d)); c = L3(c, ir, smooth(1.02, 0.9, d)); c = L3(c, [0.003, 0.003, 0.004], smooth(pu + 0.08, pu - 0.04, d)); return L3(c, [0.75, 0.85, 0.9], smooth(0.2, 0.08, Math.hypot(p[0] - x - r * 0.24, p[1] - y - r * 0.34) / r) * 0.8); };
const gillP = (c, p, x, k = 3, y0 = 0, h = 0.1, a = 0.35) => mk(c, 1 - a * gs(p[0] - (x - k * (p[1] - y0) ** 2), 0.006) * smooth(h, h * 0.7, Math.abs(p[1] - y0)));
const silver = (c, p, k = 0.25) => mk(c, 1 + k * F(p[0] * 20, p[1] * 90, 0, 3, 5) + k * 0.5 * N(p[0] * 60, p[1] * 60, 0, 3));
export const SMALLSKIN = {
  sardine: () => { const bk = col("#1d4a5c"), gr = col("#3c7f86"), sv = col("#c6d0d2"), y = col("#c9b46a"), dk = col("#12262e"); return (q, u, w, p, s, t) => { if (q.id !== "body") return L3(col("#7f8f8c"), dk, 0.3 * w); let c = L3(sv, L3(gr, bk, smooth(0.55, 1.1, t)), smooth(0.25, 0.5, t)); c = L3(c, y, gs(t - 0.28, 0.1) * 0.35); let k = 0; for (let i = 0; i < 9; i++) k = Math.max(k, smooth(0.011, 0.006, Math.hypot(p[0] - 0.2 + i * 0.055, p[1] - 0.022 + i * 0.001))); c = L3(c, dk, k * 0.75); c = gillP(c, p, 0.275, 4); return eyeP(silver(c, p), p, 0.405, 0.006, 0.022, col("#d8d8c8")); }; },
  fusilier: () => { const bl = col("#1f8fe0"), lb = col("#6fc6f2"), y = col("#f4cf1e"), wh = col("#dfeaf0"), dk = col("#0f3f7a"); return (q, u, w, p, s, t) => { if (q.id === "tail") return L3(y, col("#d6a512"), w * 0.5); if (q.id === "dor") return L3(L3(bl, y, smooth(0.15, 0.4, u)), dk, 0.1); if (q.id !== "body") return L3(wh, lb, 0.4); let c = L3(lb, bl, smooth(-0.6, 0.4, t)); c = L3(c, wh, smooth(-0.5, -1.2, t) * 0.8); const ln = lerp(1.35, -0.6, smooth(0.28, 0.95, s)); c = L3(c, y, smooth(ln - 0.1, ln + 0.1, t)); const [h] = scales(p[0], p[1], 40, 1.2); c = mk(c, 0.86 + 0.26 * h); c = gillP(c, p, 0.27, 4); return eyeP(c, p, 0.405, 0.012, 0.024, wh); }; },
  goldtrev: () => { const y = col("#f2c414"), y2 = col("#d99a0c"), dk = col("#1a1710"); return (q, u, w, p, s, t) => { let c = L3(y, y2, 0.3 * smooth(0.2, 1.2, t) + 0.2 * F(p[0] * 8, p[1] * 8, 0, 3, 5)); if (q.id === "tail") return Math.abs(u - 0.5) > 0.43 ? L3(c, dk, 0.8) : c; if (q.id !== "body") return c; const X = [0.405, 0.27, 0.19, 0.11, 0.035, -0.04, -0.115, -0.185, -0.25]; let k = 0; X.forEach((x, i) => { k = Math.max(k, smooth(i % 2 ? 0.011 : 0.018, i % 2 ? 0.006 : 0.012, Math.abs(p[0] - x + 0.25 * p[1] * (i ? 1 : -0.4)))); }); c = L3(c, dk, k * 0.92); c = gillP(c, p, 0.24, 3); return eyeP(silver(c, p, 0.12), p, 0.408, -0.002, 0.022, col("#c9a040")); }; },
  bigeye: () => { const bk = col("#3d5560"), sv = col("#bcc7ca"), dk = col("#1a2226"), wh = col("#e2e6e4"); return (q, u, w, p, s, t) => { if (q.id === "tail") return L3(col("#5a666a"), dk, 0.3 + 0.5 * w); if (q.id === "dor") return L3(col("#59656a"), smooth(0.14, 0.05, Math.abs(u - 0.14)) * w > 0.55 ? wh : dk, 0.5); if (q.id !== "body") return L3(sv, bk, 0.45); let c = L3(sv, bk, smooth(0.0, 1.0, t)); c = L3(c, wh, smooth(-0.3, -1.1, t) * 0.5); c = L3(c, dk, smooth(0.006, 0.0025, Math.abs(p[1] - 0.004)) * smooth(0.05, -0.02, p[0]) * 0.85); c = L3(c, dk, smooth(0.012, 0.007, Math.hypot(p[0] - 0.25, p[1] - 0.045)) * 0.9); c = gillP(c, p, 0.262, 3); c = L3(c, dk, gs(p[1] + 0.036 - (0.48 - p[0]) * -0.25, 0.004) * smooth(0.42, 0.45, p[0]) * 0.6); return eyeP(silver(c, p, 0.2), p, 0.405, 0.012, 0.031, col("#d8cf9a"), 0.52); }; },
  barracuda: () => { const bk = col("#4a5c62"), sv = col("#b8c2c2"), dk = col("#1f292d"), wh = col("#dfe3df"); return (q, u, w, p, s, t) => { if (q.id !== "body") return L3(col("#4d5a5e"), dk, 0.5 * w + 0.2); let c = L3(sv, bk, smooth(0.1, 0.9, t)); c = L3(c, wh, smooth(-0.2, -1, t) * 0.6); const ch = ((p[0] + Math.abs(p[1] - 0.004) * 0.9 + 1) / 0.043) % 1; c = L3(c, dk, smooth(0.26, 0.14, Math.abs(ch - 0.5)) * smooth(-0.75, -0.2, t) * smooth(0.24, 0.16, p[0]) * 0.55); c = gillP(c, p, 0.23, 8, 0, 0.05); c = L3(c, dk, gs(p[1] + 0.012 - (p[0] - 0.42) * 0.05, 0.0022) * smooth(0.37, 0.39, p[0]) * 0.85); return eyeP(silver(c, p, 0.2), p, 0.36, 0.008, 0.0145, col("#d8d8b8"), 0.5); }; },
  trigger: () => { const bl = col("#1b2f72"), v = col("#3b3f9a"), lb = col("#4f8fc8"), dk = col("#0c1230"), rd = col("#b8322c"); return (q, u, w, p, s, t) => { const n = F(p[0] * 7, p[1] * 7, 0, 3, 5); if (q.id === "tail") return L3(L3(v, bl, 0.5), lb, Math.abs(u - 0.5) > 0.36 ? 0.55 * w : 0.1); if (q.id !== "body") return L3(L3(bl, v, 0.5), lb, smooth(0.8, 1, w) * 0.7); let c = L3(bl, v, 0.4 + n); c = L3(c, lb, smooth(0.28, 0.12, s) * 0.6 * smooth(0.6, -0.4, t)); const [h] = scales(p[0], p[1], 26, 1.1); c = mk(c, 0.7 + 0.5 * h); for (const o of [0, 0.022]) c = L3(c, lb, gs(p[1] - 0.012 - o - (p[0] - 0.36) * 0.35, 0.004) * smooth(0.33, 0.36, p[0]) * smooth(0.46, 0.43, p[0]) * 0.7); c = L3(c, rd, smooth(0.011, 0.006, Math.hypot(p[0] - 0.49, p[1] - 0.003)) * 0.8); return eyeP(c, p, 0.33, 0.052, 0.019, col("#8a8a9a")); }; },
  batfish: () => { const sv = col("#b9b6a8"), dk = col("#2b2823"), y = col("#b5973f"), wh = col("#dcdad0"); return (q, u, w, p, s, t) => { const n = F(p[0] * 7, p[1] * 7, 0, 3, 5); if (q.id === "tail") return L3(L3(y, dk, 0.35), dk, smooth(0.8, 0.95, w)); if (q.id !== "body") return L3(L3(dk, y, 0.25), dk, smooth(0.5, 1, w)); let c = L3(sv, wh, 0.4 + n); const b1 = smooth(0.036, 0.022, Math.abs(p[0] - 0.375 + 0.18 * Math.abs(p[1]))), b2 = smooth(0.055, 0.035, Math.abs(p[0] - 0.185 - 0.05 * p[1])); c = L3(c, dk, Math.max(b1 * 0.8, b2 * 0.75)); c = L3(c, mk(sv, 0.55), smooth(0.05, -0.2, p[0]) * 0.55); c = L3(c, dk, smooth(0.045, 0.03, Math.hypot((p[0] - 0.13) * 2.2, p[1] + 0.09)) * 0.7); c = gillP(c, p, 0.265, 2); return eyeP(silver(c, p, 0.12), p, 0.385, 0.02, 0.022, col("#d8b86a")); }; },
  anthias: () => { const o = col("#f77a1e"), y = col("#ffb23a"), v = col("#c85a9a"), pk = col("#f6a08a"); return (q, u, w, p, s, t) => { if (q.id === "tail") return Math.abs(u - 0.5) > 0.4 ? L3(o, v, 0.4) : y; if (q.id !== "body") return L3(y, o, 0.4 * w); let c = L3(o, y, smooth(-0.2, 0.7, t) * 0.5); c = L3(c, pk, smooth(-0.3, -1.1, t) * 0.7); c = L3(c, v, gs(p[1] - 0.012 + (0.4 - p[0]) * 0.36, 0.008) * smooth(0.39, 0.37, p[0]) * smooth(0.2, 0.24, p[0]) * 0.8); const [h] = scales(p[0], p[1], 24, 1.1); c = mk(c, 0.86 + 0.24 * h); return eyeP(c, p, 0.4, 0.024, 0.03, col("#7fb8d8"), 0.5); }; },
  anthiasm: () => { const m = col("#c22a78"), v = col("#7a2a9a"), o = col("#e8743a"), y = col("#e8b04a"), r = col("#a8122e"); return (q, u, w, p, s, t) => { if (q.id === "tail") return Math.abs(u - 0.5) > 0.38 ? L3(m, r, 0.6 * w) : L3(v, y, 0.4); if (q.id !== "body") return L3(L3(m, v, 0.4), r, smooth(0.5, 1, w) * 0.5); let c = L3(m, v, 0.3 + 0.5 * smooth(0, 1.1, t)); c = L3(c, o, smooth(-0.1, -1, t) * 0.6); const [h] = scales(p[0], p[1], 24, 1.1); c = mk(c, 0.82 + 0.3 * h); c = L3(c, y, (h > 0.7 ? 0.35 : 0) * smooth(0.25, 0.1, p[0])); c = L3(c, y, gs(p[1] - 0.012 + (0.4 - p[0]) * 0.36, 0.008) * smooth(0.39, 0.37, p[0]) * smooth(0.2, 0.24, p[0]) * 0.8); return eyeP(c, p, 0.4, 0.024, 0.03, col("#9ad0e0"), 0.5); }; },
  banner: () => { const wh = col("#f0f0ea"), bk = col("#12110f"), y = col("#f6c81a"); return (q, u, w, p) => { if (q.id === "tail" || q.id === "pec") return y; if (q.id === "dor") return u < 0.34 ? wh : L3(y, wh, 0.1); if (q.id === "anal") return u < 0.62 ? bk : wh; if (q.id !== "body") return bk; const n = 0.004 * N(p[0] * 40, p[1] * 40, 0, 3); let c = wh; const d1 = p[0] - 0.23 - 0.36 * p[1], d2 = p[0] - 0.0 - 0.62 * p[1]; c = L3(c, bk, smooth(0.056, 0.05, Math.abs(d1 + n + 0.01))); c = L3(c, bk, smooth(0.066, 0.06, Math.abs(d2 + n + 0.06))); c = L3(c, y, smooth(-0.13, -0.15, d2 + n)); c = L3(c, bk, smooth(0.018, 0.013, Math.abs(p[0] - 0.385 + (p[1] + 0.02) * 0.12)) * smooth(-0.02, 0.0, p[1]) * 0.95); c = mk(c, 0.94 + 0.12 * scales(p[0], p[1], 30, 1.1)[0]); return eyeP(c, p, 0.38, -0.004, 0.02, bk, 0.8); }; },
  emperor: () => { const bl = col("#1a3fa8"), db = col("#101f5a"), y = col("#f6c21c"), o = col("#f2a01a"), wh = col("#a8d0f0"), bk = col("#0a0c18"); return (q, u, w, p, s, t) => { if (q.id === "tail") return L3(o, y, 0.4 + 0.4 * w); if (q.id === "dor") return u > 0.3 ? L3(L3(bl, y, Math.sin((p[1] * 0.35 + p[0]) * 150) > 0.1 ? 0.75 : 0), wh, 0) : db; if (q.id === "anal") return L3(db, bl, Math.sin(p[1] * 150) > 0 ? 0.8 : 0.1); if (q.id !== "body") return L3(db, bk, 0.4); const a = p[1] + 0.32 * (0.2 - p[0]), st = Math.sin(a * 175); let c = L3(L3(db, bl, 0.75), y, smooth(-0.05, 0.25, st) * smooth(0.225, 0.2, p[0])); const h = smooth(0.2, 0.215, p[0] - 0.3 * Math.abs(p[1]) * 0.4); c = L3(c, L3(wh, y, 0.12), h); c = L3(c, bk, smooth(0.05, 0.042, Math.abs(p[0] - 0.225 - 0.05 * Math.cos(p[1] * 9))) * smooth(0.1, 0.06, p[1])); c = L3(c, bl, gs(Math.abs(p[0] - 0.225 - 0.05 * Math.cos(p[1] * 9)) - 0.052, 0.004) * 0.8); c = L3(c, bk, smooth(0.034, 0.028, Math.abs(p[0] - 0.385 + 0.16 * (p[1] - 0.02))) * smooth(-0.045, -0.03, p[1])); c = L3(c, bl, gs(Math.abs(p[0] - 0.385 + 0.16 * (p[1] - 0.02)) - 0.036, 0.0035) * 0.8 * smooth(-0.045, -0.03, p[1])); return eyeP(c, p, 0.385, 0.022, 0.018, o, 0.55); }; },
  chromis: () => { const g = col("#4fd6b8"), b = col("#3aa8e0"), l = col("#b8f4e0"); return (q, u, w, p, s, t) => { if (q.id !== "body") return L3(g, b, 0.5); let c = L3(l, L3(g, b, smooth(0.3, 1.1, t)), smooth(-0.9, 0.1, t)); c = mk(c, 0.8 + 0.34 * scales(p[0], p[1], 20, 1.1)[0]); return eyeP(c, p, 0.39, 0.018, 0.036, l, 0.6); }; },
};
/** 眼睛：iris 虹膜，pu 瞳孔半径，slit 竖瞳，ring 眼圈 */
export const EYES = { greyreef: { iris: "#7d8076", pu: 0.34, slit: 1 }, hammer: { iris: "#8a7a4c", pu: 0.36, slit: 1 }, sandtiger: { iris: "#6a644c", pu: 0.36 }, zebra: { iris: "#5a4a34", pu: 0.5 }, grouper: { iris: "#6a4a22", pu: 0.5 }, wrasse: { iris: "#c8742a", pu: 0.42 }, mola: { iris: "#59626a", pu: 0.6 }, tuna: { iris: "#8a98a0", pu: 0.56 }, mahi: { iris: "#d8c88a", pu: 0.5 }, eagleray: { iris: "#1a1a18", pu: 0.6 }, bluespot: { iris: "#e0a81c", pu: 0.45 }, manta: { iris: "#1c1d1e", pu: 0.55 }, remora: { iris: "#a8a48a", pu: 0.5 } };
export function painter(id, parts, variant) {
  if (SMALLSKIN[id]) { const f = SMALLSKIN[id](), B = parts[0]; return (q, u, w) => ({ c: f(q, u, w, q.pos(u, q.id === "body" ? w / 2 : w), q === B ? B.sOf(u) : 0, w * 3.14159 - 1.5708) }); }
  const f = SKIN[id](parts, variant), E = EYES[id] || { iris: "#8a8474", pu: 0.5 }, ir = col(E.iris), B = parts.find((p) => p.id === "body");
  return (q, u, w) => { const p = q.pos(u, q.half || q.id === "body" ? w / 2 : w); if (q.id === "eye") { if (E.f) return { c: E.f(0.5 + 0.5 * u * Math.cos(w * 6.283), 0.5 + 0.5 * u * Math.sin(w * 6.283), u) }; const a = w * 6.283, r = E.slit ? Math.hypot(Math.cos(a) * u * 2.1, Math.sin(a) * u * 0.8) : u; let c = r < E.pu ? [0.003, 0.003, 0.004] : L3(ir, mk(ir, 0.45), smooth(E.pu, 0.8, u) * 0.6 + 0.3 * N(a * 3, u * 9, 0, 3)); c = L3(c, mk(ir, 0.12), smooth(0.84, 0.95, u)); return { c }; }
    return f(q, u, w, p, q === B ? B.sOf(u) : 0, w * 3.14159 - 1.5708); };
}
/** 别的展厅的皮肤画法（bay-skin.js 等）共用这些笔 */
export const KIT = { L3, mk, gs, N, F, BLK, grain, scratch, te2, spots, scales, rays, shade, socket, silver, eyeP, gillP, col, clamp, lerp, smooth, rng };
