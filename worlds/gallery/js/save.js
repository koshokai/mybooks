/* 进度只存在本机。收藏沿用旧版的 og.v1.fav，旧用户的收藏会直接出现 */
const K = "wx.gallery.v2", get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const D = { seen: {}, found: {}, slow: {}, stubs: {}, game: { daily: {}, room: {} }, mine: { ids: null, light: "day", wall: "sage", floor: "oak", frames: {}, name: "我的展厅" }, set: { snd: true, voice: false }, tip: {} };
const d = get(K, {}); export const S = { ...D, ...d, game: { ...D.game, ...d.game }, mine: { ...D.mine, ...d.mine }, set: { ...D.set, ...d.set }, tip: { ...d.tip } };
export let fav = get("og.v1.fav", []) || [];
let tm = 0; export const save = () => { clearTimeout(tm); tm = setTimeout(() => put(K, S), 120); }; addEventListener("pagehide", () => put(K, S));
export const isFav = (a) => fav.some((f) => f.id === a.id);
export function toggleFav(a) { const on = !isFav(a); if (on) { const { tA, tB, ...o } = a; fav.unshift(o); } else fav = fav.filter((f) => f.id !== a.id); put("og.v1.fav", fav); return on; }
/* ---------- 眼力与称号 ---------- */
export const RANKS = [[0, "访客"], [30, "常客"], [90, "爱好者"], [180, "收藏人"], [320, "馆长"]];
export const points = () => Object.keys(S.seen).length + Object.values(S.found).reduce((n, v) => n + v.length * 2, 0) + Object.keys(S.slow).length * 3 + Object.keys(S.stubs).length * 2;
export function rank(p = points()) { let i = 0; RANKS.forEach(([n], j) => p >= n && (i = j)); const nx = RANKS[i + 1]; return { i, name: RANKS[i][1], p, next: nx ? nx[1] : "", need: nx ? nx[0] - p : 0, k: nx ? (p - RANKS[i][0]) / (nx[0] - RANKS[i][0]) : 1 }; }
export function streak(n) { let k = 0; while (S.stubs[n - k]) k++; return k; }
export const dust = (n) => { try { window.WXArcade?.addStardust(n, "gallery"); } catch {} };
