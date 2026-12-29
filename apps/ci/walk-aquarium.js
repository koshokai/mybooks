/* 只在模拟器里注入，不进正式包：在真 App 里把水族馆每个厅都进一遍，结果写进存档 wx.walk */
(() => {
  if (window.frameElement) return; const KEY = "wx.walk", L = [], wait = (t) => new Promise((r) => setTimeout(r, t)), note = (s) => { L.push(s); localStorage.setItem(KEY, JSON.stringify({ log: L })); };
  const fail = async (s) => { note("失败：" + s); await wait(1e9); }, until = async (f, ms) => { const e = Date.now() + ms; while (Date.now() < e) { try { if (f()) return true; } catch (x) {} await wait(200); } return false; };
  const see = async (s) => { const v = await window.__look(); if (!v.ok) return fail(s + " 画面是空的 " + v.txt); note(`看 ${s}（${v.txt}）`); };
  addEventListener("error", (e) => e.message && note("脚本出错：" + e.message));
  (async () => {
    const g = () => document.querySelector("#tGo"); if (!(await until(() => window.__ak && g() && !g().disabled && g().onclick, 90000))) return fail("标题页没起来"); await wait(1500); await see("标题页"); await wait(6000); g().click(); if (!(await until(() => __ak.hall && !__ak.busy, 60000))) return fail("没进馆"); await wait(6000);
    const K = __ak.K; K.canVisit = K.isOpen = () => true; /* 要过几天才开灯的厅也走到 */ const ids = K.halls.map((h) => h.id); note("展厅 " + ids.length + "：" + ids.join(" ")); if (ids.length < 15) return fail("展厅只有 " + ids.length + " 个");
    for (const id of [...ids.slice(1), ids[0]]) { __ak.go(id); if (!(await until(() => K.S.hall === id && !__ak.busy, 60000))) return fail(id + " 没进去"); await wait(2500); await see(id); await wait(6000); }
    note("走完了");
  })();
})();
