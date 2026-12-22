/*
 * 万象乐园 · 界面
 * 顶栏（星尘 / 护照 / 地图 / 声音 / 列表模式）、靠近景点时的卡片、小地图与导览图（点击传送）、
 * 园区护照（第一次进入盖章，集齐奖励星尘）、提示与吐司。
 */
import { ATTRACTIONS, GAMES, LAGOON_R, RAIL_R, FRONT_R, PARK_R, MONO_R, PLAZA, GATE_Z, isReady } from "./data.js";
import { polar, DEG, TAU } from "./util.js";

const $ = (s) => document.querySelector(s);
const PASS_KEY = "wx.park.passport";
const PASS_IDS = ATTRACTIONS.filter((a) => !a.soon).map((a) => a.id);
const REWARD = 200;

export function loadPassport() {
  try { const v = JSON.parse(localStorage.getItem(PASS_KEY) || "null"); if (v && typeof v === "object") return { stamps: v.stamps || {}, rewarded: !!v.rewarded }; } catch {}
  return { stamps: {}, rewarded: false };
}
function savePassport(p) { try { localStorage.setItem(PASS_KEY, JSON.stringify(p)); } catch {} }

/* ---------- 地图底图（只画一次） ---------- */
const MAP = { x0: -104, x1: 104, z0: -104, z1: 168, ppm: 4 };
function mapImage(spots) {
  const W = (MAP.x1 - MAP.x0) * MAP.ppm, H = (MAP.z1 - MAP.z0) * MAP.ppm;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  const X = (x) => (x - MAP.x0) * MAP.ppm, Z = (z) => (z - MAP.z0) * MAP.ppm, S = (m) => m * MAP.ppm;
  c.fillStyle = "#5f8f5a"; c.fillRect(0, 0, W, H);
  c.fillStyle = "#8fc27c"; c.beginPath(); c.arc(X(0), Z(0), S(PARK_R + 1), 0, TAU); c.fill();
  // 主街 / 广场 / 门外
  c.fillStyle = "#ead9bd";
  c.fillRect(X(-15), Z(55), S(30), S(46));
  c.beginPath(); c.arc(X(PLAZA.x), Z(PLAZA.z), S(PLAZA.r + 1), 0, TAU); c.fill();
  c.fillRect(X(-28), Z(GATE_Z - 2), S(56), S(32));
  // 环湖步道
  c.beginPath(); c.arc(X(0), Z(0), S(FRONT_R + 2), 0, TAU); c.fill();
  // 湖
  const lg = c.createRadialGradient(X(0), Z(0), S(8), X(0), Z(0), S(LAGOON_R));
  lg.addColorStop(0, "#2f8fb0"); lg.addColorStop(1, "#4fc0d0");
  c.fillStyle = lg; c.beginPath(); c.arc(X(0), Z(0), S(LAGOON_R), 0, TAU); c.fill();
  c.fillStyle = "#79b36a"; c.beginPath(); c.arc(X(0), Z(0), S(8.4), 0, TAU); c.fill();
  c.fillStyle = "#b8362c"; c.fillRect(X(-3), Z(-3), S(6), S(6));
  // 栈桥
  const [px, pz] = polar(172, 31);
  c.save(); c.translate(X(px), Z(pz)); c.rotate(-172 * DEG); c.fillStyle = "#9a6e45"; c.fillRect(-S(1.6), -S(6.5), S(3.2), S(13)); c.restore();
  // 单轨
  c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = S(0.9); c.setLineDash([S(3), S(2)]);
  c.beginPath(); c.arc(X(0), Z(0), S(MONO_R), 0, TAU); c.stroke(); c.setLineDash([]);
  // 喷泉
  c.fillStyle = "#4fc0d0"; c.beginPath(); c.arc(X(PLAZA.x), Z(PLAZA.z), S(7.5), 0, TAU); c.fill();
  c.fillStyle = "#b07a3a"; c.beginPath(); c.arc(X(PLAZA.x), Z(PLAZA.z), S(2.6), 0, TAU); c.fill();
  // 大门
  c.fillStyle = "#c8423a"; c.fillRect(X(-26), Z(GATE_Z - 0.5), S(52), S(1.6));
  c.fillStyle = "#ead9bd"; c.fillRect(X(-7), Z(GATE_Z - 0.6), S(14), S(1.8));
  // 景点
  for (const a of ATTRACTIONS) {
    const [x, z] = polar(a.a, FRONT_R + a.foot[1] / 2);
    c.save(); c.translate(X(x), Z(z)); c.rotate(-a.a * DEG);
    c.fillStyle = a.soon ? "#8a8f96" : a.color; c.globalAlpha = 0.92;
    roundRect(c, -S(a.foot[0] / 2), -S(a.foot[1] / 2), S(a.foot[0]), S(a.foot[1]), S(2)); c.fill();
    c.globalAlpha = 1; c.lineWidth = S(0.5); c.strokeStyle = "rgba(0,0,0,.35)"; c.stroke();
    c.restore();
  }
  for (const s of spots.filter((s) => s.small)) {
    c.fillStyle = s.att.color; c.beginPath(); c.arc(X(s.door.x), Z(s.door.z), S(1.4), 0, TAU); c.fill();
  }
  return { cv, X, Z, S };
}
function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

export function createUI({ spots, player, onEnter, onTravel, onSound, mobile }) {
  const hud = $("#hud");
  const card = $("#card"), cardGlyph = $("#cardGlyph"), cardName = $("#cardName"), cardSub = $("#cardSub"), cardDesc = $("#cardDesc"), enterBtn = $("#enterBtn"), cardBadge = $("#cardBadge");
  const toastEl = $("#toast");
  let passport = loadPassport();
  let cur = null;
  let blocking = false;

  /* ---------- 星尘 ---------- */
  const A = window.WXArcade;
  const dustN = $("#dustN");
  const refreshDust = () => { if (A) dustN.textContent = A.getStardust().toLocaleString(); };
  refreshDust();
  if (A) A.on("change", refreshDust);
  $("#dust").addEventListener("click", () => toast(A ? `星尘 ✦ ${A.getStardust().toLocaleString()}：在游戏厅里赚，在水族馆的鱼店里花` : "星尘账户暂不可用"));

  /* ---------- 护照 ---------- */
  const passN = $("#passN");
  const passCount = () => PASS_IDS.filter((id) => passport.stamps[id]).length;
  const refreshPass = () => { passN.textContent = `${passCount()}/${PASS_IDS.length}`; };
  refreshPass();
  const passOv = $("#passOv");
  function renderPassport() {
    const grid = $("#passGrid");
    grid.innerHTML = ATTRACTIONS.filter((a) => !a.soon).map((a) => {
      const t = passport.stamps[a.id];
      return `<div class="stampcell ${t ? "got" : ""}" style="--c:${a.color}"><i>${a.glyph}</i><b>${a.name.split(" · ")[0]}</b><em>${t ? new Date(t).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" }) + " 盖章" : "未到访"}</em></div>`;
    }).join("");
    $("#passFoot").textContent = passport.rewarded ? `已集齐全部印章，奖励的 ${REWARD} 星尘已发放 ✦` : `集齐 ${PASS_IDS.length} 枚印章，奖励 ${REWARD} 星尘（已集 ${passCount()} 枚）`;
  }
  $("#passBtn").addEventListener("click", () => { renderPassport(); openOv(passOv); });
  $("#passClose").addEventListener("click", () => closeOv(passOv));
  passOv.addEventListener("click", (e) => { if (e.target === passOv) closeOv(passOv); });

  /** 盖章（进入景点时调用），返回 true 表示这是第一次 */
  function stamp(id) {
    if (!PASS_IDS.includes(id) || passport.stamps[id]) return false;
    passport.stamps[id] = Date.now();
    savePassport(passport);
    refreshPass();
    return true;
  }
  /** 回到乐园后播放盖章动画 */
  function playStamp(id) {
    const a = ATTRACTIONS.find((x) => x.id === id);
    if (!a) return;
    const el = $("#stamp");
    el.style.setProperty("--c", a.color);
    el.innerHTML = `<div class="seal"><i>${a.glyph}</i><b>${a.name.split(" · ")[0]}</b><em>万象乐园 · 已到访</em></div><p>护照盖章 ${passCount()}/${PASS_IDS.length}</p>`;
    el.classList.remove("go"); void el.offsetWidth; el.classList.add("go");
    setTimeout(() => el.classList.remove("go"), 2600);
    if (passCount() === PASS_IDS.length && !passport.rewarded) {
      passport.rewarded = true;
      savePassport(passport);
      setTimeout(() => {
        if (A) A.addStardust(REWARD, "park");
        toast(`护照集齐！获得 ${REWARD} 星尘 ✦`, 4200);
      }, 2400);
    }
  }

  /* ---------- 浮层 ---------- */
  function openOv(el) { el.hidden = false; requestAnimationFrame(() => el.classList.add("on")); blocking = true; player.release(); }
  function closeOv(el) { el.classList.remove("on"); blocking = false; setTimeout(() => { el.hidden = true; }, 220); }
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if (!mapOv.hidden) closeOv(mapOv); else if (!passOv.hidden) closeOv(passOv); }
    if ((e.key === "m" || e.key === "M") && !blocking && hud.classList.contains("on")) { e.preventDefault(); openMap(); }
  });

  /* ---------- 吐司 / 提示 ---------- */
  let toastT;
  function toast(msg, ms = 2600) {
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove("on"), ms);
  }
  function hint() {
    let seen = false;
    try { seen = !!localStorage.getItem("wx.park.hint"); } catch {}
    if (seen) return;
    const el = $("#hint");
    el.innerHTML = mobile
      ? `<b>欢迎来到万象乐园</b><span>左下摇杆移动 · 右侧拖动环顾</span><span>走到发光的门口就能进入景点</span>`
      : `<b>欢迎来到万象乐园</b><span>WASD / 方向键移动 · 拖动鼠标环顾 · Shift 奔跑</span><span>走到发光的门口，按 E 进入 · M 打开地图</span>`;
    el.classList.add("on");
    let dist = 0;
    const done = () => { el.classList.remove("on"); try { localStorage.setItem("wx.park.hint", "1"); } catch {} };
    const t0 = performance.now();
    player.on("move", (s) => { if (el.classList.contains("on") && s.moved > 6 && performance.now() - t0 > 2500) done(); });
    setTimeout(() => { if (el.classList.contains("on")) done(); }, 12000);
    el.addEventListener("click", done);
  }

  /* ---------- 景点卡片 ---------- */
  function showCard(spot) {
    if (cur === spot) return;
    cur = spot;
    if (!spot) { card.classList.remove("on"); return; }
    const a = spot.att;
    const ready = spot.small ? true : isReady(a);
    card.style.setProperty("--c", a.soon ? "#ffb000" : a.color);
    cardGlyph.textContent = a.glyph;
    cardGlyph.style.setProperty("--pic", a.pic ? `url("${new URL(a.pic[0], location.href.split(/[?#]/)[0]).href}")` : "none");
    cardGlyph.classList.toggle("pic", !!a.pic);
    cardName.textContent = a.name;
    cardSub.textContent = a.sub || "";
    cardDesc.textContent = a.desc;
    const stamped = passport.stamps[spot.small ? "arcade" : a.id];
    cardBadge.textContent = a.badge ? a.badge : !ready ? "施工中" : stamped && !spot.small ? "已盖章 ✓" : "";
    cardBadge.hidden = !cardBadge.textContent;
    enterBtn.disabled = !ready;
    enterBtn.innerHTML = ready ? `进入<span>${mobile ? "" : " E"}</span>` : "敬请期待";
    card.classList.add("on");
  }
  enterBtn.addEventListener("click", () => { if (cur) onEnter(cur); });
  addEventListener("keydown", (e) => {
    if ((e.key === "e" || e.key === "E" || e.key === "Enter") && cur && !blocking && hud.classList.contains("on")) { e.preventDefault(); onEnter(cur); }
  });

  /* ---------- 奔跑按钮 ---------- */
  const runBtn = $("#runBtn");
  const runOn = (e) => { e.preventDefault(); player.setRun(true); runBtn.classList.add("on"); };
  const runOff = () => { player.setRun(false); runBtn.classList.remove("on"); };
  runBtn.addEventListener("pointerdown", runOn);
  runBtn.addEventListener("pointerup", runOff);
  runBtn.addEventListener("pointercancel", runOff);
  runBtn.addEventListener("pointerleave", runOff);

  /* ---------- 声音 ---------- */
  const sndBtn = $("#sndBtn");
  sndBtn.addEventListener("click", () => { const on = onSound(); sndBtn.classList.toggle("on", on); sndBtn.setAttribute("aria-pressed", on); toast(on ? "环境声已打开" : "环境声已关闭", 1400); });

  /* ---------- 地图 ---------- */
  const base = mapImage(spots);
  const mini = $("#mini"), mctx = mini.getContext("2d");
  const dpr = Math.min(2, devicePixelRatio || 1);
  const MS = 112;
  mini.width = mini.height = MS * dpr;
  function drawArrow(c, x, y, yaw, size) {
    c.save(); c.translate(x, y); c.rotate(-yaw);
    c.beginPath(); c.moveTo(0, -size); c.lineTo(size * 0.62, size * 0.7); c.lineTo(0, size * 0.32); c.lineTo(-size * 0.62, size * 0.7); c.closePath();
    c.fillStyle = "#ff4a3a"; c.fill(); c.lineWidth = size * 0.22; c.strokeStyle = "#fff"; c.stroke();
    c.restore();
  }
  function drawMini() {
    const s = player.state, W = MS * dpr, ppm = 1.5 * dpr;
    mctx.clearRect(0, 0, W, W);
    mctx.save();
    mctx.beginPath(); mctx.arc(W / 2, W / 2, W / 2, 0, TAU); mctx.clip();
    mctx.fillStyle = "#5f8f5a"; mctx.fillRect(0, 0, W, W);
    const k = ppm / MAP.ppm;
    mctx.drawImage(base.cv, W / 2 - base.X(s.x) * k, W / 2 - base.Z(s.z) * k, base.cv.width * k, base.cv.height * k);
    drawArrow(mctx, W / 2, W / 2, s.yaw, 9 * dpr);
    mctx.restore();
  }
  mini.addEventListener("click", () => openMap());
  $("#mapBtn").addEventListener("click", () => openMap());

  const mapOv = $("#mapOv"), big = $("#bigmap"), bctx = big.getContext("2d");
  let bigScale = 1, bigOff = [0, 0];
  const travelTargets = spots.filter((s) => !s.small);
  function openMap() {
    openOv(mapOv);
    requestAnimationFrame(drawBig);
  }
  function drawBig() {
    const box = big.getBoundingClientRect();
    const W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    if (!W || !H) return;
    big.width = W; big.height = H;
    const sc = Math.min(W / base.cv.width, H / base.cv.height);
    bigScale = sc; bigOff = [(W - base.cv.width * sc) / 2, (H - base.cv.height * sc) / 2];
    bctx.fillStyle = "#4f7f4c"; bctx.fillRect(0, 0, W, H);
    bctx.drawImage(base.cv, bigOff[0], bigOff[1], base.cv.width * sc, base.cv.height * sc);
    const P = (x, z) => [bigOff[0] + base.X(x) * sc, bigOff[1] + base.Z(z) * sc];
    bctx.textAlign = "center"; bctx.textBaseline = "middle";
    for (const s of travelTargets) {
      const a = s.att;
      const [x, z] = polar(a.a, FRONT_R + a.foot[1] / 2);
      const [px, py] = P(x, z);
      const r = 15 * dpr;
      bctx.beginPath(); bctx.arc(px, py, r, 0, TAU);
      bctx.fillStyle = "#fff"; bctx.fill();
      bctx.lineWidth = 3 * dpr; bctx.strokeStyle = a.soon ? "#888" : a.color; bctx.stroke();
      bctx.fillStyle = "#222"; bctx.font = `900 ${15 * dpr}px "Noto Serif SC","Songti SC",serif`;
      bctx.fillText(a.glyph, px, py + 1);
      const label = a.name.split(" · ")[0];
      bctx.font = `700 ${11 * dpr}px "PingFang SC","Microsoft YaHei",sans-serif`;
      const tw = bctx.measureText(label).width + 10 * dpr;
      // 标签沿径向朝外摆放，避免北侧几个景点互相压字
      const sx = Math.sin(a.a * Math.PI / 180), cz = Math.cos(a.a * Math.PI / 180);
      let lx = px, ly;
      if (Math.abs(sx) > 0.35 && cz < 0.6) { lx = px + Math.sign(sx) * (r + 4 * dpr + tw / 2); ly = py; }
      else ly = cz < 0 ? py - r - 11 * dpr : py + r + 10 * dpr;
      lx = Math.max(tw / 2 + 2, Math.min(W - tw / 2 - 2, lx));
      bctx.fillStyle = "rgba(20,20,30,.72)"; roundRect(bctx, lx - tw / 2, ly - 8 * dpr, tw, 16 * dpr, 8 * dpr); bctx.fill();
      bctx.fillStyle = "#fff"; bctx.fillText(label, lx, ly);
      s._map = [px, py];
    }
    // 你在这里
    const st = player.state;
    const [mx, my] = P(st.x, st.z);
    bctx.beginPath(); bctx.arc(mx, my, 16 * dpr, 0, TAU); bctx.fillStyle = "rgba(255,74,58,.18)"; bctx.fill();
    drawArrow(bctx, mx, my, st.yaw, 11 * dpr);
    const [gx, gy] = P(0, GATE_Z + 10);
    bctx.font = `700 ${11 * dpr}px "PingFang SC","Microsoft YaHei",sans-serif`; bctx.fillStyle = "#fff";
    bctx.fillText("入口", gx, gy);
    const [fx, fy] = P(PLAZA.x, PLAZA.z);
    bctx.fillText("浑天仪喷泉", fx, fy + 12 * dpr);
  }
  big.addEventListener("click", (e) => {
    const b = big.getBoundingClientRect();
    const x = (e.clientX - b.left) * dpr, y = (e.clientY - b.top) * dpr;
    let best = null, bd = 34 * dpr;
    for (const s of travelTargets) { if (!s._map) continue; const d = Math.hypot(s._map[0] - x, s._map[1] - y); if (d < bd) { bd = d; best = s; } }
    if (best) { closeOv(mapOv); onTravel(best); }
  });
  $("#mapClose").addEventListener("click", () => closeOv(mapOv));
  mapOv.addEventListener("click", (e) => { if (e.target === mapOv) closeOv(mapOv); });
  $("#mapList").innerHTML = travelTargets.map((s, i) => `<button data-i="${i}" style="--c:${s.att.soon ? "#999" : s.att.color}"><i>${s.att.glyph}</i>${s.att.name.split(" · ")[0]}</button>`).join("")
    + `<button data-gate="1" style="--c:#c8423a"><i>门</i>入口大门</button>`;
  $("#mapList").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    closeOv(mapOv);
    if (b.dataset.gate) onTravel(null); else onTravel(travelTargets[+b.dataset.i]);
  });
  addEventListener("resize", () => { if (!mapOv.hidden) drawBig(); });

  /* ---------- 每帧 ---------- */
  let miniAcc = 0;
  function update(dt) {
    miniAcc += dt;
    if (miniAcc > 0.1) { miniAcc = 0; drawMini(); }
    // 最近的景点
    const s = player.state;
    let best = null, bd = Infinity;
    for (const sp of spots) {
      const d = Math.hypot(sp.approach.x - s.x, sp.approach.z - s.z);
      const lim = sp.small ? 3.0 : 7.5;
      if (d < lim && d < bd) { bd = d; best = sp; }
    }
    showCard(blocking ? null : best);
  }

  return {
    update, toast, stamp, playStamp, hint, showCard,
    get blocking() { return blocking; },
    show() { hud.classList.add("on"); },
    hide() { hud.classList.remove("on"); showCard(null); },
    passport: () => passport,
  };
}
