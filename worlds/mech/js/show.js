// 演出层：标题卡、机体选择、任务简报、无线电、结算、片尾。版式和太空战场一致：黑底、冷白大字、琥珀色主按钮。
// 纯 DOM / CSS / SVG；自己挂 <link> 和 #show 根节点，不碰现有 HUD。
import { EL } from "./tactics.js";
import { t as tr, html, deep, EN, PACE } from "./i18n.js";
import { pieces, share, FULL } from "./oneline.js";
import { portrait as makePortrait, hasPortrait } from "./portraits.js";

export const CAST = deep({
  zhi: { name: "沈知潮", role: "TD-01 PILOT", ac: "#7fb8ff" }, ran: { name: "岳燃", role: "TD-02 PILOT", ac: "#ff8a5c" }, ji: { name: "白霁", role: "TD-03 PILOT", ac: "#e3c35a" },
  xi: { name: "阿汐", role: "OPERATOR", ac: "#4fd8ff" }, deng: { name: "老灯", role: "COMMAND", ac: "#d7a23c" }, shi: { name: "「蚀」", role: "UNKNOWN SIGNAL", ac: "#ff4a1c" },
  one: { name: "沈知潮", role: "THE FIRST", ac: "#bfe9ff", f: "zhi" }, ran2: { name: "岳燃", role: "TD-02 · OPEN CHANNEL", ac: "#ff8a5c", f: "ran" },
});
/** 没指定表情时按台词猜：喊话张嘴，轻松的几句带笑 */
const SMILE = /灯亮了。$|天要亮了|所以我飞得快|报到|跑快点就行|想看看那盏灯|灯は点いた|夜が明ける|だから速く|着任|走りゃ|あの灯を見て|I'll just run faster/;
const BY_NAME = { 沈知潮: "zhi", 知潮: "zhi", 岳燃: "ran", 白霁: "ji", 阿汐: "xi", 老灯: "deng", 蚀: "shi", "「蚀」": "shi" };
const STATS = deep([["hp", "耐久"], ["armor", "装甲"], ["speed", "机动"], ["fire", "火力"], ["melee", "格斗"], ["energy", "能源"]]);
const KEYS = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", Enter: "ok", NumpadEnter: "ok", Space: "ok", Escape: "back", Backspace: "back" };
const EMB = '<svg class="sw-emb" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><circle cx="32" cy="19" r="6.5"/><circle cx="32" cy="19" r="2.2" fill="var(--ac)" stroke="none"/><path d="M32 26v22M30.6 33 23 49M33.4 33 41 49M6 50q26-9 52 0"/></svg>';
const ICO = {
  lock: '<svg class="sw-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="1.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5"/></svg>',
  pin: '<svg class="sw-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2"/></svg>',
  time: '<svg class="sw-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
};
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const el = (h) => { const t = document.createElement("template"); t.innerHTML = html(h.trim()); return t.content.firstElementChild; };
const sf = () => "sw-s";
const len = (t) => Math.max(1, [...String(t || "")].length);
const wide = (t) => (EN ? Math.max(3, len(t) * 0.6) : len(t)); // 标题有几个汉字宽，定字号用
const RM = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = () => document.body.classList.contains("touch") || matchMedia("(hover: none) and (pointer: coarse)").matches;
const pick = (v) => (Array.isArray(v) ? v[isTouch() ? 0 : Math.min(1, v.length - 1)] : v);

export function createShow({ sfx = () => {} } = {}) {
  const snd = (n) => { try { sfx(n); } catch { /* 声音出错不该影响画面 */ } };
  // 样式表：等它到了再出第一屏，免得闪一下没样式的字
  let link = document.querySelector("link[data-show]");
  const ready = new Promise((ok) => {
    if (link) return ok();
    link = document.createElement("link"); link.rel = "stylesheet"; link.dataset.show = "1"; link.href = new URL("../css/show.css", import.meta.url).href;
    link.onload = link.onerror = () => ok(); document.head.append(link); setTimeout(ok, 2500);
  });
  const root = document.createElement("div"); root.id = "show"; document.body.append(root);

  // ── 阻塞屏的栈：键盘 / 手柄都只发给最上面那一屏 ──
  const stack = [];
  const top = () => stack[stack.length - 1];
  const push = (node, ctl) => { ctl.node = node; ctl.t0 = performance.now(); stack.push(ctl); root.append(node); };
  const pop = (ctl, wait = 240) => new Promise((ok) => { ctl.dead = true; ctl.node.classList.add("out"); setTimeout(() => { ctl.node.remove(); const i = stack.indexOf(ctl); if (i >= 0) stack.splice(i, 1); ok(); }, RM() ? Math.min(wait, 300) : wait); });
  addEventListener("keydown", (e) => {
    const c = top(); if (!c || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(F\d+|Tab|Shift|Control|Alt|Meta)/.test(e.key)) return;
    e.stopImmediatePropagation(); // 演出层在上面时，按键不该漏给游戏
    if (c.dead) return; const k = KEYS[e.code];
    if (c.key) { e.preventDefault(); c.key(true, e); return; }
    if (c.any) { e.preventDefault(); if (!e.repeat) c.any(); return; }
    if (k) { e.preventDefault(); if (!e.repeat || k === "left" || k === "right" || k === "up" || k === "down") c.nav(k); }
  }, true);
  addEventListener("keyup", (e) => { const c = top(); if (c && c.key && !c.dead) c.key(false, e); }, true);
  const nav = (dir) => { const c = top(); if (!c || c.dead) return false; if (c.any) c.any(); else if (c.nav) c.nav(dir); return true; };
  // 一排按钮的焦点（方向键 / 手柄）
  const focusRow = (btns, i0) => { let i = i0; const set = (n, quiet) => { i = (n + btns.length) % btns.length; btns.forEach((b, j) => b.classList.toggle("sw-fc", j === i)); if (!quiet) snd("ui"); }; set(i0, true); return { move: (d) => set(i + d), click: () => btns[i].click(), get i() { return i; } }; };
  const face = (id, mood) => { const d = el('<div class="sw-face"></div>'); if (hasPortrait(id)) d.append(makePortrait(id, { size: "100%", crop: "face", mood })); return d; };

  // ── 标题卡 ──
  function cardNode(o, inner) {
    return el(`<div class="sw-scr sw-card" style="--ac:${esc(o.accent || "#ffb84a")};--n:${o.n || wide(o.title)}${o.img ? `;--bg:url(${new URL(`../assets/planet/${o.img}.webp`, import.meta.url).href})` : ""}"><div class="cd-bg"><i></i><i></i></div>${inner}</div>`);
  }
  const cardBody = (o) => `<div class="cd-top">${EMB}<b>长明号</b><span class="sw-m">Ever Bright</span><span class="sw-sp"></span><span class="sw-m">Night Patrol</span></div>
    ${o.no ? `<div class="cd-no ${sf(o.no)}">${esc(o.no)}</div>` : ""}
    <div class="cd-ttl ${sf(o.title)}">${o.seal ? `<span class="lg-seal">${esc(o.seal)}</span>` : ""}<h1>${esc(o.title)}</h1></div>
    <div class="cd-line"></div>
    <div class="cd-en">${o.en ? `<span class="sw-m">${esc(o.en)}</span>` : ""}${o.sub ? `<p>${esc(o.sub)}</p>` : ""}</div>
    <div class="cd-haz sw-haz"></div><div class="cd-tag sw-m">${esc(o.tag || "Tide Heart")}</div>`;
  /** until：战区还没备好就先不掀开；点得早也算数，一备好马上掀 */
  function runCard(node, dur, until) {
    return ready.then(() => new Promise((res) => {
      let tm = 0, ok = !until, want = false; if (until) until.then(() => { ok = true; want && fin(); }); const ctl = { any: () => { if (performance.now() - ctl.t0 > 380) fin(); } };
      const fin = () => { if (ctl.dead) return; if (!ok) { want = true; return; } clearTimeout(tm); pop(ctl, 520).then(res); };
      node.addEventListener("pointerup", ctl.any); push(node, ctl); snd("card"); tm = setTimeout(fin, dur * 1000);
    }));
  }
  const card = (o = {}) => runCard(cardNode(o, cardBody(o)), o.dur || 3.4, o.until);
  const logo = (o = {}) => {
    const t = { title: tr(o.title || "潮心防线"), seal: tr(o.seal || ""), en: o.en || "Tide Heart", sub: tr(o.sub || "七道星门，第四十二次"), no: tr(o.no || ""), accent: o.accent }; t.n = Math.max(5, wide(t.title));
    return runCard(cardNode(t, `<div class="lg-a">${EMB}<b class="sw-s">第四十二次</b><span class="sw-m">Tideheart Line</span></div><div class="lg-b"><div class="lg-beam"></div>${cardBody(t)}</div>`), o.dur || 4.6);
  };

  // ── 机体 / 驾驶员选择 ──
  function select({ units = [], current, onPreview } = {}) {
    return ready.then(() => new Promise((res) => {
      let i = Math.max(0, units.findIndex((u) => u.id === current));
      const node = el(`<div class="sw-scr sw-sel"><div class="sl-scrim"></div>
        <div class="sw-top">${EMB}<b>机体选择</b><span class="sw-m">Unit Select</span><span class="sw-sp"></span><span class="sw-hint">${isTouch() ? "点下方编号或左右滑动切换" : "← → 切换　Enter 确认　Esc 返回"}</span></div>
        <div class="sl-left"><div class="sl-pt"><b class="sl-num sw-m"></b><div class="sl-ptin"></div><div class="sl-lk">${ICO.lock}<b>未解锁</b><span></span></div></div>
          <div class="sl-pi"><div class="sw-cap">驾驶员<span class="sw-m">Pilot</span></div><div class="sl-nm"><h3></h3><span></span></div><p class="sl-bl"></p><p class="sl-qt"></p></div></div>
        <div class="sl-right"><div class="sl-code"><span class="sw-m"></span><b class="sw-s"></b></div><div class="sl-name"><h2></h2><div><span class="sw-m"></span><span></span></div></div>
          <div class="sl-stats">${STATS.map(([k, n]) => `<div class="sl-st" data-k="${k}"><span>${n}</span><div class="sl-seg"><i></i><i></i><i></i><i></i><i></i></div><b></b></div>`).join("")}</div>
          <div class="sl-arms"><div class="sw-cap">武装<span class="sw-m">Arms</span></div><p></p></div><div><div class="sw-cap">技能<span class="sw-m">Skills</span></div><div class="sl-sk"></div></div></div>
        <div class="sl-bot"><button class="sw-btn" data-a="back">返回</button><div class="sl-tabs" role="tablist">${units.map((u, j) => `<button class="sl-tab" role="tab" data-i="${j}" style="--tc:${esc(u.accent || "#ffb84a")}"><span class="sw-m">${esc(num(u, j))}</span><span><b class="${sf(u.name)}">${esc(u.name)}</b><small>${esc(u.no || u.code || "")}</small></span>${u.locked ? ICO.lock : ""}</button>`).join("")}</div><button class="sw-btn sw-pri" data-a="go">确认机体</button></div></div>`);
      const $ = (s) => node.querySelector(s), L = $(".sl-left"), R = $(".sl-right"), go = $('[data-a="go"]'), tabs = [...node.querySelectorAll(".sl-tab")], pts = {};
      const render = (dir) => {
        const u = units[i], p = u.pilot || {}; node.classList.toggle("lk", !!u.locked);
        $(".sl-num").textContent = num(u, i); const box = $(".sl-ptin"); pts[p.id] = pts[p.id] || (hasPortrait(p.id) ? makePortrait(p.id, { size: "100%" }) : document.createElement("i")); box.replaceChildren(pts[p.id]);
        $(".sl-lk span").textContent = tr(u.lockHint || ""); const h3 = $(".sl-nm h3"); h3.className = sf(p.name); h3.textContent = p.name || ""; $(".sl-nm span").textContent = [p.age && tr(p.age + " 岁"), tr(p.sex)].filter(Boolean).join(" · ");
        $(".sl-bl").textContent = p.blurb || ""; $(".sl-qt").textContent = p.quote || ""; $(".sl-qt").style.display = p.quote ? "" : "none";
        $(".sl-code .sw-m").textContent = u.code || ""; $(".sl-code b").textContent = u.no || ""; $(".sl-code b").className = sf(u.no);
        const h2 = $(".sl-name h2"); h2.className = sf(u.name); h2.textContent = u.name || ""; $(".sl-name .sw-m").textContent = typeof u.en === "string" ? u.en : String(u.id || "").toUpperCase(); $(".sl-name div span:last-child").textContent = u.role || "";
        for (const r of node.querySelectorAll(".sl-st")) { const v = Math.max(0, Math.min(5, Math.round((u.stats || {})[r.dataset.k] || 0))); r.lastElementChild.textContent = v; [...r.querySelectorAll("i")].forEach((s, j) => s.classList.toggle("f", j < v)); }
        $(".sl-arms p").textContent = (u.weapons || (u.gun ? [u.gun.name] : [])).join(" · ");
        const sk = u.skills || [["技能", u.skill], ["追刀", u.follow], ["分支", u.branch], ["终结", u.finisher], ["必杀", u.ult]].filter((x) => x[1]).map(([tag, s]) => ({ tag, ...s }));
        $(".sl-sk").innerHTML = html(sk.map((s) => `<div><em>${esc(s.tag || "技能")}</em><b>${esc(s.name)}</b><span>${esc(s.desc || "")}</span></div>`).join(""));
        tabs.forEach((t, j) => { t.classList.toggle("on", j === i); t.setAttribute("aria-selected", j === i); });
        go.classList.toggle("sw-off", !!u.locked); go.textContent = tr(u.locked ? "尚未解锁" : "确认机体");
        if (dir) { const a = dir > 0 ? "sw-anR" : "sw-anL"; for (const x of [L, R]) { x.classList.remove("sw-anL", "sw-anR"); void x.offsetWidth; x.classList.add(a); } }
        if (onPreview) try { onPreview(u.id); } catch (e) { console.error(e); }
      };
      const to = (j) => { j = (j + units.length) % units.length; if (j === i) return; const d = j > i ? 1 : -1; i = j; snd("ui"); render(d); };
      const done = (v) => { if (ctl.dead) return; snd("ui"); pop(ctl).then(() => res(v)); };
      const confirm = () => { if (units[i].locked) { go.classList.remove("sw-shake"); void go.offsetWidth; go.classList.add("sw-shake"); return; } done({ id: units[i].id }); };
      const ctl = { nav: (d) => { if (d === "left" || d === "up") to(i - 1); else if (d === "right" || d === "down") to(i + 1); else if (d === "ok") confirm(); else if (d === "back") done(null); } };
      node.addEventListener("click", (e) => { const t = e.target.closest("button"); if (!t) return; if (t.dataset.i) to(+t.dataset.i); else if (t.dataset.a === "go") confirm(); else done(null); });
      let sx = null, sy = 0; // 在两侧面板 / 底栏上左右滑动切换；屏幕中间留给三维机库
      node.addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; }); node.addEventListener("pointerup", (e) => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) to(i + (dx < 0 ? 1 : -1)); }); node.addEventListener("pointercancel", () => { sx = null; });
      render(0); push(node, ctl);
    }));
  }
  const num = (u, j) => (String(u.code || "").match(/(\d+)\s*$/) || [0, j + 1])[1].toString().replace(/^0+/, "");

  // ── 任务简报：左边是这颗星球和故事，右边选难度、看目标 ──
  function brief(o = {}) {
    return ready.then(() => new Promise((res) => {
      const u = o.unit && typeof o.unit === "object" ? o.unit : null, p = o.pilot && typeof o.pilot === "object" ? o.pilot : (u && u.pilot) || {}, pid = p.id, thr = Math.max(0, Math.min(5, o.threat | 0)), ul = o.unlock, T = o.tiers || [], IN = o.intel || [], uOf = (id) => o.units.find((q) => q.id === id), gly = (a) => `<svg viewBox="0 0 24 24"><use href="#e-${a}"/></svg>`;
      let tier = o.tier | 0;
      const node = el(`<div class="sw-scr sw-brief" style="--ac:#ffb84a"><i class="bf-bg"></i>
        <div class="bf-body"><div class="bf-l"><div class="bf-no">${esc(o.no || "")}</div><div class="bf-ttl"><h1>${esc(o.title)}</h1>${o.en ? `<span class="sw-m">${esc(o.en)}</span>` : ""}</div>
            <div class="bf-meta">${o.type ? `<em>${esc(o.type)}</em>` : ""}${o.place ? `<span>${ICO.pin}${esc(o.place)}</span>` : ""}${o.time ? `<span>${ICO.time}${esc(o.time)}</span>` : ""}${o.kit ? `<span class="bf-kt" style="--kc:${o.kit.col}">${esc(tr("多掉"))}「${esc(tr(o.kit.n))}」</span>` : ""}</div><div class="bf-tx">${(o.text || []).map((t) => `<p>${esc(t)}</p>`).join("")}</div>${o.note ? `<div class="bf-nt"><em>${o.note.n ? `操纵杆底下的字条 · 第 ${o.note.n} 次` : "操纵杆底下的字条"}</em><p>${esc(o.note.t)}</p></div>` : ""}</div>
          <div class="bf-r">${IN.length || o.plans ? `<div class="bf-tabs" role="tablist"><button data-p="0" class="on">目标</button>${IN.length ? '<button data-p="1">敌情</button>' : ""}${o.plans ? '<button data-p="2">战法</button>' : ""}</div>` : ""}
            ${IN.length ? `<div class="bf-pane" data-pane="1" hidden><ul class="bf-in">${IN.map((x) => { const q = uOf(x.u); return `<li class="${x.a}"><span class="wk ${x.a}">${gly(x.a)}</span><div><b>${esc(x.name)}</b><em>弱点</em><em class="w">${esc(EL[x.a].n)}</em><em>${esc(q.name)}</em><em>${esc(q.pilot.name)}</em><p>${esc(x.tip)}</p>${x.turn ? "<p>每破一次防，弱点会换一种。看图标再换人。</p>" : ""}</div></li>`; }).join("")}<li><span class="wk">${gly("cmd")}</span><div><b>指挥机</b><p>飞鳞由它牵着。先打掉它，整群一起掉下来。</p></div></li></ul></div>` : ""}
            ${o.plans ? `<div class="bf-pane" data-pane="2" hidden>${Object.keys(o.plans.def).map((k) => `<div class="bf-pl" data-u="${k}"><div class="sw-cap">${esc(uOf(k).name)}</div><div>${o.plans.def[k].map((x, i) => `<button data-pl="${i}"><b>${esc(x.n)}</b><span>${esc(x.d)}</span></button>`).join("")}</div></div>`).join("")}</div>` : ""}
            <div class="bf-pane bf-p0" data-pane="0">${T.length ? `<div><div class="sw-cap">难度</div><div class="bf-tier">${T.map((x, i) => `<button data-t="${i}" class="${x.locked ? "lk" : ""}"><b>${esc(x.name)}</b><span>${x.locked ? "先用标准打通这一章" : x.rank ? `<i>${esc(x.rank)}</i>` : "未完成"}</span></button>`).join("")}</div><div class="bf-mods">${(o.mods || []).map((m) => `<p><b>${esc(m.name)}</b><span>${esc(m.desc)}</span></p>`).join("")}</div></div>` : ""}
            ${(o.goals || []).length ? `<div><div class="sw-cap">作战目标</div><ol class="bf-goals">${o.goals.map((g) => `<li>${esc(g)}</li>`).join("")}</ol></div>` : ""}
            ${ul ? `<div class="bf-ul"><b>限制器解除 · ${esc(ul.name)}</b><p>${esc(ul.desc || "")}</p>${ul.how ? `<p>${esc(pick(ul.how))}</p>` : ""}</div>` : ""}
            <div class="bf-row"><div><div class="sw-cap">威胁</div><div class="bf-thr">${[1, 2, 3, 4, 5].map((k) => `<i${k <= thr ? ' class="f"' : ""}></i>`).join("")}</div></div>${o.haz ? `<div class="bf-hz"><div class="sw-cap">环境</div><b>${esc(o.haz)}</b><p>${esc(o.tip || "")}</p></div>` : ""}</div></div></div></div>
        <div class="sw-bot"><button class="sw-btn" data-a="back">返回</button><button class="sw-btn" data-a="map">星图</button><div class="bf-unit"><div data-face></div><div><b>${esc(u ? u.name : "")}</b><span>${esc(p.name || "")}</span></div></div><button class="sw-btn sw-pri" data-a="go">出击</button></div></div>`);
      if (o.art) node.querySelector(".bf-bg").style.backgroundImage = `url("${new URL(`../assets/story/${o.art}.webp`, import.meta.url).href}")`;
      if (o.planet) node.querySelector(".bf-bg").style.backgroundImage = `url("${new URL(`../assets/planet/${o.planet}.webp`, import.meta.url).href}")`;
      const f = node.querySelector("[data-face]"); if (hasPortrait(pid)) f.replaceWith(face(pid)); else f.remove();
      const tb = [...node.querySelectorAll(".bf-tier button")], setT = (i, quiet) => { if (!T[i]) return; if (T[i].locked) { tb[i].classList.remove("sw-shake"); void tb[i].offsetWidth; tb[i].classList.add("sw-shake"); return; } tier = i; tb.forEach((b, j) => { b.classList.toggle("on", j === i); b.setAttribute("aria-pressed", j === i); }); node.classList.toggle("deep", i === 2); if (!quiet && o.onTier) o.onTier(i); }; setT(tier, true);
      const row = focusRow([...node.querySelectorAll(".sw-bot .sw-btn")], 2);
      let gone = 0; const done = (v) => { if (ctl.dead || gone) return; snd("ui"); if (v === "go" && o.hold) { gone = 1; res(v); setTimeout(() => pop(ctl), 1500); return; } /* hold：换页用。简报留在原地，直到换场的画面盖上来，机库不会闪回 */ pop(ctl).then(() => res(v)); };
      const ctl = { nav: (d) => { if (d === "left") row.move(-1); else if (d === "right") row.move(1); else if (d === "up" || d === "down") setT(Math.max(0, Math.min(2, tier + (d === "up" ? -1 : 1)))); else if (d === "ok") row.click(); else done("back"); } };
      node.addEventListener("click", (e) => { const t = e.target.closest("button"); if (!t) return; if (t.dataset.t) setT(+t.dataset.t); else if (t.dataset.a) done(t.dataset.a); });
      const drawP = () => { if (!o.plans) return; for (const g of node.querySelectorAll(".bf-pl")) g.querySelectorAll("button").forEach((b, i) => { const on = o.plans.now[g.dataset.u] === i; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); }; drawP();
      node.addEventListener("click", (e) => { const b = e.target.closest(".bf-r button"); if (!b) return; if (b.dataset.p) { snd("ui"); node.querySelectorAll(".bf-tabs button").forEach((x) => x.classList.toggle("on", x === b)); node.querySelectorAll(".bf-pane").forEach((x) => (x.hidden = x.dataset.pane !== b.dataset.p)); node.querySelector(".bf-r").scrollTop = 0; } else if (b.dataset.pl) { snd("ui"); o.plans.now[b.closest(".bf-pl").dataset.u] = +b.dataset.pl; o.plans.set(o.plans.now); drawP(); } });
      push(node, ctl); snd("mission");
    }));
  }

  // ── 无线电：同一个节点反复用；打字效果是每个字一个 span + 动画延时，战斗中不触发重排 ──
  const tkWrap = el('<div class="sw-talk" aria-live="polite"><div class="tk"><div class="tk-pt sw-face"></div><div class="tk-bd"><div class="tk-nm"><b></b><span class="sw-m"></span></div><p class="tk-tx"></p></div><p class="tk-1" aria-hidden="true"><b></b><span></span></p></div></div>');
  (document.getElementById("dock") || root).append(tkWrap); /* 通讯也排进底部字幕坞 */
  const tk = tkWrap.firstElementChild, tkPt = tk.querySelector(".tk-pt"), tkNm = tk.querySelector(".tk-nm b"), tkRole = tk.querySelector(".tk-nm span"), tkTx = tk.querySelector(".tk-tx"), tk1 = tk.querySelector(".tk-1"), tkFaces = {};
  let tq = [], tOn = false, tT = 0, tS = 0, tY = 0, tFace = null, cur = null, held = false, t0 = 0, tW = 0, tC = 0;
  const tStop = () => { clearTimeout(tT); clearTimeout(tS); clearInterval(tY); if (tFace) tFace.classList.remove("pt-speak"); };
  /** 计时走完再做 f；中间被警告盖住的时间会补上 */
  function tWait(ms, f) { clearTimeout(tT); tT = setTimeout(() => { if (tW > 0) { const w = tW; tW = 0; tWait(w, f); } else f(); }, ms); }
  /** 战斗里：整句亮够两秒，缩成一行，长句一段一段出完 */
  function tMini(l) {
    const left = Math.max(0, l.ms - FULL); if (document.body.dataset.mode !== "play" || left < 700) return tWait(left, tNext); if (!tk.offsetWidth && (l.hid = (l.hid || 0) + 1) < 16) return tWait(200, () => tMini(l)); /* 正被警告盖着：量不出宽度，等露出来再缩 */ clearTimeout(tS); clearInterval(tY); if (tFace) tFace.classList.remove("pt-speak");
    tk1.firstElementChild.textContent = tkNm.textContent; tk.classList.add("mini"); const box = tk1.lastElementChild, L = pieces(l.text, box.clientWidth || 300, box), T = share(L, left); let i = 0; const go = () => { if (i >= L.length) return tNext(); box.textContent = L[i]; tWait(T[i++], go); }; go();
  }
  function tNext() {
    tStop(); tW = Math.max(0, Math.min(3200, tC - performance.now())); if (held) return; const l = (cur = tq.shift()); t0 = performance.now(); if (!l) { tOn = false; tk.classList.remove("on"); return; } tOn = true;
    l.text = tr(l.text || ""); if (!l.mood) l.mood = SMILE.test(l.text) ? "smile" : (EN ? /!/ : /！|ッ/).test(l.text) ? "shout" : undefined; const id = CAST[l.who] ? l.who : BY_NAME[l.who], c = CAST[id], chars = [...String(l.text || "")], step = RM() ? 0 : 26 * PACE, typing = chars.length * step;
    tk.style.setProperty("--ac", c ? c.ac : "#e8eef0"); tk.classList.toggle("np", !c); tk.classList.remove("mini"); tkNm.textContent = c ? c.name : String(l.who || ""); tkRole.textContent = c ? c.role : "";
    if (c) { tFace = tkFaces[id] = tkFaces[id] || makePortrait(c.f || id, { size: "100%", crop: "face" }); tFace.setMood(l.mood === "talk" ? "calm" : l.mood); if (tkPt.firstChild !== tFace) tkPt.replaceChildren(tFace); if (typing && l.mood !== "hurt") { tFace.classList.add("pt-speak"); tS = setTimeout(() => tFace.classList.remove("pt-speak"), typing); } } else tFace = null;
    tkTx.innerHTML = chars.map((ch, i) => `<span style="animation-delay:${i * step}ms">${esc(ch)}</span>`).join(""); tk.classList.add("on");
    if (typing) { let n = 0; const max = Math.ceil(typing / 80); snd("type"); tY = setInterval(() => { if (++n >= max) clearInterval(tY); else snd("type"); }, 80); }
    l.ms = Math.max(typing + 1100, (l.dur || 2.2 + chars.length * 0.11 * PACE) * 1000, EN ? 1100 + chars.length * 42 : 0); if (l.ms > FULL) tWait(FULL, () => tMini(l)); else tWait(l.ms, tNext);
  }
  function talk(who, text, { dur, mood } = {}) { tq.push({ who, text, dur, mood }); if (tq.length > 4) tq.shift(); if (!tOn) { tOn = true; ready.then(tNext); } }
  /** 大招演出时先不说话：没说完的那句留着，放完了重新说 */
  function holdTalk(b) { if (b === held) return; held = b; if (b) { if (tOn && cur && performance.now() - t0 < cur.ms * 0.7) tq.unshift(cur); tStop(); tk.classList.remove("on"); } else if (tq.length) { tOn = true; ready.then(tNext); } else tOn = false; }
  /** 红字警告盖住台词的那一会儿，台词等着 */
  const waitTalk = (ms) => { const n = performance.now(); if (tOn) tW = Math.min(3200, tW + Math.max(0, n + ms - Math.max(n, tC))); tC = Math.max(tC, n + ms); };
  function clearTalk() { tq = []; cur = null; tStop(); tOn = false; tk.classList.remove("on"); }

  // ── 限制器解除 ──
  function unlock(o = {}) {
    return ready.then(() => new Promise((res) => {
      const node = el(`<div class="sw-unlock" style="--ac:${esc(o.accent || "#ffb84a")}"><div class="ul-hz"></div><div class="ul-in"><div class="ul-a"><span class="sw-m">Limiter Release</span><b class="sw-s">限制器解除</b></div>
        <div class="ul-b"><em>${esc(o.tag || "新技能")}</em><b>${esc(o.name || "")}</b><p>${esc(o.desc || "")}</p>${o.how ? `<p>${esc(pick(o.how))}</p>` : ""}</div></div><div class="ul-hz"></div></div>`);
      root.append(node); snd("unlock"); setTimeout(() => { node.remove(); res(); }, (o.dur || 2.6) * 1000);
    }));
  }

  // ── 结算 ──
  function result(o = {}) {
    return ready.then(() => new Promise((res) => {
      const win = !!o.win, bt = win ? (o.next ? [["next", "下一关", 1], ["retry", "再来一次"], ["hangar", "返回机库"]] : [["hangar", "返回机库", 1], ["retry", "再来一次"]]) : [["retry", "再次出击", 1], ["hangar", "返回机库"]];
      const ttl = tr(o.heading || (win ? "任务完成" : "任务失败"));
      const node = el(`<div class="sw-scr sw-res${win ? "" : " fail"}" style="--ac:${esc(win ? o.accent || "#ffb84a" : "#ff4a1c")}"><div class="rs-in">
        <div class="rs-hd"><span class="sw-m">${win ? "Mission Complete" : "Mission Failed"}</span><div class="rs-ttl"><h1 class="${sf(ttl)}">${esc(ttl)}</h1></div><div class="rs-line"></div></div>
        <div class="rs-sub">${o.no ? `<b class="${sf(o.no)}">${esc(o.no)}</b>` : ""}${esc(o.title || "")}</div>
        ${o.rank ? `<div class="rs-rk"><b>${esc(o.rank)}</b><span class="sw-m">Rank</span></div>` : ""}
        <div class="rs-rows">${(o.rows || []).map(([a, b], j) => `<div style="--i:${j}"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join("")}</div>
        ${o.score != null ? `<div class="rs-sc"><span>得分</span><b>${o.best ? "<em>新纪录</em>" : ""}${esc(o.score)}</b></div>` : ""}${o.reward ? `<div class="rs-rw"><em>获得</em>${esc(o.reward)}</div>` : ""}
        ${o.loot && o.loot.length ? `<div class="rs-lt">${o.loot.map((it, j) => `<i class="r${it.r}${it.x ? " rx" : ""}" style="--i:${j}" title="${esc(it.name)}"><img src="${it.img}" alt="${esc(it.name)}"></i>`).join("")}${o.more ? `<span>+${o.more}</span>` : ""}</div>` : ""}${o.sig ? `<div class="rs-sg"><img src="${o.sig.img}" alt=""><span><b>${esc(o.sig.name)}</b>${esc(tr(o.sig.left > 1 ? "这次没掉，再打两次必掉" : "这次没掉，下一次必掉"))}</span></div>` : ""}
        <div class="rs-bt">${bt.map(([a, t, pri]) => `<button class="sw-btn${pri ? " sw-pri" : ""}" data-a="${a}">${t}</button>`).join("")}</div></div></div>`);
      const row = focusRow([...node.querySelectorAll(".rs-bt .sw-btn")], 0);
      const done = (v) => { if (ctl.dead || performance.now() - ctl.t0 < 500) return; snd("ui"); pop(ctl).then(() => res(v)); };
      const ctl = { nav: (d) => { if (d === "left" || d === "up") row.move(-1); else if (d === "right" || d === "down") row.move(1); else if (d === "ok") row.click(); else done("hangar"); } };
      node.addEventListener("click", (e) => { const t = e.target.closest("button"); if (t) done(t.dataset.a); });
      push(node, ctl); if (win) snd("mission");
    }));
  }

  // ── 片尾：尾声字幕 → 滚动名单 → 最后一张卡。按住 3 秒才能跳过 ──
  function ending({ lines = [], credits = [], final, accent } = {}) {
    return ready.then(() => new Promise((res) => {
      const node = el(`<div class="sw-scr sw-end" style="--ac:${esc(accent || "#ffb84a")}${final ? ";--n:" + wide(final.title) : ""}"><div class="en-sh"></div><div class="en-ln"><b></b><p></p></div>
        <div class="en-roll"><div class="en-ri">${EMB}<h2 class="sw-s">潮心防线</h2><span class="sw-m">Tide Heart</span>${credits.map(([a, b]) => `<div class="en-cr"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join("")}</div></div>
        ${final ? `<div class="en-fin"><h1 class="${sf(final.title)}">${esc(final.title)}</h1><i></i><p>${esc(final.sub || "")}</p><small>${isTouch() ? "点击屏幕返回" : "按任意键返回"}</small></div>` : ""}
        <div class="en-skip"><span>按住跳过</span><i></i></div></div>`);
      const ln = node.querySelector(".en-ln"), skip = node.querySelector(".en-skip"), timers = []; let canExit = false, hT = 0, pulse = 0, pulseT = 0;
      const T = (ms) => new Promise((ok) => timers.push(setTimeout(ok, ms)));
      const done = () => { if (ctl.dead) return; timers.forEach(clearTimeout); clearTimeout(hT); pop(ctl, 600).then(res); };
      const hold = (on) => { if (canExit) { if (on) done(); return; } clearTimeout(hT); skip.classList.toggle("hold", on); if (on) hT = setTimeout(done, 3000); };
      const ctl = { key: (down, e) => { if (down && e.repeat) return; hold(down); },
        // 手柄：按住时每帧（或至少每 0.3 秒）调一次 nav，连续 3 秒算长按
        nav: () => { if (canExit) return done(); const now = performance.now(); if (now - pulseT > 350) { pulse = now; skip.classList.remove("hold"); void skip.offsetWidth; skip.classList.add("hold"); } pulseT = now; clearTimeout(hT); hT = setTimeout(() => skip.classList.remove("hold"), 360); if (now - pulse >= 3000) done(); } };
      node.addEventListener("pointerdown", () => hold(true)); for (const ev of ["pointerup", "pointercancel", "pointerleave"]) node.addEventListener(ev, () => { if (!canExit) hold(false); });
      push(node, ctl);
      (async () => {
        await T(1400);
        for (const l of lines) { if (ctl.dead) return; const c = CAST[l.who] || CAST[BY_NAME[l.who]]; ln.firstElementChild.textContent = c ? c.name : l.who || ""; ln.lastElementChild.textContent = tr(l.text || ""); ln.classList.add("on"); await T((l.dur || 2.6 + len(l.text) * (EN ? 0.055 : 0.13)) * 1000); ln.classList.remove("on"); await T(1100); }
        if (ctl.dead) return;
        if (credits.length) { const rd = 9 + credits.length * 1.9; node.style.setProperty("--rd", rd + "s"); node.classList.add("roll"); await T(rd * 1000 - 600); }
        if (ctl.dead) return; if (!final) return done();
        node.classList.remove("roll"); node.classList.add("fin"); snd("card"); await T(2400); canExit = true; const s = node.querySelector(".en-fin small"); if (s) s.classList.add("on");
      })();
    }));
  }

  return {
    el: root, ready, portrait: (id, o) => makePortrait(id, o), card, logo, select, brief, talk, clearTalk, holdTalk, waitTalk, unlock, result, ending, nav,
    get busy() { return stack.length > 0; },
  };
}
