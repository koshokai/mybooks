/* 只在模拟器里注入：量一下游戏画布上到底有没有东西（按钮、文字不算）。整张一个颜色就是黑屏 */
window.__look = async () => {
  const docs = [document]; for (const f of document.querySelectorAll("iframe")) try { if (f.contentDocument) docs.push(f.contentDocument); } catch (e) {}
  let best = 0, txt = "没有画布"; const n = 48, k = document.createElement("canvas"); k.width = k.height = n; const x = k.getContext("2d", { willReadFrequently: true }), end = Date.now() + 15000;
  while (Date.now() < end) { /* 排在游戏这一帧之后读，读到的就是刚画好的 */
    for (const d of docs) { const c = [...d.querySelectorAll("canvas")].filter((e) => e.offsetWidth > innerWidth * 0.5 && e.offsetHeight > innerHeight * 0.4 && e.width > 1); if (!c.length) continue;
      await new Promise((r) => setTimeout(r, 30)); await new Promise((r) => d.defaultView.requestAnimationFrame(() => { for (const e of c) { x.fillStyle = "#000"; x.fillRect(0, 0, n, n); x.drawImage(e, 0, 0, n, n); const p = x.getImageData(0, 0, n, n).data; let a = 0, b = 0; for (let i = 0; i < p.length; i += 4) { const v = p[i] * 0.3 + p[i + 1] * 0.6 + p[i + 2] * 0.1; a += v; b += v * v; } a /= n * n; const s = Math.sqrt(Math.max(0, b / (n * n) - a * a)); if (s >= best) { best = s; txt = `亮度${Math.round(a)} 起伏${Math.round(s)}`; } } r(); })); }
    if (best > 4) return { ok: true, txt }; await new Promise((r) => setTimeout(r, 200)); }
  return { ok: false, txt };
};
