/*
 * 入学的教学条、圈和图解页：地面和太空共用。
 *   createCoach  手把手的教学条（永远在画面最下边）+ 把正在讲的东西圈出来的亮框
 *   openLegend   图解页：画面上每个标记是什么意思、每个键干什么。随时能从暂停菜单和主页打开
 * 不碰战斗逻辑，由各自的 school.js 喂内容。
 */
const CSS = `
#coach { position: relative; display: none; width: min(560px, 100%); padding: 9px 14px 11px 16px; text-align: left; background: rgba(5, 12, 20, .88); border-left: 3px solid #63dcff; pointer-events: auto; color: #f2fbff; box-shadow: 0 6px 30px rgba(0, 0, 0, .35); }
#coach.on { display: grid !important; grid-template-columns: 1fr auto; gap: 1px 14px; align-items: center; animation: coIn .28s both cubic-bezier(.2, .9, .2, 1); } @keyframes coIn { from { opacity: 0; transform: translateY(12px); } }
#coach p { grid-column: 1 / -1; display: flex; align-items: baseline; gap: 10px; margin: 0; } #coach p i { font: 700 11px/1 system-ui, sans-serif; letter-spacing: .08em; color: #7fd9f2; white-space: nowrap; font-variant-numeric: tabular-nums; } #coach p b { font-size: 18px; font-weight: 900; line-height: 1.3; }
#coach > span { font-size: 14.5px; line-height: 1.55; color: #d5e8f0; } #coach span b { color: #ffcf92; font-weight: 700; } #coach span b.r { color: #ff7a66; } #coach span b.c { color: #63dcff; } #coach span b.g { color: #7dffc8; }
#coach kbd { display: inline-block; padding: 0 7px; margin: 0 2px; border-radius: 4px; background: rgba(220, 240, 250, .16); box-shadow: inset 0 -2px rgba(0, 0, 0, .35); font: 700 13px/1.55 system-ui, sans-serif; color: #fff; }
#coach > div { display: flex; flex-direction: column; gap: 6px; } #coach button { min-width: 84px; min-height: 40px; padding: 0 14px; font-size: 14px; font-weight: 700; color: #06222c; background: #8fe6ff; border: 0; border-radius: 0; cursor: pointer; } #coach button[hidden] { display: none; }
#coach > u { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: #63dcff; transform-origin: 0 50%; transform: scaleX(0); } #coach.ok { border-color: #7dffc8; } #coach.ok > u { background: #7dffc8; transform: none; } #coach.ok p b::after { content: " ✓"; color: #7dffc8; }
#coRing { position: fixed; left: 0; top: 0; z-index: 11; pointer-events: none; opacity: 0; transition: opacity .25s; border: 2.5px solid #ffe08a; border-radius: 14px; box-shadow: 0 0 0 4px rgba(255, 224, 138, .22), 0 0 26px rgba(255, 200, 90, .55), inset 0 0 18px rgba(255, 210, 120, .22); } #coRing.on { opacity: 1; animation: coPu 1s infinite alternate ease-in-out; } #coRing.o { border-radius: 50%; } @keyframes coPu { to { box-shadow: 0 0 0 11px rgba(255, 224, 138, .08), 0 0 34px rgba(255, 200, 90, .8), inset 0 0 24px rgba(255, 210, 120, .3); } }
#coX { position: fixed; z-index: 13; display: none; left: 50%; top: max(10px, env(safe-area-inset-top)); transform: translateX(-50%); padding: 0 18px; min-height: 40px; font-size: 13.5px; color: #dff2fa; background: rgba(6, 14, 22, .62); border: 0; box-shadow: inset 0 0 0 1px rgba(200, 235, 250, .28); cursor: pointer; } .schooling #coX { display: block; }
body.port #coX { left: 14px; top: calc(max(10px, env(safe-area-inset-top)) + 88px); transform: none; padding: 0 12px; min-height: 36px; font-size: 12.5px; }
.schooling #dock > :not(#coach) { display: none !important; } .schooling:has(.sheet.on) :is(#coach, #coRing, #coX), .schooling.paused :is(#coach, #coRing, #coX), .schooling:has(#lgd) #coX { visibility: hidden; } body:not(.schooling) #coach { display: none !important; }
@media (max-height: 460px) { #coach { padding: 6px 10px 8px 12px; } #coach p b { font-size: 15px; } #coach > span { font-size: 13px; line-height: 1.45; } #coach button { min-width: 66px; min-height: 38px; padding: 0 10px; font-size: 13px; } #coX { min-height: 34px; font-size: 12.5px; } }
#lgd { position: fixed; inset: 0; z-index: 40; background: rgba(4, 9, 15, .94); color: #eef8fc; overflow: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; padding: max(14px, env(safe-area-inset-top)) max(20px, env(safe-area-inset-right)) 28px max(20px, env(safe-area-inset-left)); pointer-events: auto; touch-action: pan-y; user-select: none; }
#lgd > div { max-width: 1040px; margin: 0 auto; } #lgd header { position: sticky; top: calc(-1 * max(14px, env(safe-area-inset-top))); z-index: 2; display: flex; align-items: center; justify-content: space-between; padding: max(8px, env(safe-area-inset-top)) 0 10px; background: linear-gradient(rgba(4, 9, 15, 1) 80%, transparent); } #lgd h2 { font-size: 26px; font-weight: 900; } #lgd header button { min-width: 92px; height: 44px; font-size: 15px; font-weight: 700; color: #1b0a02; background: #ff9a4a; border: 0; cursor: pointer; }
#lgd h3 { margin: 18px 0 8px; font-size: 15px; font-weight: 700; color: #7fd9f2; } #lgd ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 8px; } #lgd li { display: grid; grid-template-columns: 58px 1fr; gap: 12px; align-items: center; min-height: 60px; padding: 8px 12px 8px 8px; background: rgba(150, 215, 240, .075); }
#lgd li > i { display: grid; place-items: center; width: 58px; height: 46px; font-style: normal; } #lgd li > i svg { width: 46px; height: 46px; } #lgd li > i kbd { padding: 3px 7px; border-radius: 5px; background: rgba(220, 240, 250, .16); box-shadow: inset 0 -2px rgba(0, 0, 0, .4); font: 700 12.5px/1.4 system-ui, sans-serif; text-align: center; } #lgd li > i em { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px rgba(210, 240, 250, .5); background: rgba(10, 18, 26, .6); font: 700 11.5px/1.1 inherit; font-style: normal; text-align: center; } #lgd li > i em.sq { border-radius: 8px; }
#lgd li b { display: block; font-size: 14.5px; line-height: 1.35; } #lgd li span { font-size: 13px; line-height: 1.5; color: #b9d0da; }
`;
let styled = false;
const style = () => { if (styled) return; styled = true; const s = document.createElement("style"); s.textContent = CSS; document.head.append(s); };

/** o = { dock 字幕坞, tr 翻译, sfx(name) , onSkip } */
export function createCoach({ dock, tr = (s) => s, sfx = () => {}, onSkip = () => {} }) {
  style(); const el = document.createElement("div"), ring = document.createElement("div"), x = document.createElement("button"); el.id = "coach"; ring.id = "coRing"; x.id = "coX"; x.type = "button"; 
  el.innerHTML = `<p><i></i><b></b></p><span></span><div><button type="button"></button></div><u></u>`; el.setAttribute("role", "status"); dock.append(el); document.body.append(ring, x);
  const q = (s) => el.querySelector(s), btn = q("button"), bar = q("u"), R = { x: 0, y: 0, w: 0, h: 0, on: false }; let cur = null, t = 0;
  const C = {
    on: false, next: false, get t() { return t; },
    begin() { x.textContent = tr(document.body.classList.contains("touch") ? "跳过入学" : "按 Esc 可以跳过"); C.on = true; C.next = false; document.body.classList.add("schooling"); },
    end() { C.on = false; cur = null; document.body.classList.remove("schooling"); el.classList.remove("on", "ok"); ring.classList.remove("on"); R.on = false; },
    /** s = { n, of, h 标题, s 正文（可带 b / kbd）, at 选择器或 ()=>矩形, round, read 读多久自动下一步 } */
    show(s) { cur = s; t = 0; C.next = false; el.classList.remove("on", "ok"); void el.offsetWidth; el.classList.add("on"); q("p i").textContent = `${tr("入学")} ${s.n} / ${s.of}`; q("p b").textContent = tr(s.h); q("span").innerHTML = tr(s.s); btn.hidden = !s.read; btn.textContent = document.body.classList.contains("touch") ? tr("明白了") : tr("回车 继续"); bar.style.transform = "scaleX(0)"; ring.classList.toggle("o", !!s.round); R.on = false; },
    /** 这一步做到了 */
    good() { el.classList.add("ok"); ring.classList.remove("on"); cur = cur && { ...cur, at: null }; sfx("good"); },
    tick(dt) {
      if (!C.on || !cur) { ring.classList.remove("on"); return; } t += dt; if (cur.read && !el.classList.contains("ok")) bar.style.transform = `scaleX(${Math.min(1, t / cur.read)})`;
      let r = null; if (cur.at) { if (typeof cur.at === "function") r = cur.at(); else { const e = document.querySelector(cur.at); if (e) { const b = e.getBoundingClientRect(); if (b.width > 2) r = { x: b.x, y: b.y, w: b.width, h: b.height }; } } }
      if (!r) { ring.classList.remove("on"); R.on = false; return; } const p = cur.pad ?? 7, k = R.on ? 1 - Math.exp(-dt * 18) : 1, W = r.w + p * 2, H = r.h + p * 2; R.x += (r.x - p - R.x) * k; R.y += (r.y - p - R.y) * k; R.w += (W - R.w) * k; R.h += (H - R.h) * k; R.on = true;
      ring.style.width = R.w.toFixed(1) + "px"; ring.style.height = R.h.toFixed(1) + "px"; ring.style.transform = `translate(${R.x.toFixed(1)}px,${R.y.toFixed(1)}px)`; ring.classList.add("on");
    },
  };
  const go = () => { if (C.on && cur && cur.read && t > 0.35) { C.next = true; sfx("ui"); } }; btn.addEventListener("click", go); x.addEventListener("click", () => C.on && onSkip());
  addEventListener("keydown", (e) => { if (C.on && (e.code === "Enter" || e.code === "NumpadEnter")) { e.preventDefault(); go(); } });
  return C;
}

/* —— 图解里的小图：画的就是画面上真正出现的样子 —— */
const S = (b) => `<svg viewBox="0 0 46 46" fill="none" stroke-linecap="square">${b}</svg>`, corner = (c, a = 7, z = 39, l = 9) => `<path stroke="${c}" stroke-width="3" d="M${a} ${a + l}V${a}h${l}M${z - l} ${a}h${l}v${l}M${z} ${z - l}v${l}h-${l}M${a + l} ${z}h-${l}v-${l}"/>`;
export const PIC = {
  foe: S(corner("#ff5642") + `<path stroke="#ff5642" stroke-width="3" d="M13 43h16"/><path stroke="rgba(255,255,255,.3)" stroke-width="3" d="M31 43h4"/>`),
  dot: S(`<circle cx="23" cy="23" r="18" stroke="rgba(150,225,255,.45)" stroke-width="1.5"/><path fill="#eafaff" d="M23 16l5 12-5-3-5 3z"/><circle cx="33" cy="14" r="3" fill="#ff4a30"/><circle cx="12" cy="17" r="3" fill="#ff4a30"/><circle cx="31" cy="33" r="4" stroke="#63dcff" stroke-width="2"/>`),
  way: S(`<path stroke="#63dcff" stroke-width="3" d="M23 9l12 12-12 12L11 21z"/><path stroke="#c8ecf8" stroke-width="2" d="M15 41h16"/>`),
  save: S(`<path fill="rgba(6,14,20,.8)" d="M3 12h40v20H3z"/><path fill="#7dffc8" d="M3 12h3v20H3z"/><path stroke="#7dffc8" stroke-width="4" d="M12 26h20"/><path stroke="rgba(255,255,255,.25)" stroke-width="4" d="M36 26h2"/><path stroke="#7dffc8" stroke-width="2.4" d="M12 19h12"/>`),
  line: S(`<path fill="rgba(255,60,30,.32)" d="M14 44L20 6h6l6 38z"/><path stroke="#ff5a30" stroke-width="2.4" d="M14 44L20 6M32 44L26 6"/>`),
  arrow: S(`<circle cx="23" cy="23" r="15" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/><path stroke="#ff4a3a" stroke-width="5" d="M10 16a15 15 0 0 1 26 0"/>`),
  crate: S(`<path fill="#ffb25c" d="M21 4h4v24h-4z" opacity=".55"/><path stroke="#ffb25c" stroke-width="2.6" d="M13 27h20v13H13z"/>`),
  wreck: S(`<path stroke="#7dff9a" stroke-width="7" stroke-linecap="butt" d="M23 8v30M8 23h30"/>`),
  hp: S(`<path stroke="rgba(255,255,255,.2)" stroke-width="5" d="M6 23h34"/><path stroke="#8fe6ff" stroke-width="5" d="M6 23h22"/>`),
  ammo: S(`<text x="23" y="27" text-anchor="middle" font-size="19" font-weight="800" fill="#fff" font-family="system-ui">32</text><path stroke="#63dcff" stroke-width="3" d="M9 36h20"/><path stroke="rgba(255,255,255,.25)" stroke-width="3" d="M33 36h4"/>`),
  hot: S(`<path stroke="rgba(255,255,255,.22)" stroke-width="5" d="M30 7a20 20 0 0 1 0 32"/><path stroke="#ffb84a" stroke-width="5" d="M38 17a20 20 0 0 0-5-8"/><path stroke="#dfe9ee" stroke-width="5" d="M30 39a20 20 0 0 0 8-11"/>`),
  arcL: S(`<path stroke="rgba(255,255,255,.22)" stroke-width="5" d="M16 7a20 20 0 0 0 0 32"/><path stroke="#bfeaff" stroke-width="5" d="M16 39a20 20 0 0 1-8-20"/>`),
  tide: S(`<circle cx="23" cy="23" r="17" fill="rgba(10,18,26,.7)"/><path fill="rgba(99,220,255,.75)" d="M23 23V6a17 17 0 1 1-16 22z"/>`),
  orange: S(corner("#ffa04a", 10, 36, 7) + `<path stroke="#ffa04a" stroke-width="2.4" d="M23 2v7"/>`),
  green: S(corner("#7dffc8", 9, 37, 7)),
  redl: S(`<path stroke="#ff4a5c" stroke-width="2.6" d="M4 42L42 6"/><circle cx="7" cy="39" r="4" fill="#ff4a5c"/>`),
  cue: S(`<circle cx="23" cy="23" r="9" stroke="rgba(255,255,255,.5)" stroke-width="2"/><circle cx="23" cy="23" r="17" stroke="#ff5642" stroke-width="3.4" stroke-dasharray="26 28"/><circle cx="23" cy="23" r="17" stroke="#ffb84a" stroke-width="3.4" stroke-dasharray="26 28" stroke-dashoffset="-27"/>`),
};
const icon = (p) => PIC[p] || (p[0] === "<" ? p : p.includes("|") ? p.split("|").map((k) => `<kbd>${k}</kbd>`).join("") : `<kbd>${p}</kbd>`);
/** secs = [[标题, [[图, 名字, 说明], …]], …]；关掉时兑现 */
export function openLegend({ title = "图解", secs, tr = (s) => s, sfx = () => {} }) {
  style(); const old = document.getElementById("lgd"); if (old) old.remove(); const el = document.createElement("section"); el.id = "lgd"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", tr(title));
  el.innerHTML = `<div><header><h2>${tr(title)}</h2><button type="button">${tr("看完了")}</button></header>${secs.map(([h, L]) => `<h3>${tr(h)}</h3><ul>${L.map(([p, n, d]) => `<li><i>${typeof p === "object" ? `<em class="${p.sq ? "sq" : ""}"${tr(p.k).length > 3 ? ' style="font-size:10px"' : ""}>${tr(p.k)}</em>` : icon(tr(p))}</i><div><b>${tr(n)}</b><span>${tr(d)}</span></div></li>`).join("")}</ul>`).join("")}</div>`;
  document.body.append(el); sfx("ui"); return new Promise((ok) => { const end = () => { removeEventListener("keydown", kd, true); el.remove(); sfx("ui"); ok(); }, kd = (e) => { if (e.code === "Escape" || e.code === "Enter") { e.preventDefault(); e.stopPropagation(); end(); } }; el.querySelector("button").onclick = end; addEventListener("keydown", kd, true); });
}
