(() => {
  "use strict";
  const A = window.WXArcade;
  const $ = (s) => document.querySelector(s);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isReady = (g) => (window.WX_READY || {})[g.id] !== false;

  const GAMES = [
    { id: "quest", glyph: "征", name: "远征", en: "Starfall Expedition", genre: "奇幻 · 动作 RPG", color: "#ff6b4a",
      desc: "选一位英雄，在星陨之地的怪潮里升级、挑技能、打首领。", href: "quest/", best: (v) => `最佳 ${fmtTime(v)}` },
    { id: "racing", glyph: "速", name: "星际竞速", en: "Star Racer", genre: "飞船 · 竞速", color: "#4de8ff",
      desc: "悬浮飞船在霓虹赛道上漂移、蓄力加速，和五名对手抢第一。", href: "racing/",
      rec: () => pickRecord([["abyss", "幽冥视界"], ["ember", "赤炎环带"], ["harbor", "霓虹星港"]], "racing", (v, n) => `最快 ${n} ${fmtMs(v)}`) },
    { id: "orbit", glyph: "轨", name: "星轨", en: "Orbit Sling", genre: "引力 · 解谜", color: "#ff7ad9",
      desc: "拉开、松手，借行星引力绕出完美弧线，收集星尘、穿过虫洞。", href: "../game/", best: (v) => `已得 ${v} 星` },
    { id: "shadow", glyph: "影", name: "暗域", en: "Umbra Station", genre: "潜行 · 追逐", color: "#b48cff",
      desc: "漂流的废弃空间站里，打着手电修复信标——有什么东西在跟着你。", href: "shadow/",
      rec: () => pickRecord([["nightmare", "噩梦"], ["normal", "标准"], ["easy", "轻松"]], "shadow", (v, n) => `${n}逃脱 ${fmtTime(v / 1000)}`) },
    { id: "metro", glyph: "驰", name: "星环列车", en: "Ring Rail", genre: "跑酷 · 列车", color: "#ffb547",
      desc: "小机器人「小轨」在环绕星球的货运轨道上狂奔、换轨、飞跃。", href: "metro/", best: (v) => `最高 ${Number(v).toLocaleString()} 分` },
  ];
  const fmtTime = (s) => { s = Math.round(+s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const fmtMs = (ms) => { const s = (+ms || 0) / 1000; return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`; };
  // 依次查找各赛道 / 难度的纪录，显示最难的那一项
  const pickRecord = (list, prefix, fmt) => {
    for (const [id, name] of list) { const v = A.getBest(`${prefix}:${id}`); if (v != null) return fmt(v, name); }
    return null;
  };

  /* ---------- 机台 ---------- */
  const hall = $("#hall");
  hall.innerHTML = GAMES.map((g, i) => `
    <article class="cab ${isReady(g) ? "" : "soon"}" style="--c:${g.color};animation-delay:${0.08 * i}s" data-i="${i}" tabindex="0" aria-label="${g.name}">
      <div class="marquee"><b>${g.glyph}</b><span>${g.en}</span></div>
      <div class="bezel">
        <div class="screen"><img class="shot" src="shots/${g.id}.webp" width="640" height="780" alt="" decoding="async"><img class="shot s2" data-src="shots/${g.id}-2.webp" width="640" height="780" alt="" decoding="async"></div>
        <div class="scan"></div>
        <div class="screen-ui">
          <div class="genre">${g.genre}</div>
          <h2>${g.name}</h2>
          <p>${g.desc}</p>
          <div class="rec" data-rec="${g.id}"></div>
          ${isReady(g) ? `<a class="play" href="${g.href}" data-play="${i}">开始游戏 <span>▶</span></a>` : `<div class="play off">即将开放</div>`}
        </div>
      </div>
      <div class="panel"><i class="stick"></i><i class="btn b1"></i><i class="btn b2"></i><i class="btn b3"></i></div>
      <div class="base"><span>${String(i + 1).padStart(2, "0")}</span></div>
      <div class="glow"></div>
    </article>`).join("");
  const cabs = [...hall.children];
  $("#dots").innerHTML = GAMES.map((g, i) => `<i style="--c:${g.color}" data-i="${i}"></i>`).join("");
  const dots = [...$("#dots").children];

  let sel = 0, loaded = document.readyState === "complete";
  try { sel = Math.min(GAMES.length - 1, +localStorage.getItem("wx.arcade.sel") || 0); } catch {}
  function select(i, scroll) {
    sel = (i + GAMES.length) % GAMES.length;
    cabs.forEach((c, k) => c.classList.toggle("on", k === sel));
    dots.forEach((d, k) => d.classList.toggle("on", k === sel));
    document.documentElement.style.setProperty("--accent", GAMES[sel].color);
    try { localStorage.setItem("wx.arcade.sel", sel); } catch {}
    if (loaded) attract(sel);
    if (scroll) cabs[sel].scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  function start(i) {
    const g = GAMES[i];
    if (!isReady(g)) { const c = cabs[i]; c.classList.remove("nudge"); void c.offsetWidth; c.classList.add("nudge"); return; }
    const scr = cabs[i].querySelector(".bezel").getBoundingClientRect();
    const z = $("#zoom");
    z.style.cssText = `--c:${g.color};left:${scr.left}px;top:${scr.top}px;width:${scr.width}px;height:${scr.height}px`;
    z.innerHTML = `<b>${g.glyph}</b>`;
    z.classList.remove("go");
    void z.offsetWidth;
    z.classList.add("go");
    setTimeout(() => (location.href = g.href), 700);
  }
  addEventListener("pageshow", () => $("#zoom").classList.remove("go"));

  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  hall.addEventListener("mouseover", (e) => { const c = e.target.closest(".cab"); if (fine && c && +c.dataset.i !== sel) select(+c.dataset.i); });
  hall.addEventListener("click", (e) => {
    const c = e.target.closest(".cab");
    if (!c) return;
    const i = +c.dataset.i;
    if (e.target.closest("[data-play]") || (i === sel && fine)) { e.preventDefault(); start(i); }
    else { e.preventDefault(); select(i, true); }
  });
  $("#dots").addEventListener("click", (e) => { const d = e.target.closest("i"); if (d) select(+d.dataset.i, true); });
  document.addEventListener("keydown", (e) => {
    if (!$("#drawer").hidden) { if (e.key === "Escape") closeDrawer(); return; }
    if (e.key === "ArrowRight") select(sel + 1, true);
    if (e.key === "ArrowLeft") select(sel - 1, true);
    if (e.key === "Enter") start(sel);
  });
  // 手机上横向滑动时，自动选中居中的机台
  let st;
  hall.addEventListener("scroll", () => {
    clearTimeout(st);
    st = setTimeout(() => {
      const mid = innerWidth / 2;
      let best = 0, bd = 1e9;
      cabs.forEach((c, k) => { const r = c.getBoundingClientRect(); const d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = k; } });
      if (best !== sel) select(best);
    }, 90);
  }, { passive: true });

  /* ---------- 星尘与档案 ---------- */
  function refresh() {
    $("#dust").textContent = A.getStardust().toLocaleString();
    $("#dust2").textContent = A.getStardust().toLocaleString();
    GAMES.forEach((g) => {
      const el = hall.querySelector(`[data-rec="${g.id}"]`);
      const best = A.getBest(g.id), earned = A.earnedBy(g.id);
      const parts = [];
      if (g.rec) { const r = g.rec(); if (r) parts.push(r); }
      else if (best != null && g.best) parts.push(g.best(best));
      if (earned) parts.push(`累计星尘 ${earned.toLocaleString()}`);
      el.textContent = parts.join(" · ") || "尚未开局";
    });
  }
  A.on("change", refresh);
  refresh();

  function openDrawer() {
    $("#per").innerHTML = GAMES.map((g) => `<div style="--c:${g.color}"><b>${g.glyph}</b><span>${g.name}</span><em>${A.earnedBy(g.id).toLocaleString()}</em></div>`).join("");
    const ach = A.achievements().sort((a, b) => b.t - a.t);
    $("#achCount").textContent = `· ${ach.length}`;
    $("#ach").innerHTML = ach.length
      ? ach.map((a) => { const g = GAMES.find((x) => a.id.startsWith(x.id + ":")); return `<li style="--c:${g ? g.color : "#fff"}"><b>${g ? g.glyph : "★"}</b>${a.name}<time>${new Date(a.t).toLocaleDateString("zh-CN")}</time></li>`; }).join("")
      : `<li class="none">还没有成就——随便挑一台机器开一局吧</li>`;
    $("#drawer").hidden = false;
  }
  const closeDrawer = () => ($("#drawer").hidden = true);
  $("#wallet").addEventListener("click", openDrawer);
  $("#drawer").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeDrawer(); });

  /* ---------- 屏幕画面：都是游戏里截下来的实景 ---------- */
  // 第一张随页面加载；第二张等机台被选中才取，取到后两张慢慢交替（见 arcade.css 的 .duo）
  function attract(i) {
    const im = cabs[i].querySelector(".s2");
    if (still || !im || im.src) return;
    im.onload = () => cabs[i].classList.add("duo");
    im.src = im.dataset.src;
  }
  hall.querySelectorAll(".shot").forEach((im) => im.addEventListener("error", () => im.remove()));
  addEventListener("load", () => { loaded = true; setTimeout(() => attract(sel), 600); });

  select(sel);
  if (!fine) setTimeout(() => cabs[sel].scrollIntoView({ inline: "center", block: "nearest" }), 50);
})();
