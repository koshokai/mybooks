// 海水鱼：沿用淡水缸的放样体型与贴图绘制，补上礁石鱼类的形体、花纹与资料
import { SPEC } from "./fishgeo.js";
import { SP } from "./data.js";
import { smooth, clamp } from "./gfx.js";

const C = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const L3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const band = (x, c, w, soft = 0.4) => 1 - smooth(w * (1 - soft), w, Math.abs(x - c));
const clear = (c, a = 0.3) => (u, r) => ({ c: C(c), a: a + 0.1 * r });
const round = (len, h, p = 2) => (u) => { const k = u * 2 - 1; return [-len * (1 - 0.35 * Math.pow(Math.abs(k), p)), k * h]; };
const edged = (c, e, w = 0.14, a = 0.92) => (u, r) => ({ c: L3(C(c), C(e), smooth(1 - w - 0.05, 1 - w, r)), a });

const clownBar = (t, s) => { const f = (c, w, bulge) => { const x = Math.abs(t - c + bulge * (1 - s * s)); return [1 - smooth(w - 0.012, w, x), smooth(w - 0.012, w, x) * (1 - smooth(w + 0.006, w + 0.02, x))]; }; const a = f(0.27, 0.05, 0.0), b = f(0.56, 0.062, 0.05), c = f(0.92, 0.035, 0); return [Math.max(a[0], b[0], c[0]), Math.max(a[1], b[1], c[1])]; };
SPEC.clown = {
  bf: 0.8, prof: [[0, 0.03, 0.03, 0.022], [0.05, 0.085, 0.075, 0.055], [0.16, 0.145, 0.125, 0.082], [0.36, 0.178, 0.16, 0.09], [0.6, 0.155, 0.145, 0.072], [0.82, 0.088, 0.084, 0.04], [1, 0.07, 0.066, 0.02]],
  eye: { t: 0.09, r: 0.036, y: 0.035, iris: "#ff9a3a" }, scales: 34, irid: 0.12, rough: 0.35, scaleShade: 0.25,
  paint(t, s, c, n) { let b = L3(C("#d8671f"), C("#a63f14"), smooth(0.2, 1, s) * 0.7 + n * 0.12); b = L3(b, C("#e0a25c"), smooth(-0.3, -0.95, s) * 0.6); const [w, k] = clownBar(t, s); b = L3(b, C("#15100e"), k); b = L3(b, C("#fbfaf6"), w); return { c: b, g: 0.05 }; },
  fins: [
    { at: "top", t0: 0.26, t1: 0.62, f: (u) => [-0.05, 0.075 + 0.02 * Math.sin(u * 9)], col: edged("#d8671f", "#15100e", 0.2), fl: 0.35, rays: 10, pleat: 0.003 }, { at: "top", t0: 0.58, t1: 0.86, f: (u) => [-0.08, 0.125 * Math.sin(0.5 + u * 2.2)], col: edged("#d8671f", "#15100e", 0.16), fl: 0.7, rays: 13 },
    { at: "bot", t0: 0.62, t1: 0.86, f: (u) => [-0.08, -0.115 * Math.sin(0.5 + u * 2.2)], col: edged("#d8671f", "#15100e", 0.16), fl: 0.7, rays: 12 }, { at: "tail", len: 0.2, f: round(0.21, 0.115), col: edged("#d8671f", "#15100e", 0.16), fl: 0.6, rays: 15 },
    { at: "side", t: 0.29, f: (u) => [-0.13 + 0.03 * u, -0.05 + 0.1 * (1 - u), 0.09], col: edged("#d8752c", "#15100e", 0.18), fl: 1.3, rays: 12, y: -0.25 }, { at: "side", t: 0.36, f: () => [-0.09, -0.09, 0.02], col: edged("#d8671f", "#15100e", 0.2), fl: 0.6, rays: 6, y: -0.92 }],
};
const tangProf = [[0, 0.03, 0.03, 0.016], [0.05, 0.075, 0.06, 0.034], [0.14, 0.16, 0.13, 0.054], [0.3, 0.225, 0.2, 0.066], [0.5, 0.235, 0.215, 0.064], [0.7, 0.18, 0.165, 0.048], [0.88, 0.075, 0.07, 0.026], [1, 0.05, 0.048, 0.014]];
SPEC.bluetang = {
  bf: 0.82, prof: tangProf.map(([t, a, b, w]) => [t, a * 0.92, b * 0.86, w]), eye: { t: 0.115, r: 0.034, y: 0.075, iris: "#3a4a8a" }, scales: 46, irid: 0.5, rough: 0.34, scaleShade: 0.15,
  paint(t, s, c, n) { let b = L3(C("#2346a8"), C("#16296c"), smooth(0.3, 1, s) * 0.6 + n * 0.1); b = L3(b, C("#4a74bc"), smooth(-0.2, -0.9, s) * 0.45);
    const top = band(s, 0.62 - 0.5 * smooth(0.55, 0.95, t) + 0.25 * smooth(0.25, 0.1, t), 0.3, 0.3) * smooth(0.1, 0.17, t); const loop = band(s, 0.05 - 0.05 * smooth(0.6, 0.95, t), 0.17, 0.3) * smooth(0.34, 0.42, t); const back = band(t, 0.4, 0.05, 0.4) * smooth(0, 0.1, s) * smooth(0.75, 0.6, s); const hole = band(t, 0.56, 0.13, 0.35) * band(s, 0.34, 0.16, 0.4);
    const bk = clamp(Math.max(top, loop, back) - hole, 0, 1); b = L3(b, C("#070812"), bk * 0.96); const y = smooth(0.86, 0.96, t) * (1 - smooth(0.35, 0.6, Math.abs(s))); b = L3(b, C("#e4b92c"), y); return { c: b, g: 0.22 * (1 - bk) }; },
  fins: [{ at: "top", t0: 0.2, t1: 0.93, f: (u) => [-0.06, 0.085 * Math.pow(Math.sin(0.35 + u * 2.5), 0.6)], col: edged("#2549a6", "#05060c", 0.18), fl: 0.35, rays: 26 }, { at: "bot", t0: 0.42, t1: 0.93, f: (u) => [-0.06, -0.075 * Math.pow(Math.sin(0.35 + u * 2.5), 0.6)], col: edged("#2549a6", "#05060c", 0.18), fl: 0.35, rays: 20 },
    { at: "tail", len: 0.2, f: (u) => { const k = u * 2 - 1; return [-0.2 * (0.74 + 0.3 * Math.abs(k)), k * 0.16]; }, col: (u, r) => { const k = Math.abs(u * 2 - 1); return { c: k > 0.8 ? C("#0a0c18") : C("#e4b92c"), a: 0.95 }; }, fl: 0.5, rays: 16 }, { at: "side", t: 0.26, f: (u) => [-0.12, 0.04 - 0.09 * u, 0.08], col: (u, r) => ({ c: L3(C("#2549a6"), C("#e4b92c"), smooth(0.55, 0.8, r)), a: 0.75 }), fl: 1.3, rays: 12, y: -0.1 }],
};
SPEC.yellowtang = {
  bf: 0.82, prof: [[0, 0.022, 0.022, 0.014], [0.06, 0.05, 0.045, 0.028], [0.16, 0.15, 0.12, 0.05], [0.32, 0.24, 0.215, 0.062], [0.52, 0.25, 0.235, 0.06], [0.72, 0.18, 0.175, 0.045], [0.89, 0.068, 0.066, 0.025], [1, 0.045, 0.044, 0.013]], eye: { t: 0.15, r: 0.032, y: 0.085, iris: "#e8c83a" }, scales: 48, irid: 0.1, rough: 0.42, scaleShade: 0.12,
  paint(t, s, c, n) { let b = L3(C("#e6c02a"), C("#c8931c"), smooth(0.2, 1, Math.abs(s)) * 0.55 + n * 0.12); b = L3(b, C("#fff2a0"), band(s, 0, 0.3) * band(t, 0.5, 0.25) * 0.35); b = L3(b, C("#fffdf0"), band(t, 0.93, 0.03) * band(s, 0, 0.5)); return { c: b, g: 0.1 }; },
  fins: [{ at: "top", t0: 0.22, t1: 0.92, f: (u) => [-0.07, 0.15 * Math.pow(Math.sin(0.5 + u * 2.2), 0.7)], col: (u, r) => ({ c: L3(C("#dcb226"), C("#b98a1c"), r * 0.5), a: 0.88 }), fl: 0.5, rays: 26, pleat: 0.004 }, { at: "bot", t0: 0.4, t1: 0.92, f: (u) => [-0.07, -0.13 * Math.pow(Math.sin(0.5 + u * 2.2), 0.7)], col: (u, r) => ({ c: L3(C("#dcb226"), C("#b98a1c"), r * 0.5), a: 0.88 }), fl: 0.5, rays: 20, pleat: 0.004 },
    { at: "tail", len: 0.17, f: (u) => { const k = u * 2 - 1; return [-0.17 * (0.8 + 0.2 * Math.abs(k)), k * 0.14]; }, col: () => ({ c: C("#dcb226"), a: 0.85 }), fl: 0.6, rays: 16 }, { at: "side", t: 0.29, f: (u) => [-0.11, 0.04 - 0.1 * u, 0.08], col: () => ({ c: C("#ffe04a"), a: 0.6 }), fl: 1.3, rays: 12, y: -0.1 }, { at: "side", t: 0.38, f: () => [-0.07, -0.1, 0.015], col: () => ({ c: C("#dcb226"), a: 0.8 }), fl: 0.5, rays: 6, y: -0.95 }],
};
SPEC.gramma = {
  bf: 0.8, prof: [[0, 0.02, 0.02, 0.018], [0.05, 0.062, 0.055, 0.042], [0.16, 0.1, 0.092, 0.062], [0.36, 0.115, 0.108, 0.064], [0.62, 0.098, 0.094, 0.05], [0.84, 0.066, 0.064, 0.03], [1, 0.055, 0.052, 0.016]], eye: { t: 0.08, r: 0.034, y: 0.026, iris: "#c86ad8" }, scales: 34, irid: 0.35, rough: 0.34, scaleShade: 0.25,
  paint(t, s, c, n) { const k = smooth(0.4, 0.62, t + n * 0.16 - s * 0.05); let b = L3(L3(C("#7a3a9c"), C("#4c2470"), smooth(0.1, 1, s)), L3(C("#e0b338"), C("#c98426"), smooth(0.2, 1, Math.abs(s))), k); b = L3(b, C("#1a0a2a"), band(s - (t - 0.1) * 0.9 - 0.3, 0, 0.05, 0.5) * (1 - smooth(0.12, 0.18, t)) * 0.7); return { c: b, g: 0.3 }; },
  fins: [{ at: "top", t0: 0.24, t1: 0.86, f: (u) => [-0.08 - 0.05 * u, 0.075 + 0.045 * u], col: (u, r) => ({ c: L3(C("#7a3a9c"), C("#ffb81a"), smooth(0.35, 0.75, u)), a: 0.8 }), fl: 0.6, rays: 18 }, { at: "bot", t0: 0.56, t1: 0.86, f: (u) => [-0.09, -0.08 - 0.02 * u], col: () => ({ c: C("#ffb81a"), a: 0.75 }), fl: 0.6, rays: 12 }, { at: "tail", len: 0.2, f: (u) => { const k = u * 2 - 1; return [-0.2 * (0.7 + 0.35 * Math.abs(k)), k * 0.12]; }, col: () => ({ c: C("#ffc21a"), a: 0.8 }), fl: 0.7, rays: 15 }, { at: "side", t: 0.26, f: () => [-0.09, -0.02, 0.06], col: clear("#e8b0ff", 0.35), fl: 1.2, rays: 10, y: -0.25 }, { at: "side", t: 0.34, f: (u) => [-0.14, -0.1, 0.01], col: () => ({ c: C("#7a3a9c"), a: 0.8 }), fl: 0.9, rays: 5, y: -0.95 }],
};
SPEC.chromis = {
  bf: 0.8, prof: [[0, 0.02, 0.02, 0.016], [0.05, 0.066, 0.06, 0.038], [0.18, 0.125, 0.115, 0.058], [0.4, 0.142, 0.135, 0.06], [0.66, 0.108, 0.105, 0.044], [0.86, 0.054, 0.052, 0.024], [1, 0.04, 0.038, 0.013]], eye: { t: 0.09, r: 0.038, y: 0.03, iris: "#9ad8d0" }, scales: 30, irid: 1, rough: 0.28, scaleShade: 0.4,
  paint(t, s, c, n) { let b = L3(C("#7fb8aa"), C("#4a8f94"), smooth(0.1, 1, s) + n * 0.15); b = L3(b, C("#c8dcd2"), smooth(-0.1, -0.9, s) * 0.75); return { c: b, g: 0.05 }; },
  fins: [{ at: "top", t0: 0.26, t1: 0.82, f: (u) => [-0.08, 0.07 + 0.025 * Math.sin(u * 5)], col: clear("#a4c8be", 0.45), fl: 0.5, rays: 16 }, { at: "bot", t0: 0.56, t1: 0.84, f: () => [-0.08, -0.08], col: clear("#a4c8be", 0.45), fl: 0.5, rays: 11 }, { at: "tail", len: 0.24, f: (u) => { const k = u * 2 - 1; return [-0.24 * (0.4 + 0.6 * Math.abs(k)), k * 0.15]; }, col: clear("#90beb4", 0.5), fl: 0.7, rays: 16 }, { at: "side", t: 0.26, f: () => [-0.09, 0, 0.06], col: clear("#e0fff8", 0.3), fl: 1.2, rays: 10, y: -0.1 }],
};
Object.assign(SP, Object.fromEntries([
  { id: "clown", name: "公子小丑鱼", alias: "小丑鱼", latin: "Amphiprion ocellaris", beh: "solo", zone: [0.05, 0.5], speed: 0.34, size: 0.52 },
  { id: "bluetang", name: "蓝吊", alias: "副刺尾鱼", latin: "Paracanthurus hepatus", beh: "solo", zone: [0.35, 0.85], speed: 0.6, size: 0.82 },
  { id: "yellowtang", name: "黄金吊", alias: "黄高鳍刺尾鱼", latin: "Zebrasoma flavescens", beh: "solo", zone: [0.3, 0.8], speed: 0.52, size: 0.74 },
  { id: "gramma", name: "皇家丝鲈", alias: "紫金鲈", latin: "Gramma loreto", beh: "solo", zone: [0.15, 0.55], speed: 0.32, size: 0.44 },
  { id: "chromis", name: "蓝绿光鳃鱼", alias: "青魔", latin: "Chromis viridis", beh: "school", zone: [0.5, 0.88], speed: 0.62, size: 0.42 },
].map((s) => [s.id, { ...s, sea: true, facts: [] }])));
