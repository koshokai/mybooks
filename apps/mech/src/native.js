// 手机壳子里才有的事：存档另存一份到系统文件、震动、开屏图什么时候收起来、安卓返回键
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar } from "@capacitor/status-bar";

const native = Capacitor.isNativePlatform(), dir = Directory.Library, STAMP = "wx.native.t", SLOT = ["save-a.json", "save-b.json"], quiet = () => {};
let slot = 0, timer = 0, busy = null, again = false, ready = false;

/* 网页自己的存储，系统空间紧张时可能被清掉；所以每次有变化，都轮流写进两个文件。写到一半断电，另一份还是好的 */
const all = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("wx.") && k !== STAMP) o[k] = localStorage.getItem(k); } return o; };
const raw = { set: Storage.prototype.setItem, del: Storage.prototype.removeItem };
async function flush() {
  clearTimeout(timer); timer = 0; if (!native || !ready) return; if (busy) { again = true; return busy; }
  busy = (async () => { do { again = false; const t = Date.now(), data = all(); try { raw.set.call(localStorage, STAMP, String(t)); } catch (e) {} try { await Filesystem.writeFile({ path: SLOT[slot], data: JSON.stringify({ v: 1, t, data }), directory: dir, encoding: Encoding.UTF8, recursive: true }); slot ^= 1; } catch (e) { console.warn("存档备份没写成", e); } } while (again); })();
  await busy; busy = null;
}
const touch = () => { if (ready && !timer) timer = setTimeout(flush, 900); };
async function restore() {
  const L = await Promise.all(SLOT.map(async (path, i) => { try { const r = await Filesystem.readFile({ path, directory: dir, encoding: Encoding.UTF8 }), q = JSON.parse(r.data); return q && q.v === 1 && q.data ? { ...q, i } : null; } catch (e) { return null; } }));
  const best = L.filter(Boolean).sort((a, b) => b.t - a.t)[0]; if (!best) return; slot = best.i ^ 1;
  if (+(localStorage.getItem(STAMP) || 0) >= best.t) return;
  for (const k in best.data) try { raw.set.call(localStorage, k, best.data[k]); } catch (e) {} try { raw.set.call(localStorage, STAMP, String(best.t)); } catch (e) {}
}
Storage.prototype.setItem = function (k, v) { raw.set.call(this, k, v); if (this === localStorage && k !== STAMP) touch(); };
Storage.prototype.removeItem = function (k) { raw.del.call(this, k); if (this === localStorage) touch(); };
addEventListener("storage", touch); /* 游戏在框里存东西，外面会收到这个 */
document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });

/* 震动：苹果的网页里没有 navigator.vibrate，用系统的接上 */
const tap = (s = "light") => { if (native) Haptics.impact({ style: s === "soft" ? ImpactStyle.Light : s === "firm" ? ImpactStyle.Heavy : ImpactStyle.Medium }).catch(quiet); };
if (native) try { Object.defineProperty(navigator, "vibrate", { configurable: true, value: (v) => { tap((Array.isArray(v) ? v[0] : v) < 15 ? "soft" : "light"); return true; } }); } catch (e) {}

/* 苹果上不许网页申请全屏：App 已经占满屏幕，再申请会闪退（原生那边也关了，这里再拦一道） */
if (Capacitor.getPlatform() === "ios") for (const k of ["requestFullscreen", "webkitRequestFullscreen", "webkitRequestFullScreen"]) try { Object.defineProperty(Element.prototype, k, { configurable: true, value: undefined }); } catch (e) {}

if (native) {
  StatusBar.hide().catch(quiet);
  App.addListener("pause", flush); App.addListener("appStateChange", (s) => { if (!s.isActive) flush(); });
  /* 安卓的返回键：在打仗就暂停，有打开的页面就关掉，都没有就退到桌面，不结束程序 */
  App.addListener("backButton", () => { const w = frames[0], D = w && w.document; if (!D) return App.minimizeApp().catch(quiet); const on = (q) => [...D.querySelectorAll(q)].find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; }), p = on("#pGo") || on("#bPause"); if (p) p.click(); else if (on("#bGo") && !on(".sheet, [aria-modal=true], .sw-brief, #more")) App.minimizeApp().catch(quiet); else w.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true })); });
}
/* 游戏那一页画出来以后再收起启动图 */
const gone = () => SplashScreen.hide({ fadeOutDuration: 400 }).catch(quiet);
if (native && /land\.html/.test(location.pathname)) { const T = setInterval(() => { try { const D = frames[0] && frames[0].document; if (D && D.querySelector("#load") && D.readyState !== "loading") { clearInterval(T); setTimeout(gone, 250); } } catch (e) {} }, 100); setTimeout(gone, 6000); }

/* 保险：框里要是没打开游戏页面（地址不对、文件没取到），就只剩黑屏。等 6 秒还是空的，自己回主页 */
if (/land\.html/.test(location.pathname)) { let bad = 0; setInterval(() => { if (document.hidden) return; let ok = false; try { ok = !!frames[0].document.querySelector("#dock, #load"); } catch (e) {} bad = ok ? 0 : bad + 1; if (bad >= 6) { bad = 0; const f = document.getElementById("f"); if (f) f.src = "/worlds/mech/index.html?back"; } }, 1000); }

window.WXNative = { native, platform: Capacitor.getPlatform(), tap, flush, ready: (native ? Promise.race([restore(), new Promise((r) => setTimeout(r, 2500))]) : Promise.resolve()).catch(quiet).then(() => { ready = true; }) };
