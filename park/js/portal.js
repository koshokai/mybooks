/*
 * 万象乐园 · 景点入口（同一个页面里的全屏 iframe）
 * - 进入：铺上这个景点自己的画面 → 暂停乐园渲染 → 打开 iframe；history.pushState(#景点)，手机返回键 = 回到乐园
 * - 各世界自己的「返回」链接指向站点根目录：在 iframe 里拦截，改为关闭浮层
 * - 万一 iframe 还是跳到了乐园首页：载入时检测到就关闭（首页本身也会通知父页面）
 * - 关闭：乐园先在下面恢复（玩家站在门外、背对大门），景点再淡掉；淡完把 iframe 换成 about:blank 移除（释放它的 WebGL）。进出都不经过黑
 */
const $ = (s) => document.querySelector(s);

export function createPortal({ onOpen, onClose }) {
  const root = $("#portal"), back = $("#backBtn");
  const curtain = $("#curtain"), cGlyph = $("#curtainGlyph"), cText = $("#curtainText");
  const parkRoot = new URL("./", location.href);
  let iframe = null, open = null, loads = 0, closing = false, curtainTimer = 0, watch = 0;

  const isParkRoot = (u) => {
    if (u.origin !== location.origin) return false;
    const p = decodeURI(u.pathname);
    const r = decodeURI(parkRoot.pathname);
    return p === r || p === r + "index.html" || p === r.replace(/\/$/, "");
  };

  const here = location.href.split(/[?#]/)[0], picOf = (a) => (a && a.pic ? [`url("${new URL(a.pic[0], here).href}")`, a.pic[1] * 100 + "%"] : [`url("${new URL("og.jpg", here).href}")`, "50%"]);
  const paint = (el, a) => { const [u, y] = picOf(a); el.style.setProperty("--pic", u); el.style.setProperty("--py", y); };
  function showCurtain(glyph, text, color, a) {
    cGlyph.textContent = glyph; cText.textContent = text; paint(curtain, a);
    curtain.style.setProperty("--c", color || "#e3b866");
    curtain.classList.add("on");
  }
  function hideCurtain() { clearTimeout(curtainTimer); curtain.classList.remove("on"); }

  function enter(spot) {
    if (open || closing || !spot.att.href) return;
    open = spot; loads = 0;
    const a = spot.att;
    showCurtain(a.glyph, `进入 ${a.name.split(" · ")[0]}…`, a.color, a); paint(root, a); root.classList.remove("leave");
    setTimeout(() => {
      onOpen(spot);
      iframe = document.createElement("iframe");
      iframe.title = a.name;
      iframe.setAttribute("allow", "autoplay; fullscreen; gyroscope; accelerometer");
      iframe.setAttribute("allowfullscreen", "");
      iframe.addEventListener("load", onLoad);
      iframe.src = a.href;
      root.insertBefore(iframe, back);
      root.hidden = false;
      document.body.classList.add("in-attraction");
      back.classList.remove("dim", "gone");
      back.classList.add("gone"); clearInterval(watch); let n = 0;
      watch = setInterval(() => { n++; back.classList.toggle("gone", n < 4 || ownBack()); back.classList.toggle("dim", n > 12); }, 600); // 世界自带的返回按钮看得见时，就不再叠一个
      try { history.pushState({ wxAtt: a.id }, "", "#" + a.id); } catch {}
      curtainTimer = setTimeout(hideCurtain, 8000); // 网络慢也别一直挡着
    }, 420);
  }

  /** 当前页面里有没有「看得见、点得到」、通往乐园的返回链接 */
  function ownBack() {
    try {
      const d = iframe.contentDocument, W = iframe.clientWidth, H = iframe.clientHeight;
      for (const el of d.querySelectorAll("a[href]")) {
        if (!isParkRoot(new URL(el.getAttribute("href"), d.baseURI))) continue;
        const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        if (r.width < 8 || r.height < 8 || x < 0 || y < 0 || x > W || y > H) continue;
        const top = d.elementFromPoint(x, y);
        if (top && (el === top || el.contains(top)) && +iframe.contentWindow.getComputedStyle(el).opacity > 0.2) return true;
      }
    } catch {}
    return false;
  }

  function onLoad() {
    if (!iframe || !open) return;
    const first = loads === 0;
    loads++;
    let doc = null, href = "";
    try { doc = iframe.contentDocument; href = iframe.contentWindow.location.href; } catch {}
    if (href && href !== "about:blank") {
      try { if (isParkRoot(new URL(href))) { iframe.style.visibility = "hidden"; close(); return; } } catch {}
    }
    if (doc) hook(doc);
    if (first) setTimeout(hideCurtain, 260); else hideCurtain();
    try { iframe.contentWindow.focus(); } catch {}
  }

  /** 拦截 iframe 里所有指向乐园首页的链接 */
  function hook(doc) {
    if (doc.__wxHooked) return;
    doc.__wxHooked = true;
    doc.addEventListener("click", (e) => {
      const el = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!el) return;
      let u;
      try { u = new URL(el.getAttribute("href"), doc.baseURI); } catch { return; }
      if (isParkRoot(u)) { e.preventDefault(); e.stopImmediatePropagation(); close(); }
    }, true);
  }

  function close(fromPop = false) {
    if (!open || closing) return;
    closing = true;
    clearInterval(watch);
    const spot = open;
    hideCurtain(); const f = iframe; iframe = null; open = null;
    document.body.classList.remove("in-attraction"); back.classList.add("gone"); onClose(spot); // 乐园先在下面动起来
    let went = 0; const go = () => { if (went++) return; root.classList.add("leave"); setTimeout(() => {
      root.hidden = true; root.classList.remove("leave"); closing = false;
      if (f) { try { f.contentWindow.location.replace("about:blank"); } catch {} setTimeout(() => f.remove(), 80); }
      if (!fromPop) {
        // 只有 iframe 里没发生过跳转时，回退一步正好回到进入前的那条历史；否则只改地址，避免退出 App
        try {
          if (loads <= 1 && history.state && history.state.wxAtt === spot.att.id) setTimeout(() => history.back(), 120);
          else history.replaceState(null, "", location.pathname + location.search);
        } catch {}
      }
    }, 440); };
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(go, 30))); setTimeout(go, 600); // 等乐园画出新的一帧再淡；切到后台没有下一帧，也别卡住
  }

  back.addEventListener("click", () => close());
  addEventListener("popstate", () => {
    if (open && !(history.state && history.state.wxAtt === open.att.id)) close(true);
  });
  // 乐园首页如果被嵌套打开，会调用这个（见 index.html 顶部）
  window.__wxParkClose = () => { if (iframe) iframe.style.visibility = "hidden"; close(); };

  return { enter, close, paint, get open() { return open; } };
}
