/* 鲸豚湾的皮肤画法：只在烘焙贴图时用，运行时不载入。写法见 fauna-skin.js */
import { SKIN, SMALLSKIN, EYES, KIT } from "./fauna-skin.js";
const { L3, mk, gs, N, F, BLK, te2, scales, rays, socket, silver, eyeP, gillP, col, smooth, rng } = KIT;
/** 鲸豚的皮肤光滑，只有很淡的水纹 */
const silk = (p, k = 1) => 1 + k * (0.1 * F(p[0] * 6, p[1] * 26, p[2] * 26, 3, 9) + 0.12 * F(p[0] * 4, p[1] * 5, p[2] * 5, 3, 2) + 0.05 * N(p[0] * 90, p[1] * 90, p[2] * 90, 5));
const blow = (c, p, x, y, r = 0.006) => (p[1] > y ? L3(c, BLK, smooth(r, r * 0.4, Math.hypot((p[0] - x + p[2] * p[2] * 26) * 1.7, p[2] * 0.75)) * 0.85) : c);
/** 嘴缝：P 是 [x, y] 折线，从吻端往嘴角 */
const gape = (c, p, P, w = 0.0013, k = 0.85, dc = BLK) => { let y = 9; for (let i = 0; i < P.length - 1; i++) if (p[0] <= P[i][0] && p[0] >= P[i + 1][0]) { const t = (P[i][0] - p[0]) / (P[i][0] - P[i + 1][0]); y = P[i][1] + (P[i + 1][1] - P[i][1]) * (t * t * (3 - 2 * t) * 0.4 + t * 0.6); } return L3(c, dc, gs(p[1] - y, w) * k); };
/** 细长的旧划痕：n 道随机的线段，画在 (x, 周向) 平面上 */
const scars = (n, seed, box, len, wd) => { const R = rng(seed), S = []; for (let i = 0; i < n; i++) { const a = (R() - 0.5) * 2.4 + (R() < 0.3 ? 1.5 : 0), l = len * (0.3 + R() * R() * 1.4); S.push([box[0] + R() * (box[2] - box[0]), box[1] + R() * (box[3] - box[1]), Math.cos(a) * l, Math.sin(a) * l, (R() - 0.5) * 0.5 * l, wd * (0.5 + R()), 0.35 + R() * 0.65, R() < 0.35 ? 1 : 0]); } return (x, y) => { let k = 0; for (const s of S) { const l2 = s[2] * s[2] + s[3] * s[3], t = ((x - s[0]) * s[2] + (y - s[1]) * s[3]) / l2; if (t < 0 || t > 1) continue; const bw = s[4] * 4 * t * (1 - t), dx = x - s[0] - s[2] * t, dy = y - s[1] - s[3] * t, q = Math.abs((dx * -s[3] + dy * s[2]) / Math.sqrt(l2) - bw), v = Math.max(gs(q, s[5]), s[7] ? gs(q - s[5] * 5, s[5]) : 0) * s[6] * smooth(0, 0.12, t) * smooth(1, 0.8, t); if (v > k) k = v; } return k; }; };
const orcaSkin = (calf) => () => {
  const bk = calf ? col("#23272c") : col("#1a1e23"), bk2 = col("#2c3238"), wh = calf ? col("#f0ddb8") : col("#eef0ec"), sad = col("#6f7a82"), sc = scars(calf ? 5 : 34, 11, [-0.45, -0.12, 0.45, 0.15], 0.07, 0.0008);
  return (q, u, w, p, s, t) => {
    const n = F(p[0] * 9, p[1] * 9, p[2] * 9, 3, 5) * 0.1; let c = L3(bk, bk2, 0.4 + n * 3);
    if (q.id === "body") {
      /* 白肚皮：下巴一片，胸前收窄，肚子后半段向两侧各甩出一瓣 */
      const chin = -0.36 - 0.34 * smooth(0.06, 0.2, s) - 0.42 * smooth(0.2, 0.3, s), bel = -1.12 + 0.1 * smooth(0.36, 0.5, s) - 0.5 * smooth(0.7, 0.82, s); let ln = s < 0.32 ? chin : bel, k = smooth(ln + 0.03, ln - 0.03, t + n * 0.3);
      const fl = (s - 0.53) / 0.215, mid = -1.0 + 1.12 * fl - 0.2 * fl * fl, wd = 0.3 * Math.pow(Math.max(0, 1 - fl), 0.7) + 0.02; if (fl > -0.15 && fl < 1) k = Math.max(k, smooth(wd + 0.03, wd - 0.03, Math.abs(t - mid + n * 0.2)) * smooth(-0.15, 0.1, fl)); if (s > 0.5 && s < 0.76) { const lo = -1.05 - 0.4 * smooth(0.62, 0.76, s); k = Math.max(k, smooth(lo + 0.03, lo - 0.03, t)); }
      /* 眼斑：眼睛后上方一枚椭圆 */
      { const a = -0.13, dx = p[0] - 0.366, dy = p[1] - (calf ? 0.031 : 0.027), X = dx * Math.cos(a) + dy * Math.sin(a), Y = -dx * Math.sin(a) + dy * Math.cos(a), r = Math.hypot(X / (0.043 + (X > 0 ? 0.004 : 0)), Y / 0.0185); k = Math.max(k, smooth(1.06, 0.94, r + n * 0.4)); }
      /* 背鳍后面的灰鞍 */
      { const x = p[0] + 0.095, l = smooth(0.055, 0.02, x) * smooth(-0.13, -0.05, x + 0.05 * (1.57 - t)) * smooth(0.6 + 1.2 * Math.max(0, x + 0.03) * 6, 0.95 + 1.2 * Math.max(0, x + 0.03) * 6, t + 0.35 * N(p[0] * 30, t * 3, 2, 8) * 0.5); c = L3(c, sad, l * (calf ? 0.25 : 0.72)); }
      c = L3(c, wh, k); c = L3(c, mk(wh, 0.72), k * smooth(-0.9, -1.5, t) * 0.4); c = gape(c, p, [[0.4995, -0.015], [0.47, -0.022], [0.43, -0.023], [0.405, -0.018], [0.398, -0.012]], 0.0011, 0.55, k > 0.5 ? col("#5a5c5a") : col("#33393d")); c = blow(c, p, 0.387, 0.05); c = L3(c, k > 0.5 ? mk(wh, 0.6) : col("#5d666d"), sc(p[0], t * 0.1) * (calf ? 0.2 : 0.42)); c = socket(c, p, 0.418, -0.006, 0.006, 0.25);
      return { c: mk(c, silk(p)) };
    }
    if (q.id === "flk") { const e = te2(w); if (p[1] < 0.0016) c = L3(c, wh, smooth(0.86, 0.78, e) * smooth(0.1, 0.18, e) * smooth(0.95, 0.85, u) * smooth(0.02, 0.1, u + 0.05)); }
    if (q.pair && q.id === "pec" && w > 0.5) c = L3(c, bk2, 0.4);
    return { c: mk(c, silk(p)) };
  };
};
Object.assign(SKIN, {
  orcam: orcaSkin(0), orca: orcaSkin(0), orcac: orcaSkin(1),
  dolphin() {
    const bk = col("#28303a"), md = col("#4c5862"), lt = col("#76828b"), wh = col("#cfcfca"), dk = col("#1a2027"), sc = scars(30, 5, [-0.4, -0.05, 0.38, 0.12], 0.05, 0.0008);
    return (q, u, w, p, s, t) => {
      const n = F(p[0] * 7, p[1] * 9, p[2] * 9, 3, 15);
      if (q.id === "body") { /* 背上一件深色的披肩，体侧中灰，肚皮浅 */
        const cape = 0.62 - 0.32 * gs(s - 0.44, 0.17) + 0.25 * smooth(0.6, 0.85, s) + 0.1 * smooth(0.2, 0.05, s), bel = -0.72 + 0.2 * smooth(0.05, 0.16, s) - 0.2 * gs(s - 0.32, 0.1) + 0.12 * gs(s - 0.55, 0.12) - 0.55 * smooth(0.72, 0.86, s);
        let c = L3(md, bk, smooth(cape - 0.2, cape + 0.24, t + n * 0.16)); c = L3(c, lt, gs(t - 0.05 - 0.25 * (s - 0.4), 0.3) * 0.35 * smooth(0.12, 0.25, s)); c = L3(c, wh, smooth(bel + 0.2, bel - 0.14, t + n * 0.14)); /* 脸 */
        c = L3(c, L3(md, bk, 0.6), smooth(0.1, 0.05, s) * smooth(-0.15, 0.1, t) * 0.6); c = L3(c, dk, gs(p[1] + 0.002 + (p[0] - 0.377) * 0.2, 0.0028) * smooth(0.38, 0.389, p[0]) * smooth(0.434, 0.42, p[0]) * 0.45); c = gape(c, p, [[0.499, -0.0215], [0.47, -0.0215], [0.435, -0.024], [0.41, -0.0225], [0.392, -0.0135]], 0.0012, 0.9, [0.02, 0.022, 0.026]); c = L3(c, mk(wh, 0.9), gs(p[1] + 0.027, 0.003) * smooth(0.41, 0.43, p[0]) * 0.3);
        c = blow(c, p, 0.364, 0.03, 0.0062); c = L3(c, L3(lt, wh, 0.3), sc(p[0], t * 0.08) * 0.32); c = socket(c, p, 0.377, -0.002, 0.0062, 0.45); return { c: mk(c, silk(p)) }; }
      let c = L3(bk, dk, 0.45 + n * 0.3); const e = te2(w); if (q.id === "dor") c = L3(c, md, 0.25 * (1 - e) * (1 - u)); if (q.id === "flk" && w > 0.5) c = L3(c, md, 0.3); return { c: mk(c, silk(p)) };
    };
  },
  finless() {
    const bk = col("#454e57"), md = col("#646f78"), lt = col("#929a9e"), dk = col("#2c343c");
    return (q, u, w, p, s, t) => { const n = F(p[0] * 7, p[1] * 9, p[2] * 9, 3, 25);
      if (q.id === "body") { let c = L3(md, bk, smooth(0.1, 1.1, t + n * 0.2)); c = L3(c, lt, smooth(-0.35, -1.1, t + n * 0.2) * (0.55 + 0.3 * smooth(0.25, 0.1, s))); c = L3(c, lt, smooth(0.085, 0.03, s) * smooth(0.25, -0.4, t) * 0.7); c = gape(c, p, [[0.4985, -0.016], [0.475, -0.02], [0.45, -0.0165], [0.436, -0.009]], 0.0013, 0.85, [0.03, 0.034, 0.04]); c = blow(c, p, 0.405, 0.04, 0.008); c = L3(c, mk(dk, 0.9), gs(Math.abs(p[2]), 0.006) * smooth(0.8, 1.2, t) * smooth(0.34, 0.4, s) * 0.5); c = socket(c, p, 0.418, 0, 0.0065, 0.4); return { c: mk(c, silk(p)) }; }
      return { c: mk(L3(bk, dk, 0.35 + n * 0.3), silk(p)) }; };
  },
  dall() {
    const bk = col("#20262b"), g2 = col("#333a40"), wh = col("#eef0ed"), g = col("#b9c0c3");
    return (q, u, w, p, s, t) => { const n = F(p[0] * 9, p[1] * 9, p[2] * 9, 3, 35) * 0.1;
      if (q.id === "body") { /* 黑身子，肚子和两侧后半截一大片白，边界圆圆的 */ const x = (s - 0.6) / 0.21, up = -0.05 - 0.5 * smooth(0.2, 1, x) - 0.75 * smooth(-0.55, -1.05, x) + 0.05 * Math.sin(s * 30); let k = smooth(0.06, -0.06, t - up + n * 0.6) * smooth(1.06, 0.98, Math.abs(x)); let c = L3(L3(bk, g2, 0.4 + n * 3), L3(wh, g, smooth(0.95, 0.3, Math.abs(x)) * 0.12), k); c = L3(c, g, smooth(0.9, 1, s) * 0.3); c = gape(c, p, [[0.4985, -0.0165], [0.475, -0.02], [0.45, -0.018], [0.437, -0.012]], 0.0011, 0.5, col("#3c4246")); c = blow(c, p, 0.385, 0.04, 0.007); return { c: mk(c, silk(p)) }; }
      let c = L3(bk, g2, 0.35 + n * 3); const e = te2(w); if (q.id === "dor") c = L3(c, wh, smooth(0.34, 0.62, u + 0.14 * e + n) * 0.88); if (q.id === "flk") c = L3(c, wh, smooth(0.8, 0.95, e + n * 0.5) * 0.8); return { c: mk(c, silk(p)) }; };
  },
  risso() {
    const bk = col("#3d454d"), md = col("#6d777f"), wh = col("#d6d9d6"), dk = col("#232a30"), sc = scars(230, 41, [-0.42, -0.12, 0.49, 0.15], 0.07, 0.001);
    return (q, u, w, p, s, t) => { const n = F(p[0] * 6, p[1] * 8, p[2] * 8, 3, 45);
      if (q.id === "body") { let c = L3(md, bk, 0.35 + n * 0.5 + 0.35 * smooth(0.55, 0.85, s) + 0.2 * smooth(0.6, 1.3, t)); c = L3(c, wh, smooth(0.32, 0.08, s) * (0.32 + 0.3 * n)); c = L3(c, wh, smooth(0.1, -0.1, Math.hypot((s - 0.27) / 0.09, (t + 1.57) / 0.75) - 1) * 0.7); c = L3(c, wh, sc(p[0], t * 0.1) * 0.72); c = gape(c, p, [[0.4985, -0.016], [0.46, -0.02], [0.435, -0.014], [0.425, -0.008]], 0.0013, 0.8, [0.03, 0.034, 0.04]); c = gs(p[2], 0.0022) * smooth(0.488, 0.494, p[0]) > 0.1 ? mk(c, 0.75) : c; c = blow(c, p, 0.395, 0.05, 0.007); c = socket(c, p, 0.415, 0.004, 0.006, 0.45); return { c: mk(c, silk(p)) }; }
      let c = L3(bk, dk, 0.55 + n * 0.4); if (q.id === "dor") c = L3(c, wh, sc(p[0] * 1.4 - 0.1, p[1] - 0.1) * 0.5); return { c: mk(c, silk(p)) }; };
  },
  sealion() {
    const bk = col("#64431f"), md = col("#8f6636"), lt = col("#c09a60"), dk = col("#1f150c");
    return (q, u, w, p, s, t) => { const n = F(p[0] * 7, p[1] * 7, p[2] * 7, 4, 55), fur = 1 + 0.32 * F(p[0] * 26, p[1] * 120, p[2] * 120, 3, 6) + 0.1 * N(p[0] * 60, p[1] * 200, p[2] * 200, 4);
      if (q.id === "body") { let c = L3(md, bk, smooth(-0.1, 1.2, t + n * 0.4)); c = L3(c, lt, smooth(-0.2, -1.2, t + n * 0.3) * 0.6); c = L3(c, lt, smooth(0.1, 0.02, s) * smooth(0.5, -0.3, t) * 0.45); c = L3(c, dk, smooth(0.012, 0.004, s) * smooth(-0.5, 0.1, t) * 0.95); for (let i = 0; i < 9; i++) { const x = 0.482 - (i % 3) * 0.006, y = -0.008 - Math.floor(i / 3) * 0.0045; c = L3(c, dk, smooth(0.0016, 0.0006, Math.hypot(p[0] - x, p[1] - y)) * 0.7); } c = gape(c, p, [[0.4975, -0.0125], [0.482, -0.018], [0.46, -0.0165], [0.448, -0.011]], 0.0011, 0.9, dk); c = socket(c, p, 0.436, 0.012, 0.008, 0.5); return { c: mk(c, fur) }; }
      if (q.id.startsWith("wh")) return { c: col("#d8c8a8") }; if (q.id === "ear") return { c: mk(bk, 0.8) };
      let c = L3(bk, dk, smooth(0.05, 0.4, u) * 0.85); return { c: mk(c, 0.9 + 0.2 * n) }; };
  },
});
const gullSkin = () => { const wh = col("#f4f4ef"), sl = col("#4d5760"), bk = col("#14171a"), y = col("#f2c21c"), rd = col("#d8301c"); return (q, u, w, p, s, t) => { const f = 1 + 0.1 * F(p[0] * 30, p[1] * 60, p[2] * 60, 3, 7), bill = (x, c) => { c = L3(c, y, smooth(0.0, 0.01, x)); c = L3(c, bk, gs(x - 0.075, 0.012) * 0.95); return L3(c, rd, smooth(0.084, 0.092, x)); };
  if (q.id === "body") { const fly = !!q.st; let c = fly ? L3(wh, sl, smooth(0.72, 0.9, t) * smooth(0.3, 0.36, s) * smooth(0.86, 0.78, s)) : L3(wh, sl, smooth(0.35, 0.6, t) * smooth(0.58, 0.63, s) * smooth(0.93, 0.88, s)); if (!fly) c = L3(c, bk, smooth(0.95, 0.955, s) * smooth(0.995, 0.985, s)); c = bill(p[0] - (fly ? 0.385 : 0.412), c); return { c: mk(c, f) }; } if (q.id === "leg" || q.id === "web") return { c: L3(y, col("#c89a14"), 0.4) };
  if (q.id === "til") { const x = -0.2 - p[0]; return { c: mk(L3(wh, bk, smooth(0.09, 0.1, x) * smooth(0.185, 0.178, x)), f) }; } const top = p[1] > 0.028 + (p[2] * 0.04) || q.up; let c = L3(sl, bk, smooth(0.62, 0.72, u) * 0.95); c = L3(c, wh, smooth(0.9, 0.97, te2(w)) * smooth(0.7, 0.55, u)); if (!top) c = L3(mk(wh, 0.85), sl, smooth(0.6, 0.8, u) * 0.8 + 0.12); return { c: mk(c, f) }; }; };
Object.assign(SKIN, { gullf: gullSkin, gull: gullSkin });
Object.assign(EYES, { gullf: { iris: "#e8d890", pu: 0.45 }, gull: { iris: "#e8d890", pu: 0.45 }, orcam: { iris: "#2a2018", pu: 0.5 }, orca: { iris: "#2a2018", pu: 0.5 }, orcac: { iris: "#2a2018", pu: 0.5 }, dolphin: { iris: "#3a2c20", pu: 0.45 }, finless: { iris: "#2c2620", pu: 0.5 }, dall: { iris: "#241c18", pu: 0.5 }, risso: { iris: "#2c241c", pu: 0.5 }, sealion: { iris: "#1c120c", pu: 0.6 } });
Object.assign(SMALLSKIN, {
  mackerel: () => { const bk = col("#125a63"), gr = col("#2f9a93"), sv = col("#d5dcda"), dk = col("#0b2830"); return (q, u, w, p, s, t) => { if (q.id !== "body") return L3(col("#8a9a94"), dk, 0.35 * w); let c = L3(sv, L3(gr, bk, smooth(0.6, 1.2, t)), smooth(0.05, 0.3, t)); const wv = Math.sin(p[0] * 150 + 2.4 * Math.sin(t * 5.2) + 1.5 * N(p[0] * 20, t * 2, 0, 3)); c = L3(c, dk, smooth(0.1, 0.55, wv) * smooth(0.1, 0.3, t) * 0.85); c = L3(c, col("#e8d89a"), gs(t - 0.05, 0.12) * 0.25); c = gillP(c, p, 0.275, 4); return eyeP(silver(c, p), p, 0.42, 0.004, 0.02, col("#e8e0b8")); }; },
  scad: () => { const bk = col("#3a6a5c"), gr = col("#7aa88a"), sv = col("#d8dcd2"), dk = col("#20302a"), y = col("#d8c060"); return (q, u, w, p, s, t) => { if (q.id === "tail") return L3(y, dk, 0.25 + 0.4 * w); if (q.id !== "body") return L3(col("#a8b098"), dk, 0.25 * w); let c = L3(sv, L3(gr, bk, smooth(0.5, 1.2, t)), smooth(0.15, 0.6, t)); const lx = p[1] - (p[0] > 0.02 ? 0.03 * smooth(0.02, 0.16, p[0]) : 0); c = L3(c, L3(y, sv, 0.4), smooth(0.0085, 0.006, Math.abs(lx)) * 0.7 * smooth(0.3, 0.26, p[0])); c = mk(c, 1 - 0.35 * smooth(0.0085, 0.006, Math.abs(lx)) * (Math.sin(p[0] * 420) > 0.3 ? 1 : 0)); c = L3(c, dk, smooth(0.015, 0.01, Math.hypot(p[0] - 0.262, p[1] - 0.026)) * 0.85); c = gillP(c, p, 0.28, 4); return eyeP(silver(c, p), p, 0.405, 0.01, 0.03, col("#e0d8b0")); }; },
  seabream: () => { const r = col("#d85a4e"), pk = col("#f0a294"), wh = col("#f4ddd4"), b = col("#5cc8f0"), dk = col("#7a1c1c"); return (q, u, w, p, s, t) => { if (q.id === "tail") return L3(L3(r, pk, 0.3), col("#2a1214"), smooth(0.9, 0.97, w) * 0.9); if (q.id !== "body") return mk(L3(r, pk, 0.35), rays(u, w, 11, 0.25)); let c = L3(wh, L3(pk, r, smooth(0, 1.1, t)), smooth(-0.9, 0.1, t)); const [h, id] = scales(p[0], p[1], 30, 1.15); c = mk(c, 0.84 + 0.3 * h); if (id > 0.72 && h > 0.55 && t > 0.05 && p[0] < 0.28) c = L3(c, b, 0.85); c = L3(c, dk, smooth(0.34, 0.42, p[0]) * smooth(0, 0.5, t) * 0.4); c = L3(c, b, gs(p[1] - 0.028, 0.004) * smooth(0.36, 0.39, p[0]) * 0.5); c = gillP(c, p, 0.255, 3); return eyeP(c, p, 0.375, 0.022, 0.024, col("#e8c8a0")); }; },
  buri: () => { const bk = col("#1f5a7c"), gr = col("#4a8ea8"), sv = col("#dfe4e4"), y = col("#e2bf4a"), dk = col("#14303e"); return (q, u, w, p, s, t) => { if (q.id === "tail") return L3(y, dk, 0.45); if (q.id !== "body") return L3(L3(y, col("#8a9a80"), 0.4), dk, 0.2 * w); let c = L3(sv, L3(gr, bk, smooth(0.5, 1.2, t)), smooth(0.12, 0.42, t)); c = L3(c, y, gs(p[1] - 0.008 - 0.01 * smooth(0.2, 0.4, p[0]), 0.0085) * 0.9); c = gillP(c, p, 0.28, 4); c = L3(c, dk, gs(p[1] + 0.012, 0.0016) * smooth(0.43, 0.44, p[0]) * 0.6); return eyeP(silver(c, p), p, 0.42, 0.008, 0.0125, col("#d8d0a0")); }; },
  takanoha: () => { const wh = col("#d5dad4"), g = col("#9aa8a4"), bk = col("#17191a"); return (q, u, w, p, s, t) => { if (q.id === "tail") return L3(wh, bk, smooth(0.82, 0.92, w) * 0.9 + 0.05); if (q.id === "pec") return L3(bk, g, 0.3); if (q.id === "pel") return bk; let c = L3(wh, g, smooth(0.2, 1.3, t) * 0.7); const x = p[0] + 0.02 * N(p[0] * 9, p[1] * 9, 0, 3) - 0.16 * p[1] * p[1] * 6; let k = 0; for (const [a, d] of [[0.385, 0.022], [0.245, 0.026], [0.125, 0.026], [0.0, 0.026], [-0.12, 0.024], [-0.22, 0.02], [-0.29, 0.012]]) k = Math.max(k, smooth(d + 0.006, d - 0.004, Math.abs(x - a))); c = L3(c, bk, k * 0.96); if (q.id !== "body") return L3(c, bk, 0.45 * w); c = mk(c, 0.88 + 0.2 * scales(p[0], p[1], 40, 1.15)[0]); c = L3(c, bk, smooth(0.47, 0.49, p[0]) * 0.8); return eyeP(c, p, 0.385, 0.02, 0.018, col("#c8a860")); }; },
});
