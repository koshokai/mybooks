/* 远古厅的皮肤画法：只在烘焙贴图时用，运行时不载入。写法见 fauna-skin.js */
import { SKIN, EYES, KIT } from "./fauna-skin.js";
const { L3, mk, gs, N, F, BLK, spots, col, smooth, lerp } = KIT;
const G = (d, w) => Math.exp(-((d / w) ** 2));
/** 甲壳：细麻点加大块深浅 */
const chitin = (p, k = 1) => 1 + k * (0.3 * F(p[0] * 60, p[1] * 60, p[2] * 60, 3, 4) + 0.28 * F(p[0] * 11, p[1] * 11, p[2] * 11, 3, 8));
Object.assign(EYES, { horsecrab: { iris: "#4a3a20", pu: 0.12 }, nautilus: { iris: "#c8b49a", pu: 0.24 }, ammon: { iris: "#d8c08a", pu: 0.4, slit: 1 }, endo: { iris: "#d0bc88", pu: 0.42, slit: 1 } });
Object.assign(SKIN, {
  horsecrab() {
    const ol = col("#6d5a34"), dk = col("#33291a"), am = col("#a27a3a"), lt = col("#c0a066"), un = col("#7a5426"), un2 = col("#4a2f16"), gl = col("#8a3f2c");
    return (q, u, w, p) => { const n = F(p[0] * 8, p[1] * 8, p[2] * 8, 4, 3), az = Math.abs(p[2]); let c;
      if (q.id === "ktop" || q.id === "otop") { c = L3(ol, dk, 0.42 + n * 1.5); const k = q.id === "ktop"; /* 边缘透一点琥珀色，脊上磨亮 */ c = L3(c, am, smooth(0.72, 1, u) * 0.55 + (k ? smooth(0.12, 0.02, w) * 0.55 : 0)); c = L3(c, lt, (G(p[2], 0.006) * 0.4 + (k ? G(az - (0.118 + 0.05 * (0.5 - 0.5 * Math.cos(w * 3.14) - 0.5)), 0.008) * 0.45 : 0)) * smooth(0.2, 0.4, w)); c = L3(c, dk, (k ? G(az - 0.055, 0.02) * smooth(0.5, 0.8, w) * 0.5 : 0) + (k ? smooth(0.93, 1, w) * smooth(0.7, 0.4, u) * 0.6 : 0)); if (!k) { /* 六对凹点 */ for (let i = 0; i < 6; i++) c = L3(c, dk, G(Math.hypot(p[0] - 0.155 + i * 0.033, (az - 0.046 + i * 0.004) * 1.1), 0.008) * 0.75); c = L3(c, dk, smooth(0.12, 0.0, w) * 0.5); } const [d] = spots(p[0], p[2], 46, 5, 0.12, 0.26, 0.8, 0.5); c = L3(c, lt, smooth(1, 0.5, d) * 0.22); return { c: mk(c, chitin(p, 1.1)) }; }
      if (q.id === "kbot" || q.id === "obot") { c = L3(un, un2, 0.4 + n * 1.2 + smooth(0.55, 0.15, u) * 0.3); c = L3(c, am, smooth(0.6, 0.95, u) * 0.6); return { c: mk(c, chitin(p, 0.8)) }; }
      if (q.id === "leg") { c = L3(col("#8a5a26"), un2, 0.3 + n); const s = (u * 4) % 1; c = L3(c, un2, G(s - 0.5 > 0 ? s - 1 : s, 0.07) * 0.7 + smooth(0.86, 1, u) * 0.6); return { c: mk(c, chitin(p, 0.9)) }; }
      if (q.id === "gil") { c = L3(gl, un2, 0.25 + 0.3 * smooth(0.6, 1, u)); c = L3(c, col("#c06a4a"), 0.35 * (0.5 + 0.5 * Math.sin(u * 60))); return { c: mk(c, chitin(p, 0.6)) }; }
      if (q.id === "tel") { c = L3(ol, dk, 0.35 + 0.4 * u); c = L3(c, lt, G(w - 0.5, 0.06) * 0.35); return { c: mk(c, chitin(p, 1)) }; }
      c = L3(am, dk, 0.4 + 0.4 * u); return { c: mk(c, chitin(p, 0.6)) }; };
  },
  nautilus() {
    const wh = col("#f3ead9"), rd = col("#a3401c"), rd2 = col("#6e2410"), fl = col("#d9b99a"), hdc = col("#8a4a28"), blk = [0.03, 0.02, 0.018], lt = col("#f0dfc4");
    return (q, u, w, p) => { const n = F(p[0] * 9, p[1] * 9, p[2] * 9, 4, 5);
      if (q.id === "body") { const th = u * 1.06 * 6.283, a = w; let c = L3(wh, col("#e9d6b8"), 0.3 + n); /* 火焰一样的红褐条纹，从壳顶往两侧淌，靠近壳口就没有了 */
        const lean = 0.55 * (1 - a) + 0.09 * F(th * 1.4, a * 4, 2, 3, 9) * 3, f = Math.sin((th + lean) * 9.2 + 1.6 * F(th * 2.2, a * 3, 1, 3, 4) * 2), wd = lerp(-0.15, 0.62, smooth(1, 0.22, a)); let k = smooth(wd - 0.1, wd + 0.14, f) * smooth(0.95, 1.7, th + n * 1.2) * smooth(0.16, 0.34, a + n * 0.16); c = L3(c, L3(rd, rd2, 0.3 + n + 0.3 * smooth(2, 5, th)), k); c = mk(c, 1 - 0.1 * Math.pow(Math.max(0, Math.sin(th * 52 + a * 4)), 6)); /* 壳口一圈浅，挨着头巾的里圈发黑 */ c = L3(c, blk, smooth(5.35, 5.7, th) * smooth(0.5, 0.9, a) * 0.9); c = L3(c, mk(wh, 0.72), smooth(0.26, 0.04, a) * 0.45); return { c: mk(c, 1 + 0.12 * n) }; }
      if (q.id === "hood") { let c = L3(hdc, rd2, 0.25 + n); const [d, id] = spots(p[0], p[2], 24, 3, 0.2, 0.46, 0.8, 0.1); c = L3(c, lt, smooth(1.05, 0.7, d) * (0.65 + 0.3 * id)); c = L3(c, rd2, gs(p[2], 0.004) * 0.5); return { c: mk(c, 1 + 0.6 * F(p[0] * 60, p[1] * 60, p[2] * 60, 3, 2)) }; }
      if (q.id === "arm") { let c = L3(fl, hdc, 0.25 + 0.25 * Math.sin(w * 6.28)); c = L3(c, rd2, 0.55 * smooth(0.35, 0.65, 0.5 + 0.5 * Math.sin(u * 62)) * smooth(0.12, 0.3, u)); return { c }; }
      if (q.id === "mnt") { let c = L3(fl, hdc, 0.3 + n * 1.4); const [d] = spots(p[0], p[1], 22, 8, 0.16, 0.4); c = L3(c, lt, smooth(1.1, 0.6, d) * 0.4 * smooth(0.12, 0.4, u)); c = L3(c, hdc, smooth(0.7, 1, u) * 0.6); return { c: mk(c, 1 + 0.4 * F(p[0] * 50, p[1] * 50, p[2] * 50, 3, 7)) }; }
      return { c: mk(L3(fl, lt, 0.4), 1 + n * 0.4) }; };
  },
  ammon() {
    const a = col("#c07a35"), b = col("#6a3014"), cr = col("#ecd3a0"), fl = col("#c86a4a"), fl2 = col("#7e2c24"), sp = col("#f4d9b8");
    return (q, u, w, p) => { const n = F(p[0] * 10, p[1] * 10, p[2] * 10, 4, 5), th = u * 7 * 6.283;
      if (q.id === "body") { const r = Math.pow(0.5 + 0.5 * Math.cos(th * 27), 1.4); let c = L3(b, a, 0.35 + 0.6 * r + n); c = L3(c, cr, smooth(0.72, 1, r) * 0.45 * smooth(0.25, 0.7, w)); const band = smooth(0.1, 0.5, Math.sin(th * 3.1 + 2.2 * w) + n * 1.5); c = L3(c, mk(b, 0.55), band * 0.62); c = L3(c, cr, smooth(0.35, 0.1, w) * 0.25); return { c: mk(c, 1 + 0.3 * F(p[0] * 60, p[1] * 60, p[2] * 60, 3, 3)) }; }
      if (q.id === "arm") { let c = L3(fl, fl2, 0.4 * u + 0.25 * Math.sin(w * 6.28)); const [d] = spots(u * 9, w * 3, 1.3, 4, 0.2, 0.42); c = L3(c, sp, smooth(1, 0.65, d) * 0.6); return { c }; }
      let c = L3(fl, fl2, 0.3 + n * 1.6); const [d] = spots(p[0], p[1] + p[2], 34, 6, 0.2, 0.45); c = L3(c, sp, smooth(1, 0.65, d) * 0.55); return { c: mk(c, 1 + 0.4 * F(p[0] * 60, p[1] * 60, p[2] * 60, 3, 2)) }; };
  },
  endo() {
    const wh = col("#e8dcc0"), br = col("#8a4a22"), dk = col("#40200f"), fl = col("#b45a4a"), fl2 = col("#5e2230"), sp = col("#f0cdb0");
    return (q, u, w, p, s) => { const n = F(p[0] * 9, p[1] * 16, p[2] * 16, 4, 5);
      if (q.id === "body") { let c = L3(wh, col("#cdb68c"), 0.35 + n * 1.3); /* 背上一排排折线纹，肚子浅 */ const zz = Math.abs(((w * 5.0) % 1) - 0.5) * 2, f = Math.sin(s * 6.283 * 17 + zz * 2.4 + n * 2), k = smooth(0.05, 0.4, f) * smooth(0.36, 0.62, w + n * 0.2); c = L3(c, L3(br, dk, 0.4 + n), k); c = L3(c, dk, smooth(0.75, 1, w) * 0.35); c = mk(c, 1 - 0.18 * Math.pow(0.5 + 0.5 * Math.cos(s * 6.283 * 34 + 3.14), 6)); return { c: mk(c, 1 + 0.35 * F(p[0] * 50, p[1] * 50, p[2] * 50, 3, 3)) }; }
      if (q.id === "arm") { let c = L3(fl, fl2, 0.5 * u + 0.25 * Math.sin(w * 6.28)); const [d] = spots(u * 9, w * 3, 1.3, 4, 0.2, 0.42); c = L3(c, sp, smooth(1, 0.65, d) * 0.5); return { c }; }
      let c = L3(fl, fl2, 0.4 + n * 1.6); const [d] = spots(p[0], p[1] + p[2], 60, 6, 0.2, 0.45); c = L3(c, sp, smooth(1, 0.65, d) * 0.5); return { c: mk(c, 1 + 0.4 * F(p[0] * 60, p[1] * 60, p[2] * 60, 3, 2)) }; };
  },
});
/* ---------------- 鱼 ---------------- */
const { scales, rays, te2, socket, gillP, clamp } = KIT;
Object.assign(EYES, { coela: { iris: "#9fd0a8", pu: 0.5 }, sturg: { iris: "#b8a070", pu: 0.45 }, lampr: { iris: "#c8ccc4", pu: 0.45 }, dunk: { iris: "#a88848", pu: 0.4 }, trilo: { iris: "#5a3a18", pu: 0.0 }, anoma: { iris: "#2c3a4a", pu: 0.0 }, euryp: { iris: "#3a2a16", pu: 0.0 } });
const slit = (c, p, P, w = 0.002, k = 0.85) => { let y = 9; for (let i = 0; i < P.length - 1; i++) if (p[0] <= P[i][0] && p[0] >= P[i + 1][0]) { const t = (P[i][0] - p[0]) / (P[i][0] - P[i + 1][0]); y = P[i][1] + (P[i + 1][1] - P[i][1]) * t; } return L3(c, BLK, gs(p[1] - y, w) * k); };
Object.assign(SKIN, {
  coela() {
    const bl = col("#3d4e63"), dk = col("#1d2836"), lt = col("#6d8094"), wh = col("#cfd0cd");
    return (q, u, w, p, s, t) => { const n = F(p[0] * 7, p[1] * 7, p[2] * 7, 4, 3); let c = L3(bl, dk, 0.4 + n * 1.2);
      const [d, id] = spots(p[0] + 0.02 * F(p[0] * 20, p[1] * 20, 0, 2, 5), p[1] + p[2] * 0.3, 21, 21, 0.14, 0.46, 0.9, 0.3), blot = smooth(1.12, 0.8, d + 0.5 * F(p[0] * 30, p[1] * 30, p[2] * 9, 3, 8)) * (0.55 + 0.4 * id);
      if (q.id === "body") { const [h, r] = scales(p[0], t * 0.085, 62, 1.1); c = mk(c, 0.8 + 0.32 * h + 0.12 * r); c = L3(c, lt, 0.25 * smooth(0.2, -0.8, t)); c = L3(c, wh, blot * smooth(0.02, 0.12, s)); if (s < 0.27) { c = mk(c, 1 + 0.35 * F(p[0] * 40, p[1] * 40, p[2] * 40, 3, 6)); c = L3(c, dk, gs(s - 0.262 + 0.05 * Math.abs(t + 0.1), 0.004) * smooth(-1.1, -0.7, t) * smooth(1.0, 0.7, t) * 0.8); } c = slit(c, p, [[0.499, -0.026], [0.47, -0.034], [0.43, -0.045], [0.4, -0.048]], 0.0022); c = socket(c, p, 0.425, 0.022, 0.0165, 0.5); return { c }; }
      const e = q.sheet ? w : u; if (q.sheet) c = mk(c, rays(u, w, q.id === "dor" ? 4 : 12, 0.45)); else { const k = smooth(0.42, 0.62, u); const [h] = scales(u * 0.4, w * 0.3, 40, 1); c = mk(c, lerp(0.8 + 0.3 * h, 0.7 + 0.5 * Math.pow(Math.abs(Math.cos(w * 40)), 4), k)); } c = L3(c, wh, blot * 0.8 * smooth(1, 0.5, e)); return { c }; };
  },
  sturg() {
    const bk = col("#4a4a48"), md = col("#74706a"), wh = col("#dcd6c8"), bone = col("#b9ae98"), dk = col("#26262a");
    return (q, u, w, p, s, t) => { const n = F(p[0] * 8, p[1] * 10, p[2] * 10, 4, 3);
      if (q.id === "body") { let c = L3(md, bk, smooth(0.1, 0.9, t) * 0.8 + n); c = L3(c, wh, smooth(-0.18, -0.55, t + n * 0.3)); c = mk(c, 1 + 0.5 * F(p[0] * 70, p[1] * 70, p[2] * 70, 3, 5)); /* 腹侧那一行骨板 */ if (s > 0.22 && s < 0.66) { const f = ((s - 0.22) / 0.042) % 1, r = Math.hypot((f - 0.5) * 1.5, (t + 0.72) * 4.2); c = L3(c, bone, smooth(0.62, 0.42, r) * 0.75); c = L3(c, dk, gs(r - 0.62, 0.09) * 0.4); } /* 头顶的骨片缝 */ if (s < 0.22) { c = L3(c, bone, 0.1 * smooth(0.1, 0.6, t)); c = L3(c, dk, (gs(s - 0.2, 0.003) + gs(s - 0.125 - 0.02 * Math.abs(t - 0.8), 0.002)) * smooth(0, 0.3, t) * 0.5); c = L3(c, dk, gs(s - 0.212 + 0.03 * (t + 0.2) ** 2, 0.003) * smooth(-0.9, -0.6, t) * smooth(0.5, 0.3, t) * 0.8); } c = L3(c, BLK, smooth(0.0045, 0.002, Math.hypot(p[0] - 0.415, p[1] - 0.006)) * 0.8); if (p[1] < 0) c = L3(c, dk, smooth(1.1, 0.8, Math.hypot((p[0] - 0.375) / 0.009, p[2] / 0.018)) * 0.6); return { c: socket(c, p, 0.392, 0.009, 0.0058, 0.4) }; }
      if (q.id === "scu") return { c: mk(L3(bone, bk, 0.2 + 0.3 * smooth(0.3, 0, w)), 1 + 0.4 * F(p[0] * 90, p[1] * 90, p[2] * 90, 3, 2)) }; if (q.id === "brb") return { c: L3(md, wh, 0.4) };
      let c = L3(md, bk, 0.55 + n); const e = te2(w); c = mk(c, 0.82 + 0.3 * Math.pow(Math.abs(Math.cos(e * 26 + u * 6)), 3)); c = L3(c, wh, 0.35 * smooth(0.75, 1, e)); return { c }; };
  },
  lampr() {
    const bk = col("#4b4a3a"), md = col("#7f7d64"), wh = col("#d8d6c4"), dk = col("#201f1a"), pk = col("#c98a7a");
    return (q, u, w, p, s, t) => { const n = F(p[0] * 14, p[1] * 20, p[2] * 20, 3, 3);
      if (q.id === "body") { let c = L3(md, bk, smooth(-0.1, 0.8, t) + n); c = L3(c, wh, smooth(-0.35, -0.85, t + n * 0.4)); for (let i = 0; i < 7; i++) { const r = Math.hypot((p[0] - 0.408 + i * 0.0175) * 1.3, p[1] + 0.001); c = L3(c, dk, smooth(0.0042, 0.0026, r) * 0.95); c = L3(c, wh, gs(r - 0.0052, 0.0012) * 0.25); } /* 圆嘴：一圈软边，里面一圈圈小尖齿 */ if (s < 0.0035) { const r = Math.hypot(p[1] + 0.004, p[2]) / 0.0185; c = L3(pk, dk, smooth(0.75, 0.2, r)); const a = Math.atan2(p[2], p[1]), k = Math.pow(0.5 + 0.5 * Math.cos(a * 12 + r * 9), 4) * Math.pow(0.5 + 0.5 * Math.cos(r * 21), 2); c = L3(c, col("#e8b85a"), k * smooth(1, 0.8, r) * 0.9); } return { c: socket(mk(c, 1 + 0.2 * n), p, 0.437, 0.009, 0.0062, 0.4) }; }
      return { c: mk(L3(md, bk, 0.5 + 0.4 * w), 0.85 + 0.25 * Math.pow(Math.abs(Math.cos(u * 60)), 4)) }; };
  },
  dunk() {
    const bk = col("#4c3b2a"), md = col("#8a6a44"), wh = col("#dccba6"), dk = col("#241a14"), bone = col("#c9a876"), jw = col("#e9dcc0"), gn = col("#4e5a48");
    return (q, u, w, p, s, t) => { const n = F(p[0] * 6, p[1] * 6, p[2] * 6, 4, 3);
      if (q.id === "body") { const arm = smooth(0.424, 0.416, s); let c = L3(md, L3(bk, gn, 0.35 + n), smooth(-0.2, 0.7, t + n * 0.5)); c = L3(c, wh, smooth(-0.4, -0.85, t + n * 0.4));
        if (arm > 0.5) { c = L3(c, bone, 0.3); c = mk(c, 0.86 + 0.34 * smooth(0.9, 0.3, spots(p[0], t * 0.13, 150, 9, 0.3, 0.55)[0]) + 0.3 * n); /* 骨甲之间的缝 */ const seam = (d, w0 = 0.0026) => { c = L3(c, dk, gs(d, w0) * 0.8); c = L3(c, bone, gs(d - w0 * 2.4, w0) * 0.3); }; seam(s - 0.207 - 0.012 * Math.sin(t * 2)); if (s < 0.207) { seam((t - 0.62 - 1.6 * (s - 0.1)) * 0.11); seam((s - 0.125 - 0.03 * t) * smooth(0.4, 0.7, t) + (t < 0.4 ? 1 : 0)); if (t < 0.55) seam(Math.hypot(p[0] - 0.432, p[1] - 0.042) - 0.031 - 0.004 * Math.sin(t * 9)); } else { seam((t - 0.55 + 0.6 * (s - 0.3)) * 0.13); seam((t + 0.5) * 0.13); seam((s - 0.31 + 0.05 * t) * (t > -0.5 && t < 0.5 ? 1 : 9)); } }
        else { c = mk(c, 1 + 0.45 * F(p[0] * 60, p[1] * 60, p[2] * 60, 3, 5)); const b = Math.sin(p[0] * 46 + 1.4 * n + t * 0.6); c = L3(c, dk, smooth(0.1, 0.7, b) * smooth(-0.35, 0.2, t) * 0.45); }
        /* 嘴 */ { const y = p[1] - (-0.052 + (0.5 - p[0]) * 0.12), k = gs(y, 0.0075) * smooth(0.165, 0.14, s); c = L3(c, [0.02, 0.008, 0.007], k); } return { c: socket(c, p, 0.432, 0.042, 0.0135, 0.55) }; }
      if (q.id === "jaw") { let c = L3(jw, bone, smooth(0.5, 0, u) * 0.6 + n); return { c: mk(c, 1 + 0.15 * F(p[0] * 90, p[1] * 90, 0, 3, 4)) }; }
      let c = L3(L3(md, bk, 0.6), gn, 0.3 + n); const e = te2(w); c = mk(c, 0.85 + 0.25 * Math.pow(Math.abs(Math.cos(e * 22 + u * 5)), 3)); c = L3(c, dk, smooth(0.7, 1, u) * 0.4); if (q.pair && w > 0.5) c = L3(c, wh, 0.35); return { c }; };
  },
  trilo() {
    const a = col("#6b4a2a"), b = col("#2e1f14"), g = col("#c08a3e"), r = col("#a0482a");
    return (q, u, w, p) => { const n = F(p[0] * 14, p[1] * 14, p[2] * 14, 4, 3), ch = chitin(p, 1); if (q.id === "ktop") { let c = L3(a, b, 0.35 + n * 1.3); const x0 = 0.075; if (p[0] < x0) { const f = ((x0 - p[0]) / 0.03) % 1; c = L3(c, g, smooth(0.35, 0.6, f) * smooth(0.95, 0.75, f) * 0.6); c = L3(c, b, Math.pow(Math.abs(Math.cos(3.14159 * f)), 10) * 0.75); } else { const [d] = spots(p[0], p[2], 60, 4, 0.2, 0.45); c = L3(c, g, smooth(1, 0.5, d) * 0.55); } c = L3(c, r, smooth(0.75, 1, u) * 0.45); return { c: mk(c, ch) }; } if (q.id === "kbot") return { c: mk(L3(a, b, 0.5), ch) }; let c = L3(q.id === "ant" ? r : g, b, q.id === "leg" ? 0.55 : 0.2 + 0.3 * u); if (q.id === "ant") c = L3(c, g, 0.5 * smooth(0, 1, Math.sin(u * 70))); return { c: mk(c, ch) }; };
  },
  anoma() {
    const rd = col("#a23a22"), dk = col("#3a1220"), or = col("#e08a3c"), cr = col("#f2d9a8"), tl = col("#2f6a72");
    return (q, u, w, p, s) => { const n = F(p[0] * 10, p[1] * 14, p[2] * 14, 4, 3);
      if (q.id === "body") { let c = L3(rd, dk, 0.3 + n * 1.2); if (s > 0.18) { const f = ((s - 0.18) / 0.0585) % 1; c = L3(c, or, smooth(0.3, 0.55, f) * smooth(0.95, 0.7, f) * 0.55 * smooth(0.4, 0.7, w)); c = L3(c, dk, Math.pow(Math.abs(Math.cos(3.14159 * f)), 12) * 0.7); } else { const [d] = spots(p[0], p[2], 40, 4, 0.2, 0.45); c = L3(c, or, smooth(1, 0.5, d) * 0.6); } c = L3(c, cr, smooth(0.4, 0.15, w) * 0.6); return { c: mk(c, chitin(p, 0.7)) }; }
      if (q.id === "flp" || q.id === "tfn") { const e = te2(w); let c = L3(rd, dk, 0.25 + n); c = L3(c, or, smooth(0.35, 0.95, u) * 0.75); c = L3(c, cr, smooth(0.86, 1, u) * 0.6); c = L3(c, dk, 0.6 * Math.pow(Math.abs(Math.cos(e * 20 + u * 3)), 6) * smooth(1, 0.6, u)); c = L3(c, tl, gs(u - 0.62, 0.07) * 0.55); return { c: mk(c, chitin(p, 0.5)) }; }
      if (q.id === "app") { const f = 0.5 + 0.5 * Math.cos(u * 6.283 * 13); let c = L3(rd, dk, 0.3 + n); c = L3(c, or, f * 0.6); return { c: mk(c, chitin(p, 0.7)) }; } if (q.id === "spn") return { c: L3(or, dk, 0.2 + 0.7 * u) };
      return { c: mk(L3(rd, dk, 0.35 + n), chitin(p, 0.6)) }; };
  },
  euryp() {
    const a = col("#6e5c3a"), b = col("#30281a"), g = col("#b8963f"), r = col("#7a4a24");
    return (q, u, w, p) => { const n = F(p[0] * 10, p[1] * 10, p[2] * 10, 4, 3), ch = chitin(p, 1); let c = L3(a, b, 0.35 + n * 1.3); if (q.id === "abd") { const f = (((0.22 - p[0]) / 0.49) * 12) % 1; c = L3(c, g, smooth(0.6, 0.85, f) * 0.45); c = L3(c, b, Math.pow(Math.abs(Math.cos(3.14159 * f)), 14) * 0.8); const k = Math.abs(((f * 3) % 1) - 0.5), z = Math.abs(((Math.abs(p[2]) * 60) % 1) - 0.5); c = L3(c, b, smooth(0.25, 0.1, Math.hypot(k, z)) * 0.3); c = L3(c, r, smooth(0.35, 0.1, w) * 0.5); return { c: mk(c, ch) }; } if (q.id === "ktop") { c = L3(c, g, smooth(0.8, 1, u) * 0.6 + smooth(0.1, 0, w) * 0.4); const [d] = spots(p[0], p[2], 60, 4, 0.15, 0.35); c = L3(c, g, smooth(1, 0.5, d) * 0.4); return { c: mk(c, ch) }; } if (q.id === "kbot") return { c: mk(L3(r, b, 0.3 + n), ch) }; c = L3(c, r, 0.4); if (q.id === "pdl") c = L3(c, g, smooth(0.6, 1, u) * 0.5); if (q.id === "leg") c = L3(c, b, Math.pow(Math.abs(Math.sin(u * 9.4)), 10) * 0.6); return { c: mk(c, ch) }; };
  },
});
void N; void gillP; void clamp;
