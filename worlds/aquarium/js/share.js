// 把照片印成一张可以留下来的卡片：App 里走系统分享，网页上能分享就分享，不能就存成文件
import { LANG, t } from "./i18n.js";
const F = (s) => `${s}px ${{ zh: '"Misaki Kai", "Kaiti SC", "KaiTi", "STKaiti"', ja: '"Misaki Pen", "Klee", "Hiragino Mincho ProN"', en: '"Misaki Pen EN", Georgia' }[LANG]}, serif`;
const load = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
export async function card(u, title, sub) {
  title = t(title); sub = t(sub); const mark = t("海角水族馆");
  try { await document.fonts.load(F(40), title + sub + mark); } catch (e) {}
  const i = await load(u), W = 1080, M = 54, P = W - M * 2, c = document.createElement("canvas"); c.width = W; c.height = 1330; const g = c.getContext("2d");
  g.fillStyle = "#fbf8f0"; g.fillRect(0, 0, W, 1330); g.imageSmoothingQuality = "high"; g.drawImage(i, M, M, P, P); g.fillStyle = "#22313c"; g.textAlign = "center"; g.textBaseline = "middle";
  let z = 50; do g.font = F(z); while (g.measureText(title).width > P && (z -= 2) > 26); g.fillText(title, W / 2, M + P + 82);
  g.fillStyle = "#6b7883"; g.font = F(30); g.fillText(sub, W / 2, M + P + 146); g.font = F(26); g.fillStyle = "#9aa5ad"; g.fillText(mark, W / 2, M + P + 206); return c;
}
/** 返回 "ok"、"no"（自己取消了）或 "file"（存成了文件） */
export async function keep(u, title, sub) {
  const c = await card(u, title, sub), name = "misaki-" + Date.now().toString(36) + ".jpg", N = window.WXNative;
  if (N && N.share) return N.share(c.toDataURL("image/jpeg", 0.9).split(",")[1], name);
  const b = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9)), f = new File([b], name, { type: "image/jpeg" });
  if (navigator.canShare && navigator.canShare({ files: [f] }) && matchMedia("(pointer: coarse)").matches) try { await navigator.share({ files: [f] }); return "ok"; } catch (e) { if (e.name === "AbortError") return "no"; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); return "file";
}
