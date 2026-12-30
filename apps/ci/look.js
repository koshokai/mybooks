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

/* 系统自己收走过几次画面，记个数 */
window.__lostN = 0; addEventListener("webglcontextlost", () => window.__lostN++, true);
/* 故意让系统收走一次画面再还回来：不许有提示页盖着，画面得自己接上。返回空字串就是没事 */
window.__shock = async (sel) => {
  const w = (t) => new Promise((r) => setTimeout(r, t)), g = document.querySelector(sel).getContext("webgl2"), x = g && g.getExtension("WEBGL_lose_context"); if (!x) return "拿不到显卡画面"; x.loseContext(); await w(800); if (!document.body.classList.contains("nopic")) return "收走时没换上底色"; x.restoreContext();
  const end = Date.now() + 15000; while (Date.now() < end && (g.isContextLost() || document.body.classList.contains("nopic"))) await w(200); await w(2500); if (g.isContextLost()) return "画面没还回来"; if (document.body.classList.contains("nopic")) return "没接上"; if (document.querySelector("#glLost")) return "有提示页盖着"; const v = await window.__look(); return v.ok ? "" : "接上后是空的 " + v.txt;
};
