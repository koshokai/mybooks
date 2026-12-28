/*
 * 战斗里的台词：先整句亮两秒，再缩成贴着最下边的一行，不挡机体的腿。
 * 一行放不下的长句，在标点（英文在空格）处拆成几段，一段接一段出，不丢字。地面和太空共用。
 */
import { known } from "./i18n.js";
/** 整句亮多久（毫秒） */
export const FULL = 2000;
let cx = null;
/** 按宽度拆句：el 用来取字体 */
export function pieces(text, width, el) {
  cx ||= document.createElement("canvas").getContext("2d"); const c = getComputedStyle(el); cx.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
  const sp = parseFloat(c.letterSpacing) || 0, W = (s) => cx.measureText(s).width + sp * s.length, max = Math.max(60, width - 4), out = [], s = String(text).trim(); if (W(s) <= max) return [s];
  const cut = (L) => { let a = ""; for (const t of L) { if (a && W((a + t).trimEnd()) > max) { out.push(a.trim()); a = ""; } a += t; } return a; };
  let a = ""; for (const t of s.match(/[^。！？!?；;，,、…—]+[。！？!?；;，,、…—」』”"')）]*\s*|[。！？!?；;，,、…—]+\s*/g) || [s]) {
    if (W((a + t).trimEnd()) <= max) { a += t; continue; } if (a.trim() && W(a) < max * 0.6 && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(a + t)) { a = cut((a + t).split(/(?<=\s)/)); continue; } if (a.trim()) out.push(a.trim());
    a = W(t.trimEnd()) <= max ? t : cut(/[\u3040-\u30ff\u4e00-\u9fff]/.test(t) ? [...t] : t.split(/(?<=\s)/)); }
  if (a.trim()) out.push(a.trim());
  /* 最后一段只剩一两个字时，从前一段匀一点过来 */
  const n = out.length; if (n > 1 && W(out[n - 1]) < max * 0.2) { const p = out[n - 2] + (/[\u3040-\u30ff\u4e00-\u9fff]/.test(out[n - 1]) ? "" : " ") + out[n - 1], L = /[\u3040-\u30ff\u4e00-\u9fff]/.test(p) ? [...p] : p.split(/(?<=\s)/); let b = ""; while (L.length && W(b) < W(p) / 2) b += L.shift(); const r = L.join("").trim(); if (r && W(b.trim()) <= max && W(r) <= max) { out[n - 2] = b.trim(); out[n - 1] = r; } }
  return out.map((q) => known(q));
}
/** 每一段停多久：按字数分剩下的时间，太短的补足 */
export const share = (L, left) => { const n = L.reduce((a, q) => a + q.length, 0) || 1; return L.map((q) => Math.max(q.length > 26 ? 1500 : 1000, (left * q.length) / n)); };
