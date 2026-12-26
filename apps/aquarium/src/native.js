// 手机壳子里才有的事：存档另存一份到系统文件、轻轻震一下、分享照片、开屏图什么时候收起来
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Share } from "@capacitor/share";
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
addEventListener("storage", touch); /* 水草厅在自己的框里存东西，外面会收到这个 */
document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });

/* 震动：苹果的网页里没有 navigator.vibrate，用系统的接上 */
const tap = (s = "light") => { if (native) Haptics.impact({ style: s === "soft" ? ImpactStyle.Light : s === "firm" ? ImpactStyle.Heavy : ImpactStyle.Medium }).catch(quiet); };
if (native) try { Object.defineProperty(navigator, "vibrate", { configurable: true, value: (v) => { tap((Array.isArray(v) ? v[0] : v) < 15 ? "soft" : "light"); return true; } }); } catch (e) {}

async function share(b64, name) {
  const f = await Filesystem.writeFile({ path: name, data: b64, directory: Directory.Cache });
  try { await Share.share({ files: [f.uri] }); return "ok"; } catch (e) { return /cancel/i.test((e && e.message) || "") ? "no" : ""; } finally { setTimeout(() => Filesystem.deleteFile({ path: name, directory: Directory.Cache }).catch(quiet), 60000); }
}

if (native) {
  StatusBar.hide().catch(quiet);
  App.addListener("pause", flush); App.addListener("appStateChange", (s) => { if (!s.isActive) flush(); });
  /* 安卓的返回键：先关掉打开的页面，没有可关的就退到桌面，不结束程序 */
  App.addListener("backButton", () => { const $ = (q) => document.querySelector(q), sh = $("#sheet:not([hidden]) #shX"), q = $("#qt button"); if (q) q.click(); else if (sh) sh.click(); else App.minimizeApp().catch(quiet); });
}
const gone = () => SplashScreen.hide({ fadeOutDuration: 500 }).catch(quiet);
if (native) { const T = setInterval(() => { if (document.querySelector("#title.ready")) { clearInterval(T); gone(); } }, 120); setTimeout(gone, 6000); }

window.WXNative = { native, platform: Capacitor.getPlatform(), tap, share: native ? share : null, flush, ready: (native ? Promise.race([restore(), new Promise((r) => setTimeout(r, 2500))]) : Promise.resolve()).catch(quiet).then(() => { ready = true; }) };
