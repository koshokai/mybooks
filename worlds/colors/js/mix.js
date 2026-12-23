/* 绛唇 · 调色：八种色料按“吸收与散射”混合（不是简单的光色相加），以及比色、找最近色名、求配方 */
import { COLORS, SOLAR_TERMS } from "../data.js";
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export const hexLin = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
export const linHex = (c) => "#" + c.map((v) => Math.round(Math.min(1, Math.max(0, gam(v))) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
/** 八种色料：名字、颜色、着色力、一句话 */
export const PIG = [
  { id: "fei", n: "绯", c: "#D9201C", k: 1.0, t: "正红，偏暖" }, { id: "mei", n: "玫", c: "#D31B6B", k: 1.0, t: "玫红，偏冷" }, { id: "zhi", n: "栀", c: "#FFC200", k: 0.9, t: "栀子黄，变暖" }, { id: "zhe", n: "赭", c: "#84451F", k: 0.9, t: "赭棕，变稳重" },
  { id: "bai", n: "白", c: "#FFFEFB", k: 1.9, t: "珠白，变浅" }, { id: "mo", n: "墨", c: "#17141A", k: 0.55, t: "墨黑，变深" }, { id: "dian", n: "靛", c: "#1550B4", k: 0.8, t: "靛蓝，变冷变紫" }, { id: "cui", n: "翠", c: "#0E9A6A", k: 0.8, t: "叶绿，压住红" },
];
const KS = PIG.map((p) => hexLin(p.c).map((r) => { r = Math.min(0.99, Math.max(0.004, r)); return ((1 - r) ** 2) / (2 * r); }));
export const MAX = 14;
/** 每种色料几匙 → 线性 RGB */
export function mixLin(d) { let w = 0; const s = [0, 0, 0]; d.forEach((n, i) => { const k = n * PIG[i].k; w += k; for (let c = 0; c < 3; c++) s[c] += KS[i][c] ** 0.62 * k; }); if (!w) return hexLin("#F1DCCB"); return s.map((v) => { const q = (v / w) ** (1 / 0.62); return 1 + q - Math.sqrt(q * q + 2 * q); }); }
export const mixHex = (d) => linHex(mixLin(d)), total = (d) => d.reduce((a, b) => a + b, 0);
/* ---------- 比色 ---------- */
export function lab(h) { const [r, g, b] = Array.isArray(h) ? h : hexLin(h), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; }
const D = Math.PI / 180;
export function dE([L1, a1, b1], [L2, a2, b2]) { // CIEDE2000
  const c = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, G = 0.5 * (1 - Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7))), p1 = a1 * (1 + G), p2 = a2 * (1 + G), C1 = Math.hypot(p1, b1), C2 = Math.hypot(p2, b2), hh = (a, b) => (a || b ? (Math.atan2(b, a) / D + 360) % 360 : 0), h1 = hh(p1, b1), h2 = hh(p2, b2);
  let dh = C1 * C2 ? h2 - h1 : 0; if (dh > 180) dh -= 360; if (dh < -180) dh += 360; const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * D), L = (L1 + L2) / 2, C = (C1 + C2) / 2; let h = h1 + h2; if (C1 * C2) h = Math.abs(h1 - h2) <= 180 ? h / 2 : h < 360 ? (h + 360) / 2 : (h - 360) / 2;
  const T = 1 - 0.17 * Math.cos((h - 30) * D) + 0.24 * Math.cos(2 * h * D) + 0.32 * Math.cos((3 * h + 6) * D) - 0.2 * Math.cos((4 * h - 63) * D), Sl = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2), Sc = 1 + 0.045 * C, Sh = 1 + 0.015 * C * T, Rt = -Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * D) * 2 * Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)), l = (L2 - L1) / Sl, q = (C2 - C1) / Sc, u = dH / Sh;
  return Math.sqrt(l * l + q * q + u * u + Rt * q * u); }
/** 相似度，百分比 */
export const like = (a, b) => Math.max(0, Math.round(100 - 2.6 * dE(lab(a), lab(b))));
const LABS = COLORS.map((c) => lab(c.h));
export function nearest(h) { const l = lab(h); let b = 1e9, k = 0; LABS.forEach((q, i) => { const e = dE(l, q); if (e < b) { b = e; k = i; } }); return { c: COLORS[k], i: k, p: Math.max(0, Math.round(100 - 2.6 * b)) }; }
/** 冷暖、深浅、浓淡，都换成 0…1；离开唇色范围（蓝绿）时 warm 为 null */
export function read(h) { const [L, a, b] = lab(h), C = Math.hypot(a, b); let g = Math.atan2(b, a) / D; const off = C > 9 && (g > 92 || g < -58); return { deep: Math.min(1, Math.max(0, 1 - (L - 12) / 78)), vivid: Math.min(1, C / 78), warm: off ? null : Math.min(1, Math.max(0, (g + 32) / 106)), L, C, h: g }; }
/** 求配方：每步各加一匙，保留最接近的若干种 */
const memo = {};
export function solve(hex) { if (memo[hex]) return memo[hex]; const t = lab(hex); let beam = [[0, 0, 0, 0, 0, 0, 0, 0]], best = null, be = 1e9; for (let s = 0; s < MAX; s++) { const seen = new Map(); for (const d of beam) for (let i = 0; i < 8; i++) { const n = d.slice(); n[i]++; const k = n.join(); if (!seen.has(k)) seen.set(k, [dE(lab(mixLin(n)), t), n]); } const a = [...seen.values()].sort((x, y) => x[0] - y[0]).slice(0, 60); if (a[0][0] < be - 0.35) { be = a[0][0]; best = a[0][1]; } beam = a.map((x) => x[1]); } return (memo[hex] = { d: best, e: be }); }
/** 下一匙加什么最接近目标；返回 {i} 或 {over:true}（已经过头，建议重来） */
export function hint(d, hex) { const t = lab(hex), now = total(d) ? dE(lab(mixLin(d)), t) : 99; let b = now, k = -1; const s = solve(hex).d; for (let i = 0; i < 8; i++) { const n = d.slice(); n[i]++; const e = dE(lab(mixLin(n)), t); if (e < b - 0.05) { b = e; k = i; } } const need = s.findIndex((v, i) => v > d[i]), sub = d.every((v, i) => v <= s[i]); if (sub && need >= 0) { let m = need; s.forEach((v, i) => { if (v - d[i] > s[m] - d[m]) m = i; }); return { i: m }; } return k >= 0 && total(d) < MAX ? { i: k } : { over: true }; }
/* ---------- 今日之色：按节气所在的季节选，每天固定一色 ---------- */
export function term(d = new Date()) { const m = d.getMonth() + 1, k = d.getDate(); let t = SOLAR_TERMS[SOLAR_TERMS.length - 1]; for (const s of SOLAR_TERMS) if (m > s[0] || (m === s[0] && k >= s[1])) t = s; return { name: t[2], season: t[3] }; }
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function hash(s) { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
export function rng(s) { let a = typeof s === "number" ? s >>> 0 : hash(s); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function todayColor(d = new Date()) { const t = term(d), pool = COLORS.filter((c) => c.s === t.season && (c.f === "red" || c.f === "purple" || c.f === "yellow")); return { c: pool[Math.floor(rng("day" + dayKey(d))() * pool.length)], term: t, key: dayKey(d) }; }
