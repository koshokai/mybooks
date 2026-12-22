/*
 * 万象乐园 · 景点入口（同一个页面里的全屏 iframe）
 * - 进入：幕布淡入「进入 …」→ 暂停乐园渲染 → 打开 iframe；history.pushState(#景点)，手机返回键 = 回到乐园
 * - 各世界自己的「返回」链接指向站点根目录：在 iframe 里拦截，改为关闭浮层
 * - 万一 iframe 还是跳到了乐园首页：载入时检测到就关闭（首页本身也会通知父页面）
 * - 关闭：iframe 换成 about:blank 再移除（释放它的 WebGL），恢复乐园，玩家站在门外、背对大门
 */
const $ = (s) => document.querySelector(s);

export function createPortal({ onOpen, onClose }) {
  const root = $("#portal"), back = $("#backBtn");
  const curtain = $("#curtain"), cGlyph = $("#curtainGlyph"), cText = $("#curtainText");
  const parkRoot = new URL("./", location.href);
  let iframe = null, open = null, loads = 0, closing = false, curtainTimer = 0;

  const isParkRoot = (u) => {
    if (u.origin !== location.origin) return false;
    const p = decodeURI(u.pathname);
    const r = decodeURI(parkRoot.pathname);
    return p === r || p === r + "index.html" || p === r.replace(/\/$/, "");
  };

  function showCurtain(glyph, text, color) {
    cGlyph.textContent = glyph; cText.textContent = text;
    curtain.style.setProperty("--c", color || "#e3b866");
    curtain.classList.add("on");
  }
  function hideCurtain() { clearTimeout(curtainTimer); curtain.classList.remove("on"); }

  function enter(spot) {
    if (open || closing || !spot.att.href) return;
    open = spot; loads = 0;
    const a = spot.att;
    showCurtain(a.glyph, `进入 ${a.name.split(" · ")[0]}…`, a.color);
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
      setTimeout(() => { back.classList.add("dim"); try { if (a.ownBack && open === spot && iframe.contentDocument.querySelector("a.back")) back.classList.add("gone"); } catch {} }, 4000); // 自带返回按钮的世界：挡住画面的这个就收起来
      try { history.pushState({ wxAtt: a.id }, "", "#" + a.id); } catch {}
      curtainTimer = setTimeout(hideCurtain, 8000); // 网络慢也别一直挡着
    }, 420);
  }

  function onLoad() {
    if (!iframe || !open) return;
    const first = loads === 0;
    loads++;
    let doc = null, href = "";
    try { doc = iframe.contentDocument; href = iframe.contentWindow.location.href; } catch {}
    if (href && href !== "about:blank") {
      try { if (isParkRoot(new URL(href))) { close(); return; } } catch {}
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
    const spot = open;
    showCurtain("园", "回到乐园…", "#e3b866");
    setTimeout(() => {
      const f = iframe;
      iframe = null;
      if (f) {
        try { f.contentWindow.location.replace("about:blank"); } catch {}
        setTimeout(() => f.remove(), 80);
      }
      root.hidden = true;
      document.body.classList.remove("in-attraction");
      open = null; closing = false;
      if (!fromPop) {
        // 只有 iframe 里没发生过跳转时，回退一步正好回到进入前的那条历史；否则只改地址，避免退出 App
        try {
          if (loads <= 1 && history.state && history.state.wxAtt === spot.att.id) setTimeout(() => history.back(), 120);
          else history.replaceState(null, "", location.pathname + location.search);
        } catch {}
      }
      onClose(spot);
      setTimeout(hideCurtain, 120);
    }, 300);
  }

  back.addEventListener("click", () => close());
  addEventListener("popstate", () => {
    if (open && !(history.state && history.state.wxAtt === open.att.id)) close(true);
  });
  // 乐园首页如果被嵌套打开，会调用这个（见 index.html 顶部）
  window.__wxParkClose = () => close();

  return { enter, close, get open() { return open; } };
}
