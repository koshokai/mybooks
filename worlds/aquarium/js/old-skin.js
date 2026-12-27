/* 远古厅的皮肤画法：只在烘焙贴图时用，运行时不载入。写法见 fauna-skin.js。
   活着的几种用真照片；化石里的动物没有照片，拿活着的近亲或真化石的照片拼：菊石的肋纹是一块真菊石，邓氏鱼的骨甲是鲟鱼头上的骨板，三叶虫和板足鲎的壳是等足虫和鲎的壳 */
import { SKIN, EYES, KIT } from "./fauna-skin.js";
const { L3, mk, gs, N, F, te2, rays, col, smooth, lerp, clamp } = KIT;
const dec = new Float32Array(256).map((_, i) => { const x = i / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
const fr = (x) => x - Math.floor(x), tri = (x) => 1 - Math.abs(fr(x * 0.5) * 2 - 1), lum = (c) => c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07;
/* 照片拉直成的长条（来源见 assets/fish/CREDITS.md）：P(名字)(u 头→尾, v 肚→背) → 线性颜色；DET → 只取明暗，平均是 1 */
const P = (n) => { const S = (KIT.strips || {})[n]; if (!S) return () => [0.5, 0.45, 0.4]; const { w: W, h: H, d: D } = S; return (u, v) => { const x = clamp(u, 0, 1) * (W - 1), y = (1 - clamp(v, 0, 1)) * (H - 1), x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), fx = x - x0, fy = y - y0, o = [0, 0, 0]; for (let k = 0; k < 3; k++) o[k] = (dec[D[(y0 * W + x0) * 4 + k]] * (1 - fx) + dec[D[(y0 * W + x1) * 4 + k]] * fx) * (1 - fy) + (dec[D[(y1 * W + x0) * 4 + k]] * (1 - fx) + dec[D[(y1 * W + x1) * 4 + k]] * fx) * fy; return o; }; };
const mean = (f) => { let m = 0; for (let i = 0; i < 400; i++) m += lum(f(fr(i * 0.618), fr(i * 0.383))) / 400; return m; };
const DET = (n) => { const S = (KIT.strips || {})[n], f = P(n); if (!S) return () => 1; const m = mean(f); return (u, v, k = 1) => 1 + k * (Math.min(3, lum(f(tri(u), tri(v))) / m) - 1); };
const sat = (c, k) => { const y = lum(c); return c.map((x) => Math.max(0, y + (x - y) * k)); }, mul = (c, d) => c.map((x, i) => x * d[i]), tint = (c, d, y0) => mk(d, lum(c) / y0);
const up = (w) => 0.5 + 0.5 * Math.sin(w * 6.2832), hv = (t) => 0.5 * (t / 3.1416 + 0.5) + 0.25 * (Math.sin(t) + 1), hyp = Math.hypot;
/* 眼睛：不画成一圈一圈，虹膜里有细丝和深浅 */
Object.assign(EYES, { horsecrab: { iris: "#3a2f1c", pu: 0.0 }, nautilus: { iris: "#b59a78", pu: 0.15 }, ammon: { iris: "#a08a62", pu: 0.3 }, endo: { iris: "#94805c", pu: 0.3 }, coela: { f: (x, y, u) => { const c = P("coe.eye")(0.5 + (x - 0.5) * 0.94, 0.5 + (y - 0.5) * 0.94); return L3(mk(c, 0.75), [0.012, 0.012, 0.014], smooth(0.86, 1, u) * 0.8); } }, sturg: { iris: "#8a7a58", pu: 0.5 }, lampr: { iris: "#a7aeb0", pu: 0.5 }, dunk: { iris: "#6e5c36", pu: 0.45 }, trilo: { iris: "#3a2c1c", pu: 0.0 }, anoma: { f: (x, y, u) => { const n = F(x * 9, y * 9, 1, 3, 4), g = 0.5 + 0.5 * Math.cos(x * 88) * Math.cos(y * 88); return mk(L3([0.026, 0.027, 0.02], [0.105, 0.088, 0.05], clamp(0.25 + 1.6 * n + 0.5 * smooth(0.5, 1, u), 0, 1)), 0.7 + 0.5 * g); } }, euryp: { iris: "#2e2516", pu: 0.0 } });
/** 头足类的软体：章鱼的皮 */
const flesh = (hd, pl = [0.52, 0.40, 0.30]) => { const A = P("oct.a"), B = P("oct.b"), H = P("oct.w"), a0 = mean(A), b0 = mean(B), h0 = mean(H); return (q, u, w, p) => { if (q.id === "arm") { const c = B(tri(u * 2.2 + 0.2 + w), up(w)); return mk(L3(tint(c, L3(hd, pl, 0.45), b0), sat(c, 0.6), 0.25), lerp(0.95, 0.75, u) * (0.86 + 0.14 * Math.cos(u * 6.283 * 16))); }
  if (q.id === "hood") { const c = H(tri(p[0] * 2.3 + 0.36), tri(p[2] * 3.4 + 0.52)), n = F(p[0] * 13, p[2] * 13, 2, 3, 8), k = smooth(0.06, 0.2, n) * 0.6; return mk(L3(L3(tint(c, hd, h0), c, 0.18), tint(c, pl, h0), k), 0.95); }
  const c = A(tri(p[0] * 3 + 0.3), tri((p[1] + 0.35) * 3 + Math.abs(p[2]) * 1.6)); return L3(tint(c, L3(hd, pl, 0.4), a0), mul(c, [1.1, 0.9, 0.78]), 0.45); }; };

Object.assign(SKIN, {
  /* 鲎：背甲、腹面、尾剑、步足、鳃叶都是照片 */
  horsecrab() {
    const K = P("hc.top"), O = P("hc.op"), Kb = P("hc.kb"), Ob = P("hc.ob"), T = P("hc.tel"), G = P("hc.gil"), wm = [1.6, 1.22, 0.86], gl = mean(G), dry = (c) => mk(L3(c, [0.09, 0.055, 0.03], 0.25), 1 / (1 + 2.2 * Math.max(0, lum(c) - 0.16) / 0.16));
    return (q, u, w, p) => { const z = Math.abs(p[2]), g = 1 + 0.1 * N(p[0] * 90, z * 90, 1, 5), inx = (x, z1, cx, k) => [cx + (x - cx) * k, z1 * k], ol = (c, g, p) => { const n = F(p[0] * 7, p[1] * 7, p[2] * 7, 3, 3), d = sat(mk(c, 1 / (1 + 1.5 * Math.max(0, lum(c) - 0.24) / 0.24)), 0.75); /* 照片里是晒干的壳，泡在水里更深、更偏橄榄 */ return mk(L3([d[0] * 0.86, d[1] * 0.92, d[2] * 0.8], tint(c, [0.058, 0.052, 0.026], 0.16), 0.45), 0.62 * g * (1 + 0.9 * n)); }; let c;
      if (q.id === "ktop") { const [X, Z] = inx(p[0], z, 0.24, 0.982); c = K((0.5 - X) / 0.45, Z / 0.262); return { c: ol(c, g, p) }; }
      if (q.id === "otop") { const [X, Z] = inx(p[0], z, 0.09, 0.968); c = O((0.22 - X) / 0.274, Z / 0.153); return { c: mk(ol(c, g, p), 1 - 0.35 * smooth(0.165, 0.19, p[0])) }; }
      if (q.id === "kbot") { const [X, Z] = inx(p[0], z, 0.24, 0.97); return { c: dry(mul(Kb((0.5 - X) / 0.45, Z / 0.262), wm)) }; } if (q.id === "obot") { const [X, Z] = inx(p[0], z, 0.09, 0.93); return { c: dry(mul(Ob((0.24 - X) / 0.294, Z / 0.153), wm)) }; }
      if (q.id === "leg") return { c: mk(L3(T(0.1 + 0.8 * u, 0.2 + 0.6 * up(w)), [0.07, 0.036, 0.018], 0.5), (1 - 0.35 * Math.pow(Math.abs(Math.sin(u * 9.4)), 12)) * g) }; if (q.id === "gil") return { c: mk(tint(G(tri(u * 1.6), 0.2 + 0.6 * tri(w * 2)), [0.105, 0.058, 0.034], gl), (0.75 + 0.5 * N(p[0] * 40, p[1] * 40, p[2] * 40, 7) + 0.25) * (1 - 0.3 * smooth(0.75, 1, u))) };
      if (q.id === "tel") return { c: mk(sat(T(0.03 + 0.95 * u, 0.1 + 0.8 * up(w)), 0.7), 0.62) }; return { c: mk(T(0.1 + 0.5 * u, 0.3 + 0.4 * up(w)), 0.95) }; };
  },
  /* 壳上的火焰纹取自两只真的鹦鹉螺壳：往壳口去越来越白 */
  nautilus() {
    const A = P("nau.f"), B = P("nau.v"), C = P("nau.w"), W = P("nau.wh"), fl = flesh([0.30, 0.105, 0.055]), wh = [0.62, 0.55, 0.44];
    return (q, u, w, p) => { if (q.id !== "body") { if (q.id === "cal") return { c: mk(wh, 0.8 + 0.3 * N(p[0] * 60, p[1] * 60, 0, 4)) }; let c = fl(q, u, w, p); if (q.id === "hood") c = mk(c, 1 - 0.3 * gs(p[2], 0.004)); if (q.id === "fun") c = mk(c, 0.62); return { c }; }
      const th = q.at(u) + 0.10 * F(w * 3, u * 9, 1, 3, 4), n = 0.12 * F(th * 2, w * 4, 3, 3, 5), v = clamp(w * 1.02 - 0.02, 0, 1); let c = W(tri(th * 0.9), tri(w * 1.3)); const put = (d, a, b, f) => { const k = smooth(a, b, th + n) * f; if (k > 0) c = L3(c, d, k); };
      const F1 = A(clamp((th - 0.55) / 2.0, 0, 1), v), F2 = B(clamp((th - 2.5) / 1.5, 0, 1), (v - 0.24) / 0.76), F3 = C(tri((th - 3.95) / 1.7), v); put(F1, 0.55, 0.75, 1); put(F2, 2.46, 2.62, 1); put(L3(F2, W(0.5, 0.5), 0.0), 2.6, 2.7, smooth(0.12, 0.34, w + 2 * n)); if (w < 0.36) { const k = smooth(0.34, 0.14, w + 2 * n) * smooth(2.5, 2.7, th) * smooth(4.3, 4.0, th); c = L3(c, W(tri(th), w), k); } put(F3, 3.95, 4.15, 1);
      c = mk(c, 0.82 * (1 - 0.35 * smooth(0.16, 0.0, w)) * (1 - 0.05 * Math.pow(Math.max(0, Math.sin(th * 58 + w * 5)), 5))); /* 挨着头巾的地方，前一圈壳上留着一片黑 */ c = L3(c, [0.02, 0.018, 0.017], smooth(5.5, 5.85, th + n) * smooth(0.55, 0.75, w) * 0.9); return { c }; };
  },
  /* 肋和纹理是一块真菊石化石的，颜色照着活螺壳：肋上浅、沟里深，外加几片淡淡的褐色火焰 */
  ammon() {
    const A = P("amm.rib"), I = P("amm.in"), a0 = mean(A), i0 = mean(I), B = P("nau.v"), b0 = mean(B), fl = flesh([0.20, 0.10, 0.06], [0.36, 0.25, 0.18]), lo = [0.085, 0.04, 0.018], hi = [0.55, 0.42, 0.27];
    return (q, u, w, p) => { if (q.id === "cal") return { c: mk(lo, 1.6) }; if (q.id !== "body") return { c: fl(q, u, w, p) }; const th = q.at(u), o = smooth(6.9, 6.1, th), n = F(p[0] * 9, p[1] * 9, p[2] * 9, 3, 5), v = clamp(0.03 + 0.95 * w, 0, 1), a = lum(A(0.985 - 0.97 * tri(th / 5.236), v)) / a0, i = lum(I(tri((th - 6.28) / 4.4), v)) / i0, l = lerp(i, a, o); let c = L3(lo, hi, clamp(0.42 + 1.05 * (l - 1) + 0.5 * n, 0, 1)); const f = lum(B(tri(th * 0.42), 0.3 + 0.7 * w)) / b0; c = mul(c, L3([1, 1, 1], [0.66, 0.42, 0.27], smooth(1.08, 0.7, f) * 0.75 * smooth(0.2, 0.55, w))); const rb = Math.pow(0.5 + 0.5 * Math.cos(th * 27), 1.3), kr = smooth(17, 9, th) * smooth(0.05, 0.3, w); return { c: mk(c, (0.92 + 0.14 * (l - 1)) * (1 - 0.3 * smooth(0.18, 0, w)) * (1 + kr * (0.66 * rb - 0.4))) }; };
  },
  endo() {
    const C = P("nau.w"), B = P("nau.v"), W = P("nau.wh"), fl = flesh([0.24, 0.10, 0.065], [0.40, 0.28, 0.2]);
    return (q, u, w, p, s, t) => { if (q.id !== "body") return { c: fl(q, u, w, p) }; const v = hv(t), x = -Math.log(1.06 - s) * 1.55, n = F(p[0] * 9, p[1] * 16, p[2] * 16, 4, 5), k = smooth(0.24, 0.5, v + 0.5 * n); let c = L3(W(tri(x * 2), v), L3(C(tri(x), 0.1 + 0.9 * v), B(tri(x * 1.1), 0.2 + 0.8 * v), smooth(-0.1, 0.1, Math.sin(x * 2.1) + n)), k); c = mk(sat(c, 0.85), 0.78 * (1 + 0.25 * n) * (1 - 0.12 * Math.pow(0.5 + 0.5 * Math.cos(s * 6.283 * 34 + 3.14), 6))); return { c }; };
  },
});
/* ---------------- 鱼 ---------------- */
const slit = (c, p, Q, w = 0.002, k = 0.85) => { let y = 9; for (let i = 0; i < Q.length - 1; i++) if (p[0] <= Q[i][0] && p[0] >= Q[i + 1][0]) { const t = (Q[i][0] - p[0]) / (Q[i][0] - Q[i + 1][0]); y = Q[i][1] + (Q[i + 1][1] - Q[i][1]) * t; } return L3(c, mk(c, 0.18), gs(p[1] - y, w) * k); };
Object.assign(SKIN, {
  /* 头骨、鳞片、肉鳍用澳洲肺鱼（和它一样是肉鳍鱼）的照片，颜色换成活矛尾鱼的灰蓝，白斑一片片落在鳞上 */
  coela() {
    const H = P("lun.hd"), S = P("lun.sc"), B = P("lun.be"), N_ = P("lun.fin"), h0 = mean(H), s0 = mean(S), n0 = mean(N_), D = DET("lun.sc"), bl = [0.052, 0.070, 0.098], wh = [0.44, 0.43, 0.41];
    return (q, u, w, p, s, t) => { const v = hv(t), a = p[0] * 36, b = (q.id === "body" ? t * 0.085 : p[1] + p[2] * 0.4) * 36, m = F(a, b, 1.3, 2, 8) + 0.35 * F(a * 0.45, b * 0.45, 4, 2, 6), hf = F(p[0] * 60, p[1] * 60, p[2] * 60, 3, 4), n = F(p[0] * 7, p[1] * 7, p[2] * 7, 4, 3); const blot = smooth(0.17, 0.29, m + 0.3 * hf + 0.05 * (D(tri((s - 0.2) / 0.45), v, 1) - 1));
      if (q.id === "body") { const hd = smooth(0.3, 0.26, s), sc = S(tri((s - 0.2) / 0.45), 0.04 + 0.94 * v), hc = H(0.12 + 0.84 * clamp(s / 0.3, 0, 1), 0.06 + 0.9 * v), l = lerp(lum(sc) / s0, lum(hc) / h0, hd); let c = mk(L3(bl, sat(hd > 0.5 ? hc : sc, 0.5), 0.14), l * (1 + 0.8 * n)); c = L3(c, mk(wh, (0.28 + 0.72 * l) * (1 + 0.7 * hf)), blot * (0.66 + 1.1 * n) * smooth(0.03, 0.12, s)); c = mk(c, 1 + 0.5 * hf); void B; c = slit(c, p, [[0.499, -0.026], [0.47, -0.034], [0.43, -0.045], [0.4, -0.048]], 0.0018); return { c: mk(c, 1 - 0.45 * smooth(0.028, 0.017, hyp(p[0] - 0.425, p[1] - 0.022))) }; }
      const e = q.sheet ? w : u, c0 = q.sheet ? N_(0.15 + 0.8 * w, tri(u * 2.2)) : N_(0.04 + 0.92 * u, 0.08 + 0.84 * te2(w)); let c = mk(L3(bl, sat(c0, 0.5), 0.12), (lum(c0) / n0) * (q.sheet ? rays(u, w, q.id === "dor" ? 5 : 15, 0.4) : lerp(D(u * 0.6, te2(w) * 0.5 + 0.2, 1), rays(te2(w), u, 13, 0.4), smooth(0.4, 0.62, u))) * (1 + 0.5 * hf)); c = L3(c, mul(wh, [0.75, 0.75, 0.75]).map((x) => x * (lum(c0) / n0) * (1 + 0.7 * hf)), blot * 0.6 * smooth(1.02, 0.5, e)); return { c }; };
  },
  /* 整条身子是一条鲟鱼的侧面照：背上、体侧的骨板都在照片里 */
  sturg() {
    const B = P("st.body"), D = P("st.dor"), C = P("st.pec"), T = P("st.tail"), S = P("st.scu"), Hd = DET("st.hide"), md = [0.105, 0.09, 0.068], wh = [0.38, 0.35, 0.3];
    return (q, u, w, p, s, t) => { const g = Hd(p[0] * 9, p[1] * 14 + p[2] * 9, 0.22);
      if (q.id === "body") { const v = hv(t); let c = B(0.012 + 0.975 * s, clamp(0.02 + 0.93 * v, 0.03, 0.95)); c = L3(c, md, smooth(0.12, 0.0, s) * smooth(0.35, 0.6, v) * 0.5); c = L3(c, wh, smooth(0.2, 0.04, v) * 0.6); c = mk(sat(c, 0.82), 0.82 * g); if (p[1] < 0) c = L3(c, mk(c, 0.35), smooth(1.1, 0.8, hyp((p[0] - 0.375) / 0.009, p[2] / 0.018)) * 0.7); c = L3(c, mk(c, 0.2), smooth(0.0042, 0.002, hyp(p[0] - 0.415, p[1] - 0.006)) * 0.8); return { c: mk(c, 1 - 0.3 * smooth(0.011, 0.006, hyp(p[0] - 0.392, p[1] - 0.009))) }; }
      if (q.id === "scu") return { c: mk(L3(sat(S(0.1 + 0.35 * u, 0.35 + 0.5 * up(w)), 0.6), [0.26, 0.18, 0.1], 0.55), 0.75) }; if (q.id === "brb") return { c: mk(wh, 0.6) }; const e = te2(w); if (q.id === "dor" || q.id === "anal") return { c: mk(D(0.06 + 0.84 * e, 0.08 + 0.8 * u), 0.72 * rays(e, u, 14, 0.12) * g) }; if (q.pair) return { c: mk(w > 0.5 ? L3(C(0.05 + 0.9 * e, 0.05 + 0.8 * u), wh, 0.35) : C(0.05 + 0.9 * e, 0.05 + 0.8 * u), 0.72 * rays(e, u, 15, 0.12) * g) }; return { c: mk(T(0.03 + 0.85 * u, 0.9 - 0.8 * e), 0.8 * rays(e, u, 9, 0.1) * g) }; };
  },
  /* 眼睛、七个鳃孔、青黑的背都是照片里那一条的；圆嘴是另一条贴在玻璃上拍的 */
  lampr() {
    const B = P("lam.body"), M = P("lam.disc"), D = P("lam.dor"), sx = (s) => (s < 0.065 ? s * 1.27 : s < 0.095 ? 0.0826 + (s - 0.065) * 1.25 : s < 0.203 ? 0.12 + (s - 0.095) * 0.852 : 0.212 + (s - 0.203) * 0.98);
    return (q, u, w, p, s, t) => { const n = F(p[0] * 30, p[1] * 60, p[2] * 60, 3, 3);
      if (q.id === "body") { if (s < 0.0035) { const c = M(0.52 + (p[2] / 0.0185) * 0.44, 0.5 + ((p[1] + 0.004) / 0.0185) * 0.44); return { c: mk(c, 0.75) }; } const c = B(clamp(sx(s), 0.004, 0.985), 0.02 + 0.96 * hv(t)); return { c: mk(mul(c, [0.98, 0.9, 0.78]), (0.86 + 0.25 * n) * (1 - 0.3 * smooth(0.93, 1, s))) }; }
      return { c: mk(L3(D(tri(u * 1.4), 0.15 + 0.7 * w), [0.1, 0.085, 0.07], 0.35), rays(u, w, 34, 0.2)) }; };
  },
  /* 骨甲是鲟鱼头上的骨板：从中心一圈圈放射的细脊、板和板之间的深沟；后半身没有鳞，用它背上的皮 */
  dunk() {
    const R = P("du.roof"), O = P("du.op"), Y = P("du.be"), H = P("st.hide"), r0 = mean(R), o0 = mean(O), h0 = mean(H), y0 = mean(Y), X = P("lun.fin"), x0 = mean(X), bn = [0.16, 0.115, 0.07], dk = [0.066, 0.052, 0.036], wh = [0.36, 0.32, 0.26], sk = [0.092, 0.074, 0.052];
    return (q, u, w, p, s, t) => { const n = F(p[0] * 6, p[1] * 6, p[2] * 6, 4, 3), hf = F(p[0] * 50, p[1] * 50, p[2] * 50, 3, 5);
      if (q.id === "body") { const v = hv(t), arm = smooth(0.424, 0.417, s); let c;
        if (arm > 0.02) { const hd = s < 0.207, x = hd ? s / 0.207 : (s - 0.207) / 0.213, top = R(hd ? 0.03 + 0.5 * x : 0.36 + 0.6 * x, clamp((v - 0.36) / 0.72, 0, 0.88)), side = O(hd ? 0.04 + 0.92 * x : 0.96 - 0.92 * x, clamp((v - 0.02) / 0.42, 0, 1)), lt = lum(top) / r0, ls = lum(side) / o0, e = v - 0.4 - (hd ? 0.05 * Math.sin(x * 3) : 0.04 - 0.06 * x), k = smooth(-0.008, 0.008, e + 0.02 * hf); const l = lerp(ls, lt, k); c = mk(L3(L3(bn, dk, 0.25 + 0.5 * smooth(0.45, 0.95, v + 0.4 * n)), mul(k > 0.5 ? top : side, [0.8, 0.68, 0.5]), 0.3), 0.36 + 0.62 * l); const seam = (d, w0 = 0.0042) => { const g = gs(d + 0.004 * hf, w0); c = mk(c, 1 - 0.62 * g); c = mk(c, 1 + 0.22 * gs(d - w0 * 2.4, w0)); }; seam(e * 0.28); seam((s - 0.207 - 0.012 * Math.sin(t * 2)) * 0.87); if (hd && v > 0.4) seam(hyp(p[0] - 0.432, p[1] - 0.042) - 0.030 - 0.003 * Math.sin(t * 9), 0.003); c = L3(c, mk(sat(Y(tri(x * 1.5), tri(v * 6)), 0.6), 0.55), smooth(0.2, 0.05, v + 0.25 * n) * 0.75); }
        if (arm < 0.98) { const a = lum(H(tri(s * 2.2), tri(v * 1.15))) / h0; let d = mk(L3(sk, dk, smooth(0.45, 0.9, v + 0.5 * n)), a * (1 + 0.9 * n + 0.3 * hf)); d = L3(d, mk(wh, 0.6 + 0.3 * a), smooth(0.34, 0.1, v + 0.4 * n)); c = c ? L3(d, c, arm) : d; c = mk(c, 1 - 0.5 * gs(s - 0.424, 0.008)); }
        { const y = p[1] - (-0.052 + (0.5 - p[0]) * 0.12), k = gs(y, 0.006) * smooth(0.165, 0.13, s); c = L3(c, [0.03, 0.018, 0.014], k * 0.85); } void y0; return { c: mk(c, 1 - 0.5 * smooth(0.024, 0.014, hyp(p[0] - 0.432, p[1] - 0.042))) }; }
      if (q.id === "jaw") return { c: mk(L3(sat(O(0.2 + 0.5 * te2(w), 0.3 + 0.5 * u), 0.7), [0.42, 0.34, 0.22], 0.5 + 0.35 * u), 0.7 + 0.35 * u + 0.4 * hf) };
      const e = te2(w), x = lum(X(0.05 + 0.9 * u, 0.1 + 0.8 * e)) / x0, a = lum(H(tri(u * 0.8 + 0.1), tri(e * 1.3))) / h0; let c = mk(L3(sk, dk, 0.45 + n), x * (0.4 + 0.6 * a) * rays(e, u, 15, 0.22)); if (q.pair && w > 0.5) c = L3(c, wh, 0.3); return { c }; };
  },
  /* 一节一节的壳：等足虫背甲上的小坑，配上鲎壳的褐色 */
  trilo() {
    const A = DET("iso.c"), G = DET("tri.gl"), K = P("hc.top"), k0 = mean(K), T = P("hc.tel"), a = [0.105, 0.066, 0.036], b = [0.034, 0.024, 0.016], lt = [0.24, 0.165, 0.09];
    return (q, u, w, p) => { const z = Math.abs(p[2]) / 0.215, n = F(p[0] * 14, p[1] * 14, p[2] * 14, 4, 3), h = F(p[0] * 70, p[1] * 70, p[2] * 70, 3, 6); const sh = K(0.1 + 0.3 * tri(p[0] * 3 + 0.2), 0.35 + 0.6 * tri(z * 1.1));
      if (q.id === "ktop") { const x0 = 0.075; let c = L3(a, b, clamp(0.35 + n * 1.6, 0, 1)); c = L3(c, mk(sh, 0.45), 0.35); if (p[0] < x0) { const f = fr((x0 - p[0]) / 0.03), i = Math.floor((x0 - p[0]) / 0.03); c = mk(c, A(0.05 + f * 0.9 + i * 2, z * 1.3 + i * 0.37, 0.9)); c = L3(c, lt, smooth(0.62, 0.86, f) * smooth(0.99, 0.92, f) * 0.55); c = mk(c, 1 - 0.75 * Math.pow(Math.abs(Math.cos(3.14159 * f)), 14)); } else c = mk(c, G(p[0] * 7, z * 1.2, 0.9)); c = L3(c, lt, smooth(0.86, 1, u) * 0.4); return { c: mk(c, 1 + 0.7 * h) }; }
      if (q.id === "kbot") return { c: mk(L3(a, b, 0.4 + n), 1 + h) }; const c = T(0.15 + 0.7 * u, 0.2 + 0.6 * up(w)); return { c: mk(L3(c, a, 0.4), (q.id === "leg" ? 0.75 : 0.95) * (1 + 0.6 * h)) }; };
  },
  /* 壳是一只虾蛄的：灰橄榄的背甲，每节后缘一道锈红 */
  anoma() {
    const S = [P("sq.a"), P("sq.b"), P("sq.c")], C = P("sq.car"), c0 = mean(C), D = P("sq.dor"), d0 = mean(D), X = P("lun.fin"), x0 = mean(X), rs = [0.20, 0.058, 0.026], ol = [0.105, 0.088, 0.05], cr = [0.34, 0.27, 0.18];
    return (q, u, w, p, s) => { const n = F(p[0] * 10, p[1] * 14, p[2] * 14, 4, 3), h = F(p[0] * 60, p[1] * 60, p[2] * 60, 3, 6);
      if (q.id === "body") { let c; if (s > 0.18) { const f0 = (s - 0.18) / 0.0585, f = fr(f0), i = Math.floor(f0); c = S[i % 3](0.03 + 0.94 * f, 0.22 + 0.76 * w); c = L3(c, mk(ol, lum(D(0.36 + 0.6 * tri(f0 / 6), w)) / d0), 0.3); c = L3(c, rs, smooth(0.8, 0.94, f + 0.3 * h) * 0.6); c = mk(c, 1 - 0.6 * Math.pow(Math.abs(Math.cos(3.14159 * f)), 16)); } else c = C(0.06 + 0.9 * (s / 0.18), 0.35 + 0.6 * w); c = L3(c, cr, smooth(0.36, 0.12, w) * 0.55); return { c: mk(c, 0.95 * (1 + 0.7 * h + 0.6 * n)) }; }
      if (q.id === "flp" || q.id === "tfn") { const e = te2(w), x = lum(X(0.05 + 0.9 * u, 0.1 + 0.8 * e)) / x0; let c = mk(L3(ol, cr, 0.25 + 0.3 * smooth(0.2, 0.9, u)), x * rays(e, u, 12, 0.28)); c = L3(c, rs, smooth(0.72, 0.97, u + 0.4 * h) * 0.6 + 0.25 * smooth(0.25, 0, u)); return { c: mk(c, 1 + 0.5 * h + 0.6 * n) }; }
      if (q.id === "app") { const f = 0.5 + 0.5 * Math.cos(u * 6.283 * 13), c = C(0.2 + 0.6 * tri(u * 3), up(w)); return { c: mk(L3(L3(c, ol, 0.3), rs, 0.35 + 0.45 * smooth(0.45, 0.1, f)), (lum(c) / c0) * (0.7 + 0.45 * f) * (1 + 0.6 * h)) }; } if (q.id === "spn") return { c: L3(cr, rs, 0.35 + 0.5 * u) };
      return { c: mk(L3(ol, rs, 0.4 + n), 1 + 0.6 * h) }; };
  },
  euryp() {
    const K = P("hc.top"), S = [P("iso.b"), P("iso.d")], k0 = mean(K), s0 = S.map(mean), T = P("hc.tel"), a = [0.125, 0.088, 0.048], b = [0.045, 0.034, 0.022], lt = [0.26, 0.19, 0.1];
    return (q, u, w, p) => { const n = F(p[0] * 10, p[1] * 10, p[2] * 10, 4, 3), h = F(p[0] * 60, p[1] * 60, p[2] * 60, 3, 6), z = Math.abs(p[2]) / 0.122;
      if (q.id === "ktop") { const sh = K(0.1 + 0.3 * tri(p[0] * 3 + 0.2), 0.35 + 0.45 * tri(z * 1.1)); return { c: mk(L3(L3(tint(sh, a, k0), tint(sh, b, k0), clamp(0.2 + 1.6 * n, 0, 1)), mk(sh, 0.6), 0.25), (1 - 0.35 * smooth(0.86, 1, z)) * (1 + 0.6 * h)) }; }
      if (q.id === "abd") { const f0 = ((0.22 - p[0]) / 0.49) * 12, f = fr(f0), i = Math.floor(f0), j = i % 2, d = lum(S[j](j ? 0.28 + 0.7 * f : 0.4 + 0.58 * f, 0.05 + 0.9 * tri(z * 0.8 + i * 0.23))) / s0[j]; let c = mk(L3(a, b, clamp(0.3 + 1.5 * n, 0, 1)), 0.1 + 0.9 * d * d); c = L3(c, lt, smooth(0.72, 0.9, f) * smooth(1, 0.95, f) * 0.5); c = mk(c, 1 - 0.75 * Math.pow(Math.abs(Math.cos(3.14159 * f)), 16)); return { c: mk(c, (w < 0.4 ? 1.2 : 1) * (1 + 0.7 * h)) }; }
      if (q.id === "kbot") return { c: mk(L3(a, b, 0.4 + n), 1 + h) }; if (q.id === "leg" || q.id === "pad") return { c: mk(L3(T(0.15 + 0.7 * u, 0.2 + 0.6 * up(w)), a, 0.4), 0.7 * (1 - 0.4 * Math.pow(Math.abs(Math.sin(u * 9.4)), 10)) * (1 + 0.6 * h)) }; return { c: mk(L3(T(0.1 + 0.8 * u, 0.15 + 0.7 * up(w)), a, 0.35), 0.8 * (1 + 0.6 * h)) }; };
  },
});
