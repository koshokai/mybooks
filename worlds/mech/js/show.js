// 潮汐机关 · 演出层：标题卡、机体选择、任务简报、无线电、章节、结算、片尾。
// 纯 DOM / CSS / SVG；自己挂 <link> 和 #show 根节点，不碰现有 HUD。
import { t as tr, html, deep, JA, SERIF } from "./i18n.js";
import { portrait as makePortrait, hasPortrait } from "./portraits.js";

// 标题字体（Tide Serif = Noto Serif SC 900 子集）里有的字；标题里出现别的字时整行退回黑体，避免一行里混两种字
const COVER = new Set("一七三上下不与东中之九了二云五亮人他们件价任低住体作你侵光入全八六关再决出击利到制前剧务励北十单南卫去叁号名后员和器四回在地城堤塔墟声壹外夜大天失奖女她威守完家少尾山岳岸工已年序库归录影心感愿成我战技报择指按挥掘援操收救斗新日旧明星是暗最月有望未机条来果标核案档桥梦次武死水汐江沈沉没河海深港游湖潜潮澜火灯燃燧玩球生男白的目知破确章竣第简约纪线终继续老者胁胜能节落蚀蛟街装西解誓认讯记评试诺谢败贰起路跳过近返远选通道醒里重量锁长门队防阿限除雨雪零雷雾霁霆风驶驾高黎黑ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ·「」—-:./…、，。！？");
export const CAST = deep({
  zhi: { name: "沈知潮", role: "TD-01 PILOT", ac: "#f0700e" }, ran: { name: "岳燃", role: "TD-02 PILOT", ac: "#e2261a" }, ji: { name: "白霁", role: "TD-03 PILOT", ac: "#f4d43a" },
  xi: { name: "阿汐", role: "OPERATOR", ac: "#4fd8ff" }, deng: { name: "老灯", role: "COMMAND", ac: "#d7a23c" }, shi: { name: "「蚀」", role: "UNKNOWN SIGNAL", ac: "#ff4a1c" },
});
/** 没指定表情时按台词猜：喊话张嘴，轻松的几句带笑 */
const SMILE = /灯亮了。$|天要亮了|所以我飞得快|报到|跑快点就行|想看看那盏灯|灯は点いた|夜が明ける|だから速く|着任|走りゃ|あの灯を見て/;
const BY_NAME = { 沈知潮: "zhi", 知潮: "zhi", 岳燃: "ran", 白霁: "ji", 阿汐: "xi", 老灯: "deng", 蚀: "shi", "「蚀」": "shi" };
const STATS = deep([["hp", "耐久"], ["armor", "装甲"], ["speed", "机动"], ["fire", "火力"], ["melee", "格斗"], ["energy", "能源"]]);
const KEYS = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", Enter: "ok", NumpadEnter: "ok", Space: "ok", Escape: "back", Backspace: "back" };
const EMB = '<svg class="sw-emb" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><path d="M8 43h48M22 48a10 4 0 0 0 20 0M14.5 48a17.5 8 0 0 0 35 0"/><path d="M29 43l1.6-20h2.8L35 43z" fill="currentColor" stroke="none"/><circle cx="32" cy="19" r="3.2" fill="var(--ac)" stroke="none"/><path d="M36.5 18L58 9.5v17z" fill="currentColor" stroke="none" opacity=".5"/></svg>';
const ICO = {
  lock: '<svg class="sw-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="1.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5"/></svg>',
  pin: '<svg class="sw-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2"/></svg>',
  time: '<svg class="sw-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
};
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const el = (h) => { const t = document.createElement("template"); t.innerHTML = html(h.trim()); return t.content.firstElementChild; };
const sf = (t) => "sw-s" + ([...String(t || "")].every((c) => (JA ? SERIF : COVER).has(c)) ? "" : " sw-nf");
const len = (t) => Math.max(1, [...String(t || "")].length);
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
  }).then(() => document.fonts && document.fonts.load ? Promise.race([document.fonts.load(`900 40px "${JA ? "Tide Serif JP" : "Tide Serif"}"`, "潮"), new Promise((r) => setTimeout(r, 1200))]).catch(() => {}) : 0);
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
    return el(`<div class="sw-scr sw-card" style="--ac:${esc(o.accent || "#f0700e")};--n:${o.n || len(o.title)}"><div class="cd-bg"><i></i><i></i></div>${inner}</div>`);
  }
  const cardBody = (o) => `<div class="cd-rip"></div><div class="cd-gauge"></div>
    <div class="cd-top">${EMB}<b>潮汐机关</b><span class="sw-m">Tide Organ</span><span class="sw-sp"></span><span class="sw-m">Operation Log</span></div>
    ${o.no ? `<div class="cd-no ${sf(o.no)}">${esc(o.no)}</div>` : ""}
    <div class="cd-ttl ${sf(o.title)}">${o.seal ? `<span class="lg-seal">${esc(o.seal)}</span>` : ""}<h1>${esc(o.title)}</h1></div>
    <div class="cd-line"></div><div class="cd-ref ${sf(o.title)}" aria-hidden="true"><span>${o.seal ? `<span class="lg-seal">${esc(o.seal)}</span>` : ""}<i>${esc(o.title)}</i></span></div>
    <div class="cd-en">${o.en ? `<span class="sw-m">${esc(o.en)}</span>` : ""}${o.sub ? `<p>${esc(o.sub)}</p>` : ""}</div>
    <div class="cd-haz sw-haz"></div><div class="cd-tag sw-m">${esc(o.tag || "Tide Heart")}<br>${esc(o.tag2 || "Record / Sealed")}</div>`;
  function runCard(node, dur) {
    return ready.then(() => new Promise((res) => {
      let tm = 0; const ctl = { any: () => { if (performance.now() - ctl.t0 > 380) fin(); } };
      const fin = () => { if (ctl.dead) return; clearTimeout(tm); pop(ctl, 520).then(res); };
      node.addEventListener("pointerup", ctl.any); push(node, ctl); snd("card"); tm = setTimeout(fin, dur * 1000);
    }));
  }
  const card = (o = {}) => runCard(cardNode(o, cardBody(o)), o.dur || 3.4);
  const logo = (o = {}) => {
    const t = { title: tr(o.title || "潮心防线"), seal: tr(o.seal || "澜"), en: o.en || "Tide Heart", sub: tr(o.sub || "潮汐机关 · 作战记录"), no: tr(o.no || ""), accent: o.accent, n: 5 };
    return runCard(cardNode(t, `<div class="lg-a">${EMB}<b class="sw-s">潮汐机关</b><span class="sw-m">Tide Organ</span></div><div class="lg-b"><div class="lg-beam"></div>${cardBody(t)}</div>`), o.dur || 4.6);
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
        <div class="sl-bot"><button class="sw-btn" data-a="back">返回</button><div class="sl-tabs" role="tablist">${units.map((u, j) => `<button class="sl-tab" role="tab" data-i="${j}" style="--tc:${esc(u.accent || "#f0700e")}"><span class="sw-m">${esc(num(u, j))}</span><span><b class="${sf(u.name)}">${esc(u.name)}</b><small>${esc(u.no || u.code || "")}</small></span>${u.locked ? ICO.lock : ""}</button>`).join("")}</div><button class="sw-btn sw-pri" data-a="go">确认机体</button></div></div>`);
      const $ = (s) => node.querySelector(s), L = $(".sl-left"), R = $(".sl-right"), go = $('[data-a="go"]'), tabs = [...node.querySelectorAll(".sl-tab")], pts = {};
      const render = (dir) => {
        const u = units[i], p = u.pilot || {}; node.style.setProperty("--ac", u.accent || "#f0700e"); node.classList.toggle("lk", !!u.locked);
        $(".sl-num").textContent = num(u, i); const box = $(".sl-ptin"); pts[p.id] = pts[p.id] || (hasPortrait(p.id) ? makePortrait(p.id, { size: "100%" }) : document.createElement("i")); box.replaceChildren(pts[p.id]);
        $(".sl-lk span").textContent = tr(u.lockHint || ""); const h3 = $(".sl-nm h3"); h3.className = sf(p.name); h3.textContent = p.name || ""; $(".sl-nm span").textContent = [p.age && tr(p.age + " 岁"), tr(p.sex)].filter(Boolean).join(" · ");
        $(".sl-bl").textContent = p.blurb || ""; $(".sl-qt").textContent = p.quote || ""; $(".sl-qt").style.display = p.quote ? "" : "none";
        $(".sl-code .sw-m").textContent = u.code || ""; $(".sl-code b").textContent = u.no || ""; $(".sl-code b").className = sf(u.no);
        const h2 = $(".sl-name h2"); h2.className = sf(u.name); h2.textContent = u.name || ""; $(".sl-name .sw-m").textContent = typeof u.en === "string" ? u.en : String(u.id || "").toUpperCase(); $(".sl-name div span:last-child").textContent = u.role || "";
        for (const r of node.querySelectorAll(".sl-st")) { const v = Math.max(0, Math.min(5, Math.round((u.stats || {})[r.dataset.k] || 0))); r.lastElementChild.textContent = v; [...r.querySelectorAll("i")].forEach((s, j) => s.classList.toggle("f", j < v)); }
        $(".sl-arms p").textContent = (u.weapons || (u.gun ? [u.gun.name] : [])).join(" · ");
        const sk = u.skills || [["技能", u.skill], ["终结", u.finisher], ["必杀", u.ult]].filter((x) => x[1]).map(([tag, s]) => ({ tag, ...s }));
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
  const num = (u, j) => (String(u.code || "").match(/(\d+)\s*$/) || [0, String(j + 1).padStart(2, "0")])[1];

  // ── 任务简报 ──
  function brief(o = {}) {
    return ready.then(() => new Promise((res) => {
      const u = o.unit && typeof o.unit === "object" ? o.unit : null, p = o.pilot && typeof o.pilot === "object" ? o.pilot : (u && u.pilot) || {}, pid = typeof o.pilot === "string" ? (CAST[o.pilot] ? o.pilot : BY_NAME[o.pilot]) : p.id;
      const pname = p.name || (CAST[pid] || {}).name || (typeof o.pilot === "string" ? o.pilot : ""), uname = u ? [u.code, u.name].filter(Boolean).join(" ") : o.unit || "";
      const thr = Math.max(0, Math.min(5, o.threat | 0)), ul = o.unlock;
      const node = el(`<div class="sw-scr sw-brief" style="--ac:${esc(o.accent || (u && u.accent) || "#f0700e")}">
        <div class="sw-top">${EMB}<b>任务简报</b><span class="sw-m">Mission Briefing</span><span class="sw-sp"></span><span class="sw-hint">${isTouch() ? "" : "Enter 出击　Esc 返回"}</span></div>
        <div class="bf-body"><div class="bf-l">${o.no ? `<div class="bf-no ${sf(o.no)}">${esc(o.no)}</div>` : ""}<div class="bf-ttl"><h1 class="${sf(o.title)}">${esc(o.title)}</h1>${o.en ? `<span class="sw-m">${esc(o.en)}</span>` : ""}</div>
            <div class="bf-meta">${o.place ? `<span>${ICO.pin}${esc(o.place)}</span>` : ""}${o.time ? `<span>${ICO.time}${esc(o.time)}</span>` : ""}</div><div class="bf-tx">${(o.text || []).map((t) => `<p>${esc(t)}</p>`).join("")}</div></div>
          <div class="bf-r">${(o.goals || []).length ? `<div><div class="sw-cap">作战目标<span class="sw-m">Objectives</span></div><ol class="bf-goals">${o.goals.map((g) => `<li>${esc(g)}</li>`).join("")}</ol></div>` : ""}
            <div class="bf-row"><div><div class="sw-cap">威胁等级<span class="sw-m">Threat</span></div><div class="bf-thr">${[1, 2, 3, 4, 5].map((k) => `<i${k <= thr ? ' class="f"' : ""}></i>`).join("")}<b>${thr}</b></div></div>
              <div><div class="sw-cap">最佳战绩<span class="sw-m">Best</span></div><div class="bf-best">${o.best ? `<b>${esc(o.best.rank || "—")}</b><span>${esc(o.best.score == null ? "" : o.best.score)}</span>` : "<span>尚无记录</span>"}</div></div></div>
            ${uname || pname ? `<div class="bf-sortie"><div class="sw-cap">出击<span class="sw-m">Sortie</span></div><div class="bf-unit"><div data-face></div><div><b>${esc(uname)}</b><span>${pname ? "驾驶员　" + esc(pname) : ""}</span></div></div></div>` : ""}
            ${ul ? `<div class="bf-ul"><span class="sw-m">Limiter Release</span><b>限制器解除 · ${esc(ul.name)}</b><p>${esc(ul.desc || "")}</p>${ul.how ? `<p>${esc(pick(ul.how))}</p>` : ""}</div>` : ""}</div></div>
        <div class="sw-bot"><button class="sw-btn" data-a="back">返回</button><span class="sw-m">Tide Organ · Sortie Order</span><button class="sw-btn sw-pri" data-a="go">出击</button></div></div>`);
      const f = node.querySelector("[data-face]"); if (f) { if (hasPortrait(pid)) f.replaceWith(face(pid)); else f.remove(); }
      const row = focusRow([...node.querySelectorAll(".sw-bot .sw-btn")], 1), sc = node.querySelector(".bf-l"), body = node.querySelector(".bf-body");
      const done = (v) => { if (ctl.dead) return; snd("ui"); pop(ctl).then(() => res(v)); };
      const ctl = { nav: (d) => { if (d === "left") row.move(-1); else if (d === "right") row.move(1); else if (d === "up" || d === "down") { const k = d === "up" ? -70 : 70; sc.scrollTop += k; body.scrollTop += k; } else if (d === "ok") row.click(); else done("back"); } };
      node.addEventListener("click", (e) => { const t = e.target.closest("button"); if (t) done(t.dataset.a); });
      push(node, ctl); snd("mission");
    }));
  }

  // ── 章节选择 ──
  function chapters({ list = [], current } = {}) {
    return ready.then(() => new Promise((res) => {
      let i = Math.max(0, list.findIndex((c) => c.id === current));
      const node = el(`<div class="sw-scr sw-chap"><div class="sw-top">${EMB}<b>章节</b><span class="sw-m">Chapters</span><span class="sw-sp"></span><span class="sw-hint">${isTouch() ? "" : "← → 选择　Enter 确认　Esc 返回"}</span></div>
        <div class="ch-list">${list.map((c, j) => `<button class="ch-it${c.locked ? " lk" : ""}" data-i="${j}" style="--i:${j}${c.accent ? ";--ac:" + esc(c.accent) : ""}"><span class="ch-no ${sf(c.no)}">${esc(c.no || "")}</span><span class="ch-t ${sf(c.title)}">${esc(c.locked && c.hide ? "？？" : c.title)}</span><span class="ch-en sw-m">${esc(c.en || "")}</span><span class="ch-pl">${esc(c.locked ? "" : c.place || "")}</span><span class="ch-st">${c.locked ? ICO.lock : c.done ? `<b>${esc(c.rank || "✓")}</b>` : "<u>未完成</u>"}</span></button>`).join("")}</div>
        <div class="sw-bot"><button class="sw-btn" data-a="back">返回</button><span class="sw-m">Tide Organ · Operation Log</span><button class="sw-btn sw-pri" data-a="go">进入</button></div></div>`);
      const box = node.querySelector(".ch-list"), its = [...node.querySelectorAll(".ch-it")], go = node.querySelector('[data-a="go"]');
      const set = (j, quiet) => { i = Math.max(0, Math.min(list.length - 1, j)); its.forEach((b, k) => b.classList.toggle("sw-fc", k === i)); go.classList.toggle("sw-off", !list[i] || !!list[i].locked); const b = its[i]; if (b) { box.scrollLeft = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2; if (b.offsetTop < box.scrollTop) box.scrollTop = b.offsetTop - 8; else if (b.offsetTop + b.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = b.offsetTop + b.offsetHeight - box.clientHeight + 8; } if (!quiet) snd("ui"); };
      const done = (v) => { if (ctl.dead) return; snd("ui"); pop(ctl).then(() => res(v)); };
      const pickIt = () => { const c = list[i]; if (!c) return; if (c.locked) { const b = its[i]; b.classList.remove("sw-shake"); void b.offsetWidth; b.classList.add("sw-shake"); return; } done(c.id); };
      const ctl = { nav: (d) => { if (d === "left" || d === "up") set(i - 1); else if (d === "right" || d === "down") set(i + 1); else if (d === "ok") pickIt(); else done(null); } };
      node.addEventListener("click", (e) => { const t = e.target.closest("button"); if (!t) return; if (t.dataset.i) { const j = +t.dataset.i; if (j === i || isTouch()) { set(j, true); pickIt(); } else set(j); } else if (t.dataset.a === "go") pickIt(); else done(null); });
      push(node, ctl); requestAnimationFrame(() => set(i, true));
    }));
  }

  // ── 无线电：同一个节点反复用；打字效果是每个字一个 span + 动画延时，战斗中不触发重排 ──
  const tkWrap = el('<div class="sw-talk" aria-live="polite"><div class="tk"><div class="tk-pt sw-face"></div><div class="tk-bd"><div class="tk-nm"><b></b><span class="sw-m"></span></div><p class="tk-tx"></p></div></div></div>');
  root.append(tkWrap);
  const tk = tkWrap.firstElementChild, tkPt = tk.querySelector(".tk-pt"), tkNm = tk.querySelector(".tk-nm b"), tkRole = tk.querySelector(".tk-nm span"), tkTx = tk.querySelector(".tk-tx"), tkFaces = {};
  let tq = [], tOn = false, tT = 0, tS = 0, tY = 0, tFace = null;
  const tStop = () => { clearTimeout(tT); clearTimeout(tS); clearInterval(tY); if (tFace) tFace.classList.remove("pt-speak"); };
  function tNext() {
    tStop(); const l = tq.shift(); if (!l) { tOn = false; tk.classList.remove("on"); return; } tOn = true;
    l.text = tr(l.text || ""); if (!l.mood) l.mood = SMILE.test(l.text) ? "smile" : /！|ッ/.test(l.text) ? "shout" : undefined; const id = CAST[l.who] ? l.who : BY_NAME[l.who], c = CAST[id], chars = [...String(l.text || "")], step = RM() ? 0 : 26, typing = chars.length * step;
    tk.style.setProperty("--ac", c ? c.ac : "#e8eef0"); tk.classList.toggle("np", !c); tkNm.textContent = c ? c.name : String(l.who || ""); tkRole.textContent = c ? c.role : "";
    if (c) { tFace = tkFaces[id] = tkFaces[id] || makePortrait(id, { size: "100%", crop: "face" }); tFace.setMood(l.mood === "talk" ? "calm" : l.mood); if (tkPt.firstChild !== tFace) tkPt.replaceChildren(tFace); if (typing && l.mood !== "hurt") { tFace.classList.add("pt-speak"); tS = setTimeout(() => tFace.classList.remove("pt-speak"), typing); } } else tFace = null;
    tkTx.innerHTML = chars.map((ch, i) => `<span style="animation-delay:${i * step}ms">${esc(ch)}</span>`).join(""); tk.classList.add("on");
    if (typing) { let n = 0; const max = Math.ceil(typing / 80); snd("type"); tY = setInterval(() => { if (++n >= max) clearInterval(tY); else snd("type"); }, 80); }
    tT = setTimeout(tNext, Math.max(typing + 1100, (l.dur || 2.2 + chars.length * 0.11) * 1000));
  }
  function talk(who, text, { dur, mood } = {}) { tq.push({ who, text, dur, mood }); if (tq.length > 4) tq.shift(); if (!tOn) { tOn = true; ready.then(tNext); } }
  function clearTalk() { tq = []; tStop(); tOn = false; tk.classList.remove("on"); }

  // ── 限制器解除 ──
  function unlock(o = {}) {
    return ready.then(() => new Promise((res) => {
      const node = el(`<div class="sw-unlock" style="--ac:${esc(o.accent || "#f0700e")}"><div class="ul-hz"></div><div class="ul-in"><div class="ul-a"><span class="sw-m">Limiter Release</span><b class="sw-s">限制器解除</b></div>
        <div class="ul-b"><em>${esc(o.tag || "新技能")}</em><b>${esc(o.name || "")}</b><p>${esc(o.desc || "")}</p>${o.how ? `<p>${esc(pick(o.how))}</p>` : ""}</div></div><div class="ul-hz"></div></div>`);
      root.append(node); snd("unlock"); setTimeout(() => { node.remove(); res(); }, (o.dur || 2.6) * 1000);
    }));
  }

  // ── 结算 ──
  function result(o = {}) {
    return ready.then(() => new Promise((res) => {
      const win = !!o.win, bt = win ? (o.next ? [["next", "下一章", 1], ["retry", "再来一次"], ["hangar", "返回机库"]] : [["hangar", "返回机库", 1], ["retry", "再来一次"]]) : [["retry", "再次出击", 1], ["hangar", "返回机库"]];
      const ttl = tr(o.heading || (win ? "任务完成" : "任务失败"));
      const node = el(`<div class="sw-scr sw-res${win ? "" : " fail"}" style="--ac:${esc(win ? o.accent || "#f0700e" : "#ff4a1c")}"><div class="rs-in">
        <div class="rs-hd"><span class="sw-m">${win ? "Mission Complete" : "Mission Failed"}</span><div class="rs-ttl"><h1 class="${sf(ttl)}">${esc(ttl)}</h1></div><div class="rs-line"></div></div>
        <div class="rs-sub">${o.no ? `<b class="${sf(o.no)}">${esc(o.no)}</b>` : ""}${esc(o.title || "")}</div>
        ${o.rank ? `<div class="rs-rk"><b>${esc(o.rank)}</b><span class="sw-m">Rank</span></div>` : ""}
        <div class="rs-rows">${(o.rows || []).map(([a, b], j) => `<div style="--i:${j}"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join("")}</div>
        ${o.score != null ? `<div class="rs-sc"><span>得分</span><b>${o.best ? "<em>新纪录</em>" : ""}${esc(o.score)}</b></div>` : ""}${o.reward ? `<div class="rs-rw"><em>获得</em>${esc(o.reward)}</div>` : ""}
        ${o.loot && o.loot.length ? `<div class="rs-lt">${o.loot.map((it, j) => `<i class="r${it.r}" style="--i:${j}" title="${esc(it.name)}"><img src="${it.img}" alt="${esc(it.name)}"></i>`).join("")}${o.more ? `<span>+${o.more}</span>` : ""}</div>` : ""}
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
      const node = el(`<div class="sw-scr sw-end" style="--ac:${esc(accent || "#f0700e")}${final ? ";--n:" + len(final.title) : ""}"><div class="en-sh"></div><div class="en-ln"><b></b><p></p></div>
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
        for (const l of lines) { if (ctl.dead) return; const c = CAST[l.who] || CAST[BY_NAME[l.who]]; ln.firstElementChild.textContent = c ? c.name : l.who || ""; ln.lastElementChild.textContent = tr(l.text || ""); ln.classList.add("on"); await T((l.dur || 2.6 + len(l.text) * 0.13) * 1000); ln.classList.remove("on"); await T(1100); }
        if (ctl.dead) return;
        if (credits.length) { const rd = 9 + credits.length * 1.9; node.style.setProperty("--rd", rd + "s"); node.classList.add("roll"); await T(rd * 1000 - 600); }
        if (ctl.dead) return; if (!final) return done();
        node.classList.remove("roll"); node.classList.add("fin"); snd("card"); await T(2400); canExit = true; const s = node.querySelector(".en-fin small"); if (s) s.classList.add("on");
      })();
    }));
  }

  return {
    el: root, ready, portrait: (id, o) => makePortrait(id, o), card, logo, select, brief, chapters, talk, clearTalk, unlock, result, ending, nav,
    get busy() { return stack.length > 0; },
  };
}
