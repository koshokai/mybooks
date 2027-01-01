/*
 * 主页的封面：一张分了层的画（背景 / 机体），盖在三维机库上面。
 * 画里会动的都是小东西：背景慢慢平移、机体呼吸、焊花、蒸汽、灯的明灭。拖一下、换涂装、进机库，就淡出去露出真正的三维机体。
 * 坐标全部用原画的像素（CW × CH），按屏幕大小一起缩放。哪台机体有画，就在 ART 里加一条。
 */
const CW = 1864, CH = 1360, HEAD = 402, FEET = 1012, MID = 1140, L = 704, R = 1312;
export const ART = {
  lan: { src: "assets/home/lan.webp", box: [700, 390, 624, 632], weld: [[1017, 490, 1], [1262, 456, -1]], steam: [[1146, 650, 90, 0], [1020, 640, 70, 2.2], [1176, 420, 80, 3.9]],
    glow: [[1094, 508, 46, "255,196,84", 0], [1076, 584, 34, "120,235,255", 0.8], [756, 806, 60, "110,230,255", 1.5], [1002, 800, 36, "255,150,40", 0.4], [1202, 780, 40, "255,150,40", 1.9], [1040, 803, 30, "255,160,60", 2.6]] },
};
export function createCover({ calm = false } = {}) {
  const el = document.createElement("div"); el.id = "cov"; el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<div class="cv-p"><img class="cv-bg" alt=""><canvas></canvas></div><div class="cv-q"><div class="cv-me"><img alt=""></div></div>`;
  document.getElementById("c").after(el);
  const [bgBox, meBox] = el.children, bg = bgBox.firstChild, cv = bgBox.lastChild, me = meBox.firstChild, im = me.firstChild, g = cv.getContext("2d");
  let art = null, s = 1, on = false, t0 = 0, ok = {}, P = [], px = 0, py = 0, tx = 0, ty = 0, W = [], dpr = 1;
  const still = calm || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const img = (i, src) => new Promise((done) => { i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => done(true)); i.onerror = () => done(false); i.src = src; });
  /** 下载并解码，失败就当没有封面 */
  async function load(id) { if (!ART[id]) return false; if (ok[id] === undefined) { ok[id] = null; const a = ART[id], r = await Promise.all([bg.src ? true : img(bg, "assets/home/bg.webp"), img(im, a.src)]); ok[id] = r.every(Boolean); if (ok[id]) { art = a; dress(); fit(); } } return ok[id]; }
  function dress() {
    me.querySelectorAll("i").forEach((e) => e.remove()); bgBox.querySelectorAll("i").forEach((e) => e.remove()); const [x0, y0] = art.box;
    for (const [x, y, r, c, d] of art.glow) { const i = document.createElement("i"); i.className = "cv-g"; i.dataset.b = [x - x0 - r, y - y0 - r, r * 2, r * 2]; i.style.background = `radial-gradient(closest-side, rgba(${c},.62), rgba(${c},.2) 45%, rgba(${c},0))`; i.style.animationDelay = -d + "s"; me.append(i); }
    for (const [x, y, r, d] of art.steam) { const i = document.createElement("i"); i.className = "cv-s"; i.dataset.b = [x - r, y - r, r * 2, r * 2]; i.style.animationDelay = -d + "s"; bgBox.append(i); }
    W = art.weld.map(([x, y, q], k) => ({ x, y, q, on: k ? 0.4 : 1.4, off: 0 }));
  }
  const put = (e, [x, y, w, h]) => { e.style.cssText += `;left:${x * s}px;top:${y * s}px;width:${w * s}px;height:${h * s}px`; };
  /** 脚踩在底栏上沿，头顶留一点空；横竖屏都铺满 */
  function fit() {
    if (!art) return; const w = innerWidth, h = innerHeight, port = w < h, bar = document.getElementById("tabs"), b = bar && bar.getBoundingClientRect(), floor = b && b.height ? b.top : h * 0.86; let x, y, feet;
    if (port) { const t = document.querySelector(".ttl"), q = t && t.getBoundingClientRect(); feet = Math.min(h * 0.68, (q && q.height ? q.top : floor) + 26); s = Math.max((w * 0.985) / (R - L), (h * 1.01) / CH); x = w / 2 - ((L + R) / 2) * s; }
    else { feet = floor - 5; s = Math.max((feet - h * 0.055) / (FEET - HEAD), (w * 1.025) / CW, (h * 1.01) / CH); x = w * 0.655 - MID * s; }
    y = feet - FEET * s; x = Math.min(-w * 0.008, Math.max(w * 1.008 - CW * s, x)); y = Math.min(0, Math.max(h - CH * s, y));
    for (const e of [bgBox, meBox]) { e.style.left = x + "px"; e.style.top = y + "px"; e.style.width = CW * s + "px"; e.style.height = CH * s + "px"; }
    put(me, art.box); el.querySelectorAll("i").forEach((i) => put(i, i.dataset.b.split(",").map(Number)));
    dpr = Math.min(2, devicePixelRatio || 1); const c = [880, 400, 520, 420]; put(cv, c); cv.width = Math.round(c[2] * s * dpr); cv.height = Math.round(c[3] * s * dpr); g.setTransform(s * dpr, 0, 0, s * dpr, -c[0] * s * dpr, -c[1] * s * dpr); P = [];
  }
  addEventListener("resize", () => requestAnimationFrame(fit)); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  if (matchMedia("(hover: hover) and (pointer: fine)").matches && !still) addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
  /** 焊花：一阵一阵的，落下来会弹一下就灭 */
  function sparks(dt) {
    g.clearRect(880, 400, 520, 420); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
    for (const w of W) {
      if (w.on > 0) { w.on -= dt; if (w.on <= 0) w.off = 0.7 + Math.random() * 2.4; for (let n = Math.random() < dt * 60 ? 2 : 1; n--;) { const a = -Math.PI / 2 + w.q * (0.5 + Math.random() * 1.1) * (Math.random() < 0.3 ? -1 : 1), v = 60 + Math.random() * 170; P.push({ x: w.x, y: w.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.35 + Math.random() * 0.6, k: Math.random() }); } const r = 26 + Math.random() * 22, q = g.createRadialGradient(w.x, w.y, 0, w.x, w.y, r); q.addColorStop(0, "rgba(255,244,214,.95)"); q.addColorStop(0.22, "rgba(255,190,96,.5)"); q.addColorStop(1, "rgba(255,130,30,0)"); g.fillStyle = q; g.beginPath(); g.arc(w.x, w.y, r, 0, 7); g.fill(); }
      else if ((w.off -= dt) <= 0) w.on = 0.5 + Math.random() * 1.6;
    }
    for (const p of P) { p.l -= dt; p.vy += 420 * dt; p.vx *= 1 - dt * 0.8; const x = p.x, y = p.y; p.x += p.vx * dt; p.y += p.vy * dt; const a = Math.min(1, p.l * 3.2); if (a <= 0) continue; g.strokeStyle = p.k > 0.6 ? `rgba(255,240,205,${a})` : `rgba(255,168,70,${a})`; g.lineWidth = 0.9 + p.k * 1.1; g.beginPath(); g.moveTo(x - p.vx * 0.018, y - p.vy * 0.018); g.lineTo(p.x, p.y); g.stroke(); }
    P = P.filter((p) => p.l > 0); if (P.length > 90) P.splice(0, P.length - 90);
  }
  return {
    load, fit, el,
    has: (id) => !!ok[id] && ART[id] === art,
    /** 每帧调用一次：要不要显示 */
    tick(want, dt) {
      want = want && !!art; if (want !== on) { on = want; t0 = performance.now(); if (on) fit(); document.body.classList.toggle("covd", on); }
      if (!on || still || document.hidden) return; sparks(Math.min(dt, 0.05));
      if (tx || px) { px += (tx - px) * Math.min(1, dt * 3); py += (ty - py) * Math.min(1, dt * 3); bgBox.style.transform = `translate3d(${-px * 7}px,${-py * 3}px,0)`; meBox.style.transform = `translate3d(${-px * 15}px,${-py * 4}px,0)`; }
    },
    /** 已经完全盖住：底下的三维画面可以先不画，省电 */
    solid: () => on && performance.now() - t0 > 650,
  };
}
