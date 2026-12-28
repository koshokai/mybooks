/* 临时检查用（只在模拟器里注入，不进 App）：六轮自动开局、按潮涌键 */
(() => {
  const R = [["g", "lan"], ["g", "sui"], ["g", "ting"], ["s", "lan"], ["s", "sui"], ["s", "ting"]], n = +(sessionStorage.getItem("probe") || 0), wait = (t) => new Promise((r) => setTimeout(r, t));
  const tag = document.createElement("div"); tag.style.cssText = "position:fixed;left:50%;top:0;z-index:99999;font:700 13px/16px monospace;color:#0f0;background:#003;padding:0 4px"; const say = (s) => { tag.textContent = n + " " + (R[n] || []).join("-") + " " + s; };
  addEventListener("error", (e) => say("ERR " + e.message)); addEventListener("DOMContentLoaded", () => document.body.append(tag)); if (document.body) document.body.append(tag);
  const until = async (f, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await f()) return true; } catch {} await wait(100); } return false; };
  const touch = (el, type) => { const r = el.getBoundingClientRect(), t = new Touch({ identifier: 77, target: el, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }), up = type === "touchend"; el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: up ? [] : [t], targetTouches: up ? [] : [t], changedTouches: [t] })); };
  const next = () => { sessionStorage.setItem("probe", n + 1); const q = R[n + 1]; if (!q) { say("DONE"); return; } location.href = new URL(q[0] === "g" ? "/worlds/mech/index.html?test&lang=zh" : "/worlds/mech/space/index.html?test&act=1&lang=zh", location.origin).href; };
  (async () => {
    if (!R[n]) return say("DONE"); const [md, u] = R[n]; say("等载入"); localStorage.setItem("wx.mech.school", "1"); localStorage.setItem("wx.mech.met", "1"); localStorage.setItem("wx.mech.unit", u); localStorage.setItem("wx.mech.space", JSON.stringify({ school: 1 })); let dead = false; setTimeout(() => { if (!dead) next(); }, 150000);
    const g = md === "g"; await until(() => (g ? window.__m && __m.G && __m.mode === "hangar" : window.__s && __s.mode === "hub"), 90000); await wait(500); const go = document.querySelector("#gtGo"); go && go.click(); await wait(2500); say("开局");
    if (g) { const C = __m.CH[1]; await __m.setUnit(u); await __m.needCity(C.foes, C.planet, C.seed); __m.drop({ ch: C, stage: 1, tries: 0, ev: null }); await until(() => __m.mode === "cine"); __m.cine && __m.cine.skip(); await until(() => __m.mode === "play"); }
    else { if (__s.unit !== u) __s.setUnit(u); __s.launch(1, true); await until(() => __s.mode === "play"); }
    const L = () => (g ? __m.G.foes.filter((f) => f.on && !f.dead && f.st !== "in").length : __s.S.foes.filter((f) => !f.to && f.p.distanceTo(__s.S.P.p) < 640).length), on = () => (g ? __m.G.pl.ult : __s.S.P.ultT) > 0;
    setInterval(() => { if (g) { __m.G.pl.hp = __m.G.pl.max; } else { __s.S.god = true; } }, 100);
    for (let k = 0; k < 2; k++) {
      say("等敌人"); await until(() => L() >= 3, 35000); if (g) __m.G.pl.tide = 100; else __s.S.P.ult = 100; say("亮键" + L()); await wait(1600);
      const b = document.querySelector(g ? "#bTide" : "#bUlt"); say("按下"); touch(b, "touchstart"); await wait(120); touch(b, "touchend"); const ok = await until(on, 4000); if (!ok) say("没放出"); const t0 = Date.now();
      while (on() && Date.now() - t0 < 25000) { say("潮涌 " + (3 - (g ? __m.G.pl.ult : __s.S.P.ultT)).toFixed(1)); await wait(60); } for (let i = 0; i < 12; i++) { say("放完 " + i / 4); await wait(250); }
    }
    dead = true; next();
  })();
})();
