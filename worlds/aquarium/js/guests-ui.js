// 客人的界面：说话、带路、陪坐、拍照、找东西、起名字，和留言本
import { ITEM, TAG, WATCH, G } from "./guests-data.js";
import { keep } from "./share.js";
import { gs, look, opts, settle, unread, keeps, regulars } from "./guests.js";
const AK = "wx.aquarium.album.v1", svg = (d) => `<svg viewBox="0 0 24 24">${d.split("|").map((q) => `<path d="${q}"/>`).join("")}</svg>`, pick = (a) => a[Math.floor(Math.random() * a.length)];
export const icon = (k) => svg(ITEM[k] || ITEM.star);
export const album = () => { try { return JSON.parse(localStorage.getItem(AK) || "[]"); } catch (e) { return []; } };
const keepShot = (o) => { const L = album(); L.unshift(o); for (L.length = Math.min(L.length, 24); L.length; L.pop()) try { return localStorage.setItem(AK, JSON.stringify(L)); } catch (e) {} };

export function makeGuests(A) {
  const { K, audio, HALL, CX, stage, body } = A, S = () => K.S, $ = (s) => document.querySelector(s), esc = A.esc; let lostT = 0;
  const cur = () => { const n = K.nextEnc; return n && n.t === "g" ? n : null; };
  const head = (g, more = "") => `<div class="gst"><i>${icon(g.it)}</i><span>${TAG[g.k]}${more}</span></div>`;
  const times = (g) => (g.arc ? (g.ep ? `，第 ${g.ep + 1} 回来` : "") : "");
  /** 上方条子 */
  function strip(n) { const g = K.enc(n), d = HALL[g.h], here = S().hall === g.h, name = g.sp && CX[g.sp] ? CX[g.sp].n : ""; if (!n.go) return [here ? `${g.who}有话想说` : `${d.n}有${g.who}在等你`, 1];
    if (g.k === "find") return [here ? `找到${name}，点它一下` : `带${g.who}去${d.n}`, !here]; if (g.k === "shot") return [here ? `找到${name}，点它一下，就是快门` : `带${g.who}去${d.n}`, !here];
    if (g.k === "lost") { const left = g.hs.filter((h) => !(n.no || []).includes(h)), in1 = left.includes(S().hall); return [in1 ? `找找${g.lost[1]}，看见了就点一下` : `去${left.map((h) => HALL[h].n).join("或")}找${g.lost[1]}`, !in1]; } return [`${g.who}有话想说`, 1]; }
  /** 点了条子：该去哪儿、该打开什么 */
  function next(n) { const g = K.enc(n); if (n.go && g.k === "lost") { const left = g.hs.filter((h) => !(n.no || []).includes(h)); if (!left.includes(S().hall)) return A.go(left[0]); return A.hint(`${g.lost[1]}应该就在附近，往窗台上看看`); } if (g.h !== S().hall) return A.go(g.h).then(() => site(n)); if (n.go && ["find", "shot"].includes(g.k)) return A.hint(g.k === "shot" ? `对准${CX[g.sp].n}，点一下` : `在找${CX[g.sp].n}，点它一下`); ask(n); }
  /** 极地厅分几块场地：先走到它住的那一块 */
  function site(n) { const g = K.enc(n), H = A.hall(); if (n.go && H && H.hab && H.who) try { H.who(g.sp + "0"); } catch (e) {} }

  function ask(n) {
    const g = K.enc(n), H = (x) => A.sheet(g.who, `<div class="ask gk-${g.k}">${head(g, times(g))}<p>${g.q}</p>${x}</div>`);
    if (g.k === "mood") { const O = opts(K, g), b = H(O.map((o, i) => { const f = K.friend(o.f); return `<button class="op go2" data-i="${i}"><b>${o.t}</b><small>${HALL[f.h].n}，${esc(f.n)}</small></button>`; }).join("")); b.onclick = (e) => { const q = e.target.closest("[data-i]"); if (q && !n.go) sit(n, g, O[+q.dataset.i]); }; return; }
    if (g.k === "find" || g.k === "shot") { const b = H(`${A.img(g.sp).replace("<img", '<img class="pv"')}<button class="btn">${g.k === "shot" ? "好，我来拍" : "好，我带你去找"}</button>`); A.fillPics(b); b.onclick = null; b.querySelector(".btn").onclick = async () => { n.go = 1; audio.click(); K.save(); A.dropTool(); A.closeSheet(); A.strip(); if (g.to !== S().hall) await A.go(g.to); site(n); }; return; }
    if (g.k === "lost") { const b = H(`<p class="wh">刚才去过${g.hs.map((h) => HALL[h].n).join("和")}。</p><button class="btn">别急，我帮你找</button>`); b.onclick = null; b.querySelector(".btn").onclick = () => { n.go = 1; n.no = []; audio.click(); K.save(); A.dropTool(); A.closeSheet(); A.strip(); arrive(); }; return; }
    if (g.k === "like") { const b = H(`<div class="lk">${g.opts.map((o, i) => `<button data-i="${i}">${A.img(o.sp)}<span>${o.t}</span></button>`).join("")}</div>`); A.fillPics(b); b.onclick = (e) => { const q = e.target.closest("[data-i]"); if (!q || n.done) return; const o = g.opts[+q.dataset.i]; answer(n, g, `${A.img(o.sp).replace("<img", '<img class="pv"')}<p>${o.e}</p>`); }; return; }
    if (g.k === "name") { const b = H(`${A.img(g.sp).replace("<img", '<img class="pv"')}${g.names.map((x) => `<button class="op" data-n="${esc(x)}">${esc(x)}</button>`).join("")}`); A.fillPics(b); b.onclick = (e) => { const q = e.target.closest("[data-n]"); if (!q || n.done) return; gs(S()).nick[g.sp] = q.dataset.n; answer(n, g, `<h3>${esc(q.dataset.n)}</h3><p>${g.e}</p>`); }; return; }
    const o = g.a.map((x, i) => [x, i]).sort(() => Math.random() - 0.5), b = H(o.map(([x, i]) => `<button class="op" data-i="${i}">${x}</button>`).join("")); b.onclick = (e) => { const q = e.target.closest("[data-i]"); if (!q || n.done) return; answer(n, g, `<p>${g.r[+q.dataset.i]}</p>`); };
  }
  /** 接住以后的那一页。关上它，下一位再来 */
  function answer(n, g, html, last) {
    if (n.done) return; const keep = settle(K, n, last); K.answer(n, true); audio.happy(); try { A.sparks.hearts({ x: stage.win.cx, y: stage.win.cy, z: 1.8 }, 7); } catch (e) {}
    const b = A.sheet(g.who, `<div class="ask end">${html}<button class="btn">${pick(["慢走", "路上慢点", "随时来", "下回见"])}</button></div>`, () => { K.cur = null; A.strip(); if (keep) setTimeout(() => { A.toast(`<b>${keep.n}</b><small>留在窗台上了。${keep.t}</small>`, 6000); audio.sparkle(); }, 500);}); b.onclick = null; A.fillPics(b); b.querySelector(".btn").onclick = () => { audio.click(); A.closeSheet(); };
  }
  async function sit(n, g, o) { n.go = 1; audio.click(); A.closeSheet(); A.dropTool(); const f = K.friend(o.f); if (f.h !== S().hall) await A.go(f.h); if (S().hall !== f.h) { n.go = 0; return A.strip(); } A.strip(); await A.quiet({ f: o.f, lines: WATCH[o.f] || [f.idle + "。"], sec: 16, btn: "陪到这儿" }); K.visit(f, "look"); answer(n, g, `<p>${o.e}</p>`, f.n); }

  /** 点到了动物：如果正是客人要找的，就接上；返回 true 表示已经处理 */
  function tapped(id, at) {
    const n = cur(); if (!n || !n.go) return false; const g = K.enc(n); if (g.sp !== id || !["find", "shot"].includes(g.k) || S().hall !== g.h) return false; const nm = CX[id].n; A.see(id);
    if (g.k === "find") { n.go = 0; answer(n, g, `<div class="fd">${A.img(id)}<div><h3>${nm}</h3><small>${CX[id].f[0]}</small></div></div><p>${g.e}</p>`); return true; }
    n.go = 0; const u = A.grab(at ? at[0] : innerWidth / 2, at ? at[1] : innerHeight / 2); A.flash(); audio.shutter(); keepShot({ u, n: g.cap, w: g.who, d: S().day }); setTimeout(() => { const m = A.modal(`<div class="pol"><img alt="" src="${u}"><p>${g.cap}</p><small>第 ${S().day} 天，${nm}</small><button class="btn">交给${g.who}</button></div>`); m.querySelector("button").onclick = () => { A.noModal(); audio.page(); answer(n, g, `<p>${g.e}</p>`); }; }, 380); return true;
  }
  /** 走进一个厅：找东西的时候，东西就在窗台上 */
  function arrive() { const old = $("#lost"); if (old) old.remove(); clearTimeout(lostT); const n = cur(); if (!n || !n.go) return; const g = K.enc(n); if (g.k !== "lost" || !g.hs.includes(S().hall)) return;
    if (S().hall !== n.h) { lostT = setTimeout(() => { if (S().hall === n.h || n.done) return; (n.no ||= []).includes(S().hall) || n.no.push(S().hall); A.hint(`这边都看过了，没有${g.lost[1]}`, 3600); A.strip(); }, 3800); return; }
    const e = document.createElement("button"); e.id = "lost"; e.setAttribute("aria-label", g.lost[1]); e.innerHTML = icon(g.lost[0]); const x = (n.x ||= 0.16 + Math.random() * 0.66); body.append(e); const put = () => { const s = stage.screen({ x: stage.win.cx, y: stage.win.y0, z: 1.8 }); e.style.left = x * innerWidth + "px"; e.style.top = Math.min(innerHeight - 40, Math.max(120, s.y - 14)) + "px"; e.style.transform = `translate(-50%,-50%) rotate(${(x - 0.5) * 60}deg)`; }; put(); arrive.put = put;
    e.onclick = (v) => { v.stopPropagation(); e.classList.add("got"); audio.sparkle(); n.go = 0; setTimeout(() => { e.remove(); answer(n, g, `<div class="fd it">${icon(g.lost[0])}<div><h3>${g.lost[1]}</h3><small>在${HALL[n.h].n}的窗台上找到的</small></div></div><p>${g.e}</p>`); }, 420); };
  }

  /* ---------------- 信箱和留言本 ---------------- */
  function letter(m, then) { const g = G[m.id]; m.r = 1; K.save(); const x = A.modal(`<div class="let post"><i class="st">${icon(g.it)}</i><div class="k">${g.mail.p.map((p) => `<p>${p}</p>`).join("")}</div><p class="by">${g.mail.by || g.who}</p><button class="btn">收好</button></div>`); audio.page(); x.querySelector("button").onclick = () => { audio.click(); A.noModal(); A.strip(); then && then(); }; }
  /** 大海还的东西，来的时候在窗台上看见 */
  function sea() { const s = gs(S()); if (s.wash === undefined) return; const k = keeps(S()).at(-1); delete s.wash; K.save(); if (k) { A.toast(`<b>窗台上多了${k.n}</b><small>大海还给你的。${k.t}</small>`, 5000); audio.sparkle(); } }
  const waiting = () => !!unread(S()) || A.letters.list().some((l) => !l.r);
  let tab = "mail";
  /** 点开一张照片：可以存到手机里，也可以发给谁 */
  function pic(q) {
    audio.click(); const sub = `第 ${q.d} 天，${q.w}`, m = A.modal(`<div class="pol"><img alt="" src="${q.u}"><p>${esc(q.n)}</p><small>${esc(sub)}</small><button class="btn">存下来</button><button class="btn l">放回留言本</button></div>`), [a, b] = m.querySelectorAll("button"); b.onclick = () => { A.noModal(); audio.page(); };
    a.onclick = async () => { a.disabled = true; let r = ""; try { r = await keep(q.u, q.n, sub); } catch (e) {} a.disabled = false; if (r === "file") A.toast("<b>存好了</b><small>在下载的文件里</small>"); else if (!r) A.toast("这次没存成，再点一下试试"); };
  }
  function book(t = tab) {
    tab = t; const s = gs(S()), M = [...A.letters.list().map((l) => ({ ...l, old: 1 })), ...s.mail].sort((a, b) => b.d - a.d), P = album(), W = keeps(S()), R = regulars(S()), T = [["mail", "信", M.length], ["pic", "照片", P.length], ["sill", "窗台", W.length], ["reg", "熟客", R.length]];
    const no = { mail: "还没有信。陪客人说说话，过几天他们会寄来。", pic: "还没有照片。有客人想留张影的时候，拍下来的都在这儿。", sill: "窗台还空着。常来的客人、还有大海，会留下一些小东西。", reg: "有几位客人会常来，来的次数多了，就熟了。" }[t];
    const html = t === "mail" ? M.map((m) => m.old ? `<button class="li" data-o="${m.d}"><i class="ic">${icon("key")}</i><div><b>${m.t}</b><small>${m.by}${m.r ? "" : "，还没拆"}</small></div></button>` : `<button class="li" data-l="${s.mail.indexOf(m)}"><i class="ic">${icon(G[m.id].it)}</i><div><b>${G[m.id].mail.by || G[m.id].who}</b><small>第 ${m.d} 天寄到${m.r ? "" : "，还没拆"}</small></div></button>`).join("") : t === "pic" ? `<div class="alb">${P.map((p, i) => `<figure data-p="${i}" role="button" tabindex="0"><img alt="" src="${p.u}"><figcaption>${esc(p.n)}<small>${esc(p.w)}</small></figcaption></figure>`).join("")}</div>` : t === "sill" ? W.map((k) => `<div class="li"><i class="ic">${icon(k.it)}</i><div><b>${k.n}</b><small>${k.t}</small></div></div>`).join("") : R.map((r) => `<div class="li"><i class="ic">${icon(r.a.it)}</i><div><b>${r.a.who}</b><small>来过 ${r.n} 回。${r.bye}</small></div></div>`).join("");
    const b = A.sheet("留言本", `<div class="tabs">${T.map(([k, n, c]) => `<button data-t="${k}" class="${k === t ? "on" : ""}">${n}${c ? ` ${c}` : ""}</button>`).join("")}</div><div class="bk">${{ mail: M, pic: P, sill: W, reg: R }[t].length ? html : `<p class="non">${no}</p>`}</div>`);
    b.onclick = (e) => { const q = e.target.closest("[data-t]"); if (q) { audio.click(); return book(q.dataset.t); } const f = e.target.closest("[data-p]"); if (f) return pic(P[+f.dataset.p]); const o = e.target.closest("[data-o]"); if (o) { A.closeSheet(); return A.letters.open(+o.dataset.o, () => book("mail")); } const l = e.target.closest("[data-l]"); if (l) { A.closeSheet(); letter(s.mail[+l.dataset.l], () => book("mail")); } };
  }
  return { strip, next, ask, tapped, arrive, sea, unread: waiting, book, resize: () => $("#lost") && arrive.put && arrive.put(), nick: (id) => gs(S()).nick[id] || "", icon };
}
