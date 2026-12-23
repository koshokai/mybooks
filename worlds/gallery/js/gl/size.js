import { DIMS, ROUGH } from "../dims.js";
/** 画的陈列尺寸（米）：真实大小；k 只在墙面排不下时才小于 1 */
export function artSize(art, k = 1, maxH = 2.7, maxW = 5.2) { const r = art.w / art.h, d = DIMS[art.met] || ROUGH[art.met], A = d ? (d[0] * d[1]) / 1e4 : 0.6; let w = Math.sqrt(A * r) * k, h = w / r; const f = Math.min(1, maxH / h, maxW / w); return [w * f, h * f]; }
