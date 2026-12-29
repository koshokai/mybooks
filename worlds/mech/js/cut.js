/*
 * 换场：地面和太空是两张网页，跳转前先把目的地的第一个画面铺满，再换页。
 * 去太空：铺那一章的插图，新页面第一帧就是同一张；回机库：两扇舱门合上，新页面从合着的门开始。中间不黑。
 */
import { CHAPS, actOf } from "./campaign.js";
const url = (p) => new URL(p, document.baseURI).href, FLAG = "wx.mech.cut";
const CSS = `#cutx { position: fixed; inset: 0; z-index: 300; overflow: hidden; color: #eaf4fa; font-family: var(--f, system-ui, sans-serif); }
#cutx.sp { background: #04070c 50% 40% / cover no-repeat; opacity: 0; transition: opacity .38s; } #cutx.sp.on { opacity: 1; }
#cutx .b { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; align-items: flex-start; gap: 8px; padding: 0 max(var(--r, 14px), 4vw) calc(var(--b, 14px) + 4vh) max(var(--l, 14px), 4vw); background: linear-gradient(0deg, rgba(4, 7, 12, .94), rgba(4, 7, 12, 0) 58%); text-align: left; }
#cutx small { color: #ffb84a; font-weight: 700; font-size: 14px; } #cutx h1 { font-size: clamp(38px, 13vh, 92px); line-height: 1.1; letter-spacing: .08em; margin: 0; font-weight: 900; text-shadow: 0 2px 20px rgba(0, 0, 0, .7); } #cutx .w { width: 100%; height: 3px; margin-top: 6px; background: rgba(255, 255, 255, .16); } #cutx p { margin: 0; font-size: 14px; min-height: 1.6em; }
#cutx.hm i { position: absolute; top: 0; bottom: 0; width: 50.2%; background: #0b1119 0 38% / auto max(118vh, 47vw) no-repeat; transition: transform .42s cubic-bezier(.5, 0, .2, 1); } #cutx.hm i:first-child { left: 0; background-position-x: 100%; transform: translateX(-102%); } #cutx.hm i:last-child { right: 0; transform: translateX(102%); } #cutx.hm.on i { transform: none; }
#cutx.hm i::after { content: ""; position: absolute; inset: 0; background: linear-gradient(#0000 46%, rgba(4, 8, 13, .82) 74%, rgba(4, 8, 13, .94)); }`;
const small = () => matchMedia("(pointer: coarse)").matches || innerWidth < 1100, artOf = (act) => url(`assets/story/story${actOf(act).art}${small() ? "_s" : ""}.webp`), DOOR = [url("assets/gate/door_l.webp"), url("assets/gate/door_r.webp")];
/** 趁空闲先把门的图取好 */
export const ready = () => { for (const s of DOOR) new Image().src = s; };
/** 铺好目的地的画面再跳转。to 是网址；tr 翻译；replace 不留历史记录 */
export async function cut(to, { tr = (s) => s, replace = false } = {}) {
  off(); const a = +((/[?&]act=(\d)/.exec(to) || [])[1] || 0), el = document.createElement("div"); el.id = "cutx"; const st = document.createElement("style"); st.id = "cutc"; st.textContent = CSS; document.head.append(st);
  if (a) { const c = CHAPS.find((q) => q.act === a), src = artOf(a), im = new Image(); im.src = src; await Promise.race([im.decode().catch(() => {}), new Promise((r) => setTimeout(r, 500))]); el.className = "sp"; el.style.backgroundImage = `url("${src}")`; el.innerHTML = `<div class="b"><small>${tr("正在前往")} · ${tr(c.label)}</small><h1>${tr(actOf(a).name)}</h1><div class="w"></div><p></p></div>`; back(`#04070c url("${src}") 50% 40% / cover no-repeat`); }
  else { el.className = "hm"; for (const s of DOOR) { const i = document.createElement("i"); i.style.backgroundImage = `url("${s}")`; el.append(i); } const f = innerHeight, H = Math.max(f * 1.18, innerWidth * 0.47), w = (H * 950) / 863, y = (f - H) * 0.38, cx = innerWidth / 2; back(`#0b1119 url("${DOOR[0]}") ${cx - w}px ${y}px / auto ${H}px no-repeat`, `url("${DOOR[1]}") ${cx}px ${y}px / auto ${H}px no-repeat`); }
  document.body.append(el); void el.offsetWidth; el.classList.add("on"); if (a) try { sessionStorage.setItem(FLAG, "s"); } catch {}
  await new Promise((r) => setTimeout(r, 460)); replace ? location.replace(to) : (location.href = to); setTimeout(off, 9000);
}
/** 手机外壳里，新网页画出第一帧之前露出来的是框的底色，也换成同一张 */
const back = (v, top) => { try { if (parent !== window && parent.__mechShell && window.frameElement) window.frameElement.style.background = top ? `${top}, ${v}` : v; } catch {} };
function off() { for (const q of document.querySelectorAll("#cutx, #cutc")) q.remove(); }
addEventListener("pageshow", (e) => e.persisted && off());
/** 手机内存紧：离开这一页就马上把显存还回去。两页叠在一起最容易被系统关掉。（打着打着显卡被收走，由 shared/gl-safe.js 管） */
export const release = (canvas) => addEventListener("pagehide", (e) => { if (!e.persisted) try { const g = canvas.getContext("webgl2") || canvas.getContext("webgl"), x = g && g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } catch {} });
