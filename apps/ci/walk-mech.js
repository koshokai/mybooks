/* 只在模拟器里注入，不进正式包：在真 App 里把整条战役走一遍。每章最后一关打完，点结算页真的“下一关”，
   太空关开打、结算、再点“继续”，直到下一个地面关开打。每一步的结果写进存档 wx.walk，外面的脚本从手机文件里读 */
(() => {
  if (!window.frameElement) return; const KEY = "wx.walk", STARTS = [5, 10, 15, 20, 25, 30, 35], wait = (t) => new Promise((r) => setTimeout(r, t)), get = () => JSON.parse(localStorage.getItem(KEY) || '{"n":0,"log":[]}'), put = (q) => localStorage.setItem(KEY, JSON.stringify(q)), j = (k, v) => localStorage.setItem("wx.mech." + k, JSON.stringify(v));
  const note = (s) => { const q = get(); q.log.push(s); put(q); }, fail = async (s) => { note("失败：" + s); await wait(1e9); }, until = async (f, ms) => { const e = Date.now() + ms; while (Date.now() < e) { try { if (f()) return true; } catch (x) {} await wait(200); } return false; }, seen = (s) => [...document.querySelectorAll(s)].find((e) => e.offsetHeight > 0 && !e.hidden);
  const press = () => { for (const b of document.querySelectorAll('.sw-unl button, .sw-brief .sw-pri')) if (b.offsetHeight > 0) b.click(); }; /* 简报页的“出击”、解锁提示 */
  addEventListener("error", (e) => e.message && note("脚本出错：" + e.message)); const see = async (s) => { await wait(1500); const v = await window.__look(); if (!v.ok) return fail(s + " 画面是空的 " + v.txt); note(`看 ${s}（${v.txt}）`); await wait(6000); };
  (async () => {
    const space = /\/space\//.test(location.pathname);
    if (space) {
      if (!(await until(() => window.__s && __s.mode === "hub", 90000))) return fail("太空页没起来 " + location.search); const k = __s.HERE().key; await see(k + " 出击页");
      __s.launch(0, true); if (!(await until(() => __s.mode === "play", 60000))) return fail(k + " 没开打"); await see(k + " 战斗"); __s.S.god = true; if (!get().shockS) { const e = await window.__shock("#c"); if (e) return fail(k + " 画面被收走后：" + e); const q = get(); q.shockS = 1; put(q); await see(k + " 画面被收走又接上"); } __s.end(); if (!(await until(() => __s.mode === "end", 30000))) return fail(k + " 没到结算"); await wait(4000);
      const b = seen("#bNext"); if (!b) { note("到头了 " + k); const q = get(); q.n++; q.wait = 0; put(q); __s.goNode({ kind: "g", key: "g1" }); return; } note("点 " + b.textContent); b.click(); return;
    }
    if (!localStorage.getItem("wx.mech.school")) { j("school", 1); j("met", 1); j("space", { school: 1 }); }
    if (!(await until(() => window.__m && __m.G && ["hangar", "cine", "play"].includes(__m.mode), 90000))) return fail("主页没起来 " + location.search);
    const q = get(); if (q.wait) { if (!(await until(() => { press(); if (__m.mode === "cine" && __m.cine) __m.cine.skip(); return __m.mode === "play"; }, 90000))) return fail("回到地面后没开打，停在 " + __m.mode); const c = __m.runs().ch; await see(`${c.code} ${c.title}`); const w = get(); w.wait = 0; w.n++; put(w); }
    for (;;) {
      const s = get(), id = STARTS[s.n]; if (!id) { note("走完了"); return; } const C = __m.CH.find((c) => c.id === id), d = {}; for (let i = 1; i < id; i++) d[i] = { 1: { rank: "A", score: 9 } }; j("camp2", { open: id, done: d });
      __m.drop({ ch: C, stage: C.goals.length - 1, tries: 1 }); if (!(await until(() => { if (__m.mode === "cine" && __m.cine) __m.cine.skip(); return __m.mode === "play"; }, 90000))) return fail(C.code + " 没开打"); if (!s.shockG) { const e = await window.__shock("#c"); if (e) return fail(C.code + " 画面被收走后：" + e); const q = get(); q.shockG = 1; put(q); await see(C.code + " 画面被收走又接上"); }
      if (C.final) { __m.finale(); if (!(await until(() => document.querySelector(".sw-end"), 30000))) return fail("结局没出来"); await see("结局"); document.querySelector(".sw-end").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); } else __m.result(true); if (!(await until(() => seen('[data-a="next"]'), 40000))) return fail(C.code + " 结算页没有下一关"); await wait(1500); const w = get(); w.wait = 1; w.log.push("打完 " + C.code + "，点下一关"); put(w); const url = location.href; seen('[data-a="next"]').click();
      /* 换页（去太空）时这段脚本就停在这里，由新页面接着走 */
      if (!(await until(() => { press(); if (__m.mode === "cine" && __m.cine && __m.runs().ch && __m.runs().ch.id !== id) __m.cine.skip(); return __m.mode === "play" && __m.runs().ch && __m.runs().ch.id !== id; }, 90000))) return fail(C.code + " 之后没进下一关 " + url);
      const c = __m.runs().ch; await see(`${c.code} ${c.title}`); const v = get(); v.wait = 0; v.n++; put(v);
    }
  })();
})();
