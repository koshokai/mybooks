// 把重活切成小份：做几毫秒就歇一口气，让屏幕上的画面照常动。换厅前搭景用
let t0 = 0;
/** 等到下一帧（切到后台时没有下一帧，最多等 60 毫秒） */
export const rest = () => new Promise((f) => { let k = 0; const g = () => { if (!k++) { t0 = performance.now(); f(); } }; requestAnimationFrame(g); setTimeout(g, 60); });
/** 这一帧已经干了够久就歇，不然接着干 */
export const due = (ms = 8) => (performance.now() - t0 > (typeof ms === "function" ? ms() : ms) ? rest() : null);
/** 提前备好的东西先放这儿，第一次要用时取走；没备过就当场做 */
const kept = new Map();
export function* stash(k, f) { if (!kept.has(k)) kept.set(k, yield* f()); }
export const take = (k, f) => { if (!kept.has(k)) return run(f()); const v = kept.get(k); kept.delete(k); return v; };
/** 分段写的活（function*，中间有 yield）一口气做完 */
export const run = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };
export const lay = () => (innerWidth / innerHeight < 0.9 ? "port" : "land");
/** 分段写的活，段与段之间看看要不要歇 */
export async function ease(g, ms) { for (;;) { const w = due(ms); if (w) await w; const r = g.next(); if (r.done) return r.value; } }
/** 一份清单，一件一件做；哪件是分段写的，就在段间歇 */
export async function each(list, ms) { for (const f of list) { const w = due(ms); if (w) await w; const r = f(); if (r && typeof r.next === "function") await ease(r, ms); } }
