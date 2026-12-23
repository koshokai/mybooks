/* 绛唇 · 试色：膏体抹在卡纸与布上。形状和光影是预先渲染的灰度层，颜色与质地在这里合成 */
import { hexLin } from "./mix.js";
import { loadImage } from "./stage.js";
/** 客人的肤色只作文字参考 */
export const SKIN = [{ n: "瓷白", u: "偏冷" }, { n: "象牙", u: "中性" }, { n: "暖杏", u: "偏暖" }, { n: "蜜色", u: "偏暖" }, { n: "棕褐", u: "中性" }, { n: "深棕", u: "偏冷" }];
/** 试色的底：四种纸、两种布 */
export const BASE = [{ n: "白卡纸", c: "#F6F3ED" }, { n: "米色棉纸", c: "#E8DCC6" }, { n: "牛皮纸", c: "#BC946A" }, { n: "炭灰卡", c: "#5A5652" }, { n: "棉布", c: "#F1EDE6", s: 1 }, { n: "藕粉布", c: "#E3B7B4", s: 1 }];
const T = [], g8 = new Uint8ClampedArray(4096);
for (let i = 0; i < 256; i++) { const v = i / 255; T[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
for (let i = 0; i < 4096; i++) { const v = i / 4095; g8[i] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); }
const img = { smear: loadImage("sw_smear.webp"), strip: loadImage("sw_strip.webp"), cloth: loadImage("sw_cloth.webp") }, cache = {};
/** 取某张图的五层，缩放到 w×h：遮罩、受光、缎光、哑光、亮光 */
function layers(k, w, h) {
  const id = k + w + "x" + h; if (cache[id]) return cache[id];
  const I = img[k], H = I.naturalHeight / 5, W = I.naturalWidth; if (!W) return null;
  const s = Math.max(w / W, h / H), sw = w / s, sh = h / s, c = document.createElement("canvas"); c.width = w; c.height = h * 5;
  const x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high";
  for (let i = 0; i < 5; i++) x.drawImage(I, (W - sw) / 2, i * H + (H - sh) / 2, sw, sh, 0, i * h, w, h);
  const d = x.getImageData(0, 0, w, h * 5).data, o = [];
  for (let i = 0; i < 5; i++) { const a = new Uint8Array(w * h); for (let j = 0; j < w * h; j++) a[j] = d[(i * w * h + j) * 4]; o.push(a); }
  return (cache[id] = o);
}
const F = { satin: [1, 0, 0.25], matte: [0, 0.7, 0], gloss: [0.15, 0, 1.7], pearl: [0.9, 0, 0.7], fleck: [0.7, 0, 0.8] };
const rnd = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
function paint(k, cv, w, h, base, hex, fin) {
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const L = layers(k, w, h); if (!L) return cv;
  const [M, I, S, Q, G] = L, c = cv.getContext("2d"), im = c.createImageData(w, h), d = im.data, b = hexLin(BASE[base].c), col = hex ? hexLin(hex) : b, f = F[fin] || F.satin, on = hex ? 1 : 0;
  for (let j = 0; j < w * h; j++) {
    const a = (M[j] / 255) * on, ir = T[I[j]] * 1.28, sp = T[S[j]] * f[0] + T[Q[j]] * f[1] + T[G[j]] * f[2]; let e0 = 0, e1 = 0, e2 = 0;
    if (a > 0.3 && f === F.pearl) { const q = rnd(j % w, (j / w) | 0); if (q > 0.86) { e0 = e2 = (q - 0.86) * 1.6 * (0.25 + sp * 5); e1 = e0 * 0.86; } }
    if (a > 0.5 && f === F.fleck) { const q = rnd(((j % w) / 2) | 0, (j / w / 2) | 0); if (q > 0.988) { e0 = 0.75; e1 = 0.5; e2 = 0.16; } }
    for (let q = 0; q < 3; q++) { const lip = col[q] * Math.pow(ir, 1 + 0.25 * (1 - col[q])) + sp * 0.9 + (q === 0 ? e0 : q === 1 ? e1 : e2), z = b[q] * ir * (1 - a) + lip * a; d[j * 4 + q] = g8[Math.min(4095, Math.max(0, (z * 4095) | 0))]; }
    d[j * 4 + 3] = 255;
  }
  c.putImageData(im, 0, 0); return cv;
}
/** 横向一大抹；hex 为空时是一张空白的试色纸 */
export const drawSmear = (cv, w, h, base, hex, fin = "satin") => paint("smear", cv, w, h, base, hex, fin);
/** 竖向一道；布料用布纹的那张 */
export const drawStrip = (cv, w, h, base, hex, fin = "satin") => paint(BASE[base].s ? "cloth" : "strip", cv, w, h, base, hex, fin);
