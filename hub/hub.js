(() => {
  "use strict";

  const WORLDS = [
    { id: "tide", glyph: "潮", name: "沉没之后", en: "After the Tide · 序章", tag: "互动电影 · 序章 · 约 5 分钟", color: "#f2b86b", deep: "#0a1622",
      desc: "一次普通的远行，一场突如其来的风暴。你从海上醒来，抱着一只写着陌生名字的旧箱子，游向远处的岛——却发现，那并不是一座岛。",
      stats: [["剧情", 99], ["沉浸", 97], ["情感", 95]], href: "../worlds/tide/" },
    { id: "gallery", glyph: "画", name: "画廊", en: "The Open Gallery", tag: "艺术 · 世界名画", color: "#e3b866", deep: "#2a1d0c",
      desc: "闭馆之后，整座美术馆只为你亮着灯。走进七个展厅，凑近看一百多幅大都会博物馆开放授权的名画，再布置一间自己的展厅。",
      stats: [["艺术", 98], ["宁静", 82], ["探索", 74]], href: "../worlds/gallery/" },
    { id: "cosmos", glyph: "星", name: "星海", en: "The Star Sea", tag: "深空 · 太阳系 · 星系", color: "#86a8ff", deep: "#070b1f",
      desc: "驾着探测船“流萤”从地球出发，飞过行星、恒星、星云和黑洞，一直走到宇宙最初的光。一百多条图鉴，还有今晚的真实星空。",
      stats: [["深邃", 99], ["探索", 95], ["震撼", 92]], href: "../worlds/cosmos/" },
    { id: "flora", glyph: "植", name: "植物", en: "Flora", tag: "世界之树 · 四季", color: "#86e3a9", deep: "#06180f",
      desc: "一棵随春夏秋冬变换的世界之树，周围漂浮着十二种植物。每一株都像游戏角色，可以转动、查看属性与故事。",
      stats: [["生机", 98], ["治愈", 94], ["奇幻", 86]], href: "../worlds/flora/" },
    { id: "colors", glyph: "唇", name: "绛唇", en: "Lipstick Atelier", tag: "口红工坊 · 传统色", color: "#e0685a", deep: "#1f0b0a",
      desc: "亲手做一支只属于你的口红：挑一种传统色，称色粉、化蜡、浇模、过火、装管、刻字，再听它旋出时那一声轻响。",
      stats: [["精致", 99], ["解压", 97], ["文化", 92]], href: "../worlds/colors/" },
    { id: "game", glyph: "游", name: "游戏厅", en: "Wanxiang Arcade", tag: "五款原创游戏 · 共享星尘", color: "#ff7ad9", deep: "#1a0718",
      desc: "一座霓虹游戏厅，五台原创游戏机：奇幻远征、飞船竞速、引力解谜、空间站潜行、星环列车跑酷。所有游戏共用一个星尘账户。",
      stats: [["趣味", 99], ["刺激", 95], ["上瘾", 97]], href: "../worlds/arcade/" },
    { id: "aquarium", glyph: "鱼", name: "海角水族馆", en: "Cape Aquarium", tag: "照看动物 · 极地厅", color: "#5fd6c4", deep: "#06201f",
      desc: "海边的小水族馆，它们都记得你。照看水母、珊瑚和海龟，把冻鱼藏给北极熊，陪白鲸碰球，喂排好队的企鹅。",
      stats: [["治愈", 99], ["陪伴", 96], ["创造", 90]], href: "../worlds/aquarium/" },
    { id: "bloom", glyph: "花", name: "镜花坊", en: "Beauty & Tarot", tag: "美甲 · 占卜 · 高定", color: "#f29ab2", deep: "#2b0f20",
      desc: "三间小店，三款原创游戏：《指尖》做穿戴甲，《月下占》抽塔罗看星盘，《云裳》缝高定礼服。",
      stats: [["漂亮", 99], ["好玩", 95], ["解压", 97]], href: "../worlds/bloom/" },
    { id: "drive", glyph: "驾", name: "确认よし", en: "Driving Practice", tag: "日本驾照 · 普通车 AT", color: "#5aa2f2", deep: "#0a1830",
      desc: "为考日本驾照准备的驾驶练习。坐进右舵车，先看镜子和死角，确认完了方向盘才转得动。五点确认、三点倒车、铁道口、S 弯，还有按警察厅标准扣分的模拟路考。",
      stats: [["认真", 99], ["实用", 97], ["安心", 95]], href: "../worlds/drive/" },
    { id: "mech", glyph: "机", name: "机甲机库", en: "Mech Hangar", tag: "潮心防线 · 七颗星球", color: "#ff9a4a", deep: "#0d141c",
      desc: "机甲战役《潮心防线》：你以为自己在消灭怪物，其实打的是前四十一次失败的自己。三台原创机甲，七道星门，五十四关，从地面一直打到太空；三次选择，三个结局。中文 / 日本語。",
      stats: [["热血", 99], ["爽快", 97], ["帅气", 98]], href: "../worlds/mech/" },
  ];

  const $ = (s) => document.querySelector(s);
  const isReady = (w) => (window.WX_READY || {})[w.id] !== false;
  const roster = $("#roster");
  const store = { get() { try { return +localStorage.getItem("wx.sel") || 0; } catch { return 0; } }, set(v) { try { localStorage.setItem("wx.sel", v); } catch {} } };
  let sel = Math.min(store.get(), WORLDS.length - 1);
  try { if (!localStorage.getItem("wx.tide.seen")) { sel = 0; localStorage.setItem("wx.tide.seen", "1"); } } catch {}

  /* ---------- 卡面：各世界的实机画面（构图重心不同，单独给纵向位置） ---------- */
  const COVER = { tide: ["img/tide.webp", 0], gallery: ["img/gallery.webp", 40], cosmos: ["img/cosmos.webp", 92], flora: ["img/flora.webp", 40], colors: ["img/colors.webp", 60], game: ["../worlds/arcade/shots/racing.webp", 60], aquarium: ["img/aquarium-2.webp", 45], bloom: ["../worlds/bloom/img/gown.webp", 20], drive: ["img/drive.webp", 45], mech: ["../worlds/mech/assets/door2.webp", 30] };
  const scene = (w) => `<div class="sc"><i style="--img:url(${COVER[w.id][0]});--py:${COVER[w.id][1]}%"></i></div>`;

  roster.innerHTML = WORLDS.map((w, i) => `
    <article class="card ${isReady(w) ? "" : "soon"}" role="option" tabindex="0" data-i="${i}" style="--c:${w.color};--deep:${w.deep};animation-delay:${0.12 + i * 0.07}s">
      ${scene(w)}
      <div class="shade"></div>
      <div class="glyph-big">${w.glyph}</div>
      <div class="collapsed"><b>${w.glyph}</b><span aria-label="${w.name}">${[...w.name].map((c) => `<i>${c}</i>`).join("")}</span>${isReady(w) ? "" : '<em class="soon-tag">建设中</em>'}</div>
      <div class="detail">
        <div class="tag">${String(i + 1).padStart(2, "0")} · ${w.tag}${isReady(w) ? "" : ' <em class="soon-tag">建设中</em>'}</div>
        <h2>${w.name}<em>${w.en}</em></h2>
        <p>${w.desc}</p>
        <ul class="stats">${w.stats.map(([k, v]) => `<li><span>${k}</span><i><b style="--v:${v}%"></b></i><em>${v}</em></li>`).join("")}</ul>
        ${isReady(w) ? `<a class="enter" href="${w.href}" data-enter="${i}">进入世界<span>→</span></a>` : `<span class="enter disabled" aria-disabled="true">正在建造 · 敬请期待</span>`}
      </div>
    </article>`).join("");
  $("#total").textContent = String(WORLDS.length).padStart(2, "0");

  const cards = [...roster.children];
  function select(i, fromUser) {
    sel = (i + WORLDS.length) % WORLDS.length;
    cards.forEach((c, k) => { c.classList.toggle("active", k === sel); c.setAttribute("aria-selected", k === sel); });
    const w = WORLDS[sel];
    document.documentElement.style.setProperty("--accent", w.color);
    document.documentElement.style.setProperty("--deep", w.deep);
    $("#ghost").textContent = w.glyph;
    $("#idx").textContent = String(sel + 1).padStart(2, "0");
    fx.setColor(w.color);
    store.set(sel);
    if (fromUser && matchMedia("(max-width: 760px)").matches) {
      setTimeout(() => cards[sel].scrollIntoView({ behavior: "smooth", block: "nearest" }), 380);
    }
  }

  function enter(i) {
    const w = WORLDS[i];
    if (!isReady(w)) { const c = cards[i]; c.classList.remove("nudge"); void c.offsetWidth; c.classList.add("nudge"); return; }
    const card = cards[i].getBoundingClientRect();
    const warp = $("#warp");
    warp.style.setProperty("--x", card.left + card.width / 2 + "px");
    warp.style.setProperty("--y", card.top + card.height / 2 + "px");
    warp.style.setProperty("--c", w.color);
    warp.style.setProperty("--deep", w.deep);
    $("#warpGlyph").textContent = w.glyph;
    warp.classList.add("go");
    setTimeout(() => (location.href = w.href), 820);
  }
  // 从子世界返回时（bfcache）撤掉转场
  addEventListener("pageshow", () => $("#warp").classList.remove("go"));

  const canHover = matchMedia("(hover: hover) and (pointer: fine)").matches;
  roster.addEventListener("mouseover", (e) => {
    if (!canHover) return;
    const c = e.target.closest(".card");
    if (c && +c.dataset.i !== sel) select(+c.dataset.i);
  });
  roster.addEventListener("click", (e) => {
    const c = e.target.closest(".card");
    if (!c) return;
    const i = +c.dataset.i;
    e.preventDefault();
    if (i === sel && (canHover || e.target.closest(".enter") || c.classList.contains("active"))) enter(i);
    else select(i, true);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { select(sel + 1, true); e.preventDefault(); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { select(sel - 1, true); e.preventDefault(); }
    if (e.key === "Enter" || e.key === " ") { enter(sel); e.preventDefault(); }
  });

  /* ---------- 背景粒子：颜色随选中的世界变化 ---------- */
  const fx = (() => {
    const cv = $("#fx"), ctx = cv.getContext("2d");
    let W, H, dpr, parts = [], target = [255, 255, 255], cur = [255, 255, 255], mx = 0, my = 0, running = true;
    const toRgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
    function resize() {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr;
      cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px";
      const n = Math.round(Math.min(140, (innerWidth * innerHeight) / 9000));
      parts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random(), vx: (Math.random() - 0.5) * 0.15, vy: -0.1 - Math.random() * 0.35, tw: Math.random() * 6.28 }));
    }
    addEventListener("resize", resize);
    addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
    document.addEventListener("visibilitychange", () => { running = !document.hidden; if (running) requestAnimationFrame(loop); });
    resize();
    let t = 0;
    // 预先画好一张光点贴图，颜色变化时才重画（避免每帧为每个粒子新建渐变）
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const sctx = sprite.getContext("2d");
    let spriteKey = "";
    function paintSprite() {
      const key = cur.map((v) => v | 0).join(",");
      if (key === spriteKey) return;
      spriteKey = key;
      sctx.clearRect(0, 0, 64, 64);
      const g = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, `rgba(${key},1)`);
      g.addColorStop(1, `rgba(${key},0)`);
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 64, 64);
    }
    function loop() {
      if (!running) return;
      t += 0.016;
      for (let k = 0; k < 3; k++) cur[k] += (target[k] - cur[k]) * 0.05;
      paintSprite();
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      for (const p of parts) {
        p.x += p.vx * dpr * (0.4 + p.z); p.y += p.vy * dpr * (0.4 + p.z);
        if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
        if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10;
        const px = p.x + mx * 30 * p.z * dpr, py = p.y + my * 30 * p.z * dpr;
        const r = (0.6 + p.z * 1.8) * dpr * 5;
        ctx.globalAlpha = (0.25 + 0.55 * p.z) * (0.6 + 0.4 * Math.sin(t * 2 + p.tw));
        ctx.drawImage(sprite, px - r, py - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      requestAnimationFrame(loop);
    }
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) requestAnimationFrame(loop);
    return { setColor(h) { target = toRgb(h); } };
  })();

  select(sel);
})();
