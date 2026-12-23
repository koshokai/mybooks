/* 作品、展厅、特展、每日一画 */
import { DIMS } from "./dims.js";
import { DETAILS, EXTRA } from "./details.js";
const W = window, A = W.MET_ARTISTS, M = W.MET_META;
export const SHORT = { hall: "中庭", impression: "印象派之光", post: "星夜与色块", ukiyoe: "浮世绘", masters: "古典大师", nature: "自然与崇高", america: "新大陆", ink: "水墨", show: "特展厅", mine: "我的展厅" };
export const ROOMS = W.ROOMS.map((r) => ({ ...r, short: SHORT[r.id] || r.name })), RM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export const ARTS = W.MET_WORKS.map(([id, room, ak, cn, orig, date, medium, desc, star]) => { const m = M[id], a = A[ak]; return { id: "met" + id, met: id, title: cn, orig, artist: a[0], cn: a[1], life: a[2] || "", date, medium, desc, boosted: !!star, w: m[0], h: m[1], lqip: m[2], dims: DIMS[id] ? `${DIMS[id][0]} × ${DIMS[id][1]} 厘米` : "", place: "大都会艺术博物馆，纽约", type: "Painting", room, group: ak }; });
export const BY = Object.fromEntries(ARTS.map((a) => [a.id, a])), M2 = (n) => BY["met" + n], inRoom = (r) => ARTS.filter((a) => a.room === r);
const XL = new Set([437127, 437133, 437122, 436535, 436528, 437658, 45434, 55433, 437881, 437397, 437394, 436105, 436106, 435809, 10154, 11417, 11122, 39901, 435868]);
/** 图片地址：0 小图，1 展厅大图，2 近看原图 */
export const pic = (a, h = 1) => (a.met ? `img/${a.met}${h === 0 ? "_s" : h === 2 && XL.has(+a.met) ? "_x" : ""}.webp` : `https://www.artic.edu/iiif/2/${a.img}/full/${h === 0 ? 400 : h === 2 ? 1686 : 843},/0/default.jpg`);
export const details = (a) => (a.met && DETAILS[a.met]) || [], extraNote = (a) => (a.met && EXTRA[a.met]) || "";
export const dayN = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);
const POOL = ARTS.filter((a) => a.boosted && a.w / a.h < 2.2 && a.room !== "ukiyoe" && a.room !== "ink");
export const daily = (n = dayN()) => POOL[(n * 23) % POOL.length];
const S = (id, name, en, wall, ink, ids, intro) => ({ id, name, en, wall, ink, ids: ids.filter((i) => M2(i)), intro });
export const SHOWS = [
  S("blue", "蓝", "Blue", "#2c3e55", "#eef1f4", [45434, 437881, 437133, 436947, 437135, 437853, 36490], "北斋的浪用了从欧洲传来的普鲁士蓝，维米尔的窗边用了青金石磨成的群青。蓝，常常是画家调色盘上最讲究的一格。"),
  S("japan", "日本来的风", "Japonisme", "#8a8f7c", "#f6f3ea", [45434, 55433, 53681, 437127, 436528, 436965], "十九世纪后半，浮世绘成箱运到巴黎。莫奈照着它在园子里架桥，梵高临过广重的雨。看看这些画之间隔着海的对话。"),
  S("window", "窗边的光", "By the Window", "#6e6a5c", "#f5efe0", [437881, 437878, 437879, 437880, 10425, 10388], "不点灯的年代，窗就是一天的钟。光从一侧进来，照亮一只水罐、一封信、一个走神的人。"),
  S("water", "水的画法", "Painting Water", "#3f5a5c", "#eaf3f1", [437135, 45434, 44918, 437430, 11122, 437853, 436947], "水没有形状，也没有自己的颜色。有人用一笔一笔的碎光拼它，有人只用几根线就让它立起来。"),
  S("snow", "雪与雨", "Snow and Rain", "#5b6673", "#eef2f6", [56915, 36521, 55433, 57054, 437122, 11050], "留白可以是雪，斜线可以是雨。天气一变，熟悉的地方就成了另一处风景。"),
  S("table", "桌上的风景", "On the Table", "#7a6a55", "#f7efe2", [435882, 437112, 438012, 436524, 436534, 11737, 435868], "几朵花，几只苹果，一块切开的蛋糕。静物不会走，画家可以看上一整天，再看一整天。"),
  S("animal", "画里的动物", "Animals", "#6b5a45", "#f6eee0", [435702, 39901, 438822, 39540, 39936, 41491, 438435], "被拴住的马，站在石上的鹰，雨后的竹禽。画动物的人，先要学会等它安静下来。"),
  S("night", "天黑以后", "After Dark", "#2b2f3c", "#ece6d8", [438417, 37093, 437654, 56915, 57054, 435683], "月亮、花火、煤气灯，还有落在夜里的雪。画夜晚，其实是在画那一点点亮。"),
  S("gaze", "注视", "The Gaze", "#5a3432", "#f6ebe2", [437397, 437869, 12127, 436819, 435876, 436532, 459106, 437394], "几百年前，这些人看着画家；现在，他们看着你。先别读说明，和其中一位对看十秒。"),
  S("mountain", "走进山里", "Into the Mountains", "#556052", "#f1f1e8", [10154, 10158, 10481, 39915, 435877, 36490, 45773], "有人把山画成天堂，有人把山拆成色块，也有人在一卷纸上走上一整天。"),
  S("family", "一家人", "Family", "#80695f", "#f8f0e8", [10425, 438815, 436965, 437984, 459123, 438435], "母亲低头缝着衣服，孩子不肯坐好。最日常的一刻，被留了一百多年。"),
];
export const showOf = (n = dayN()) => SHOWS[Math.floor((n + 3) / 7) % SHOWS.length];
/* ---------- 颜色漫游 ---------- */
export const HUES = [["赤", 5, "#b8443a"], ["橙", 30, "#cf7a35"], ["黄", 50, "#d8b44a"], ["绿", 110, "#6b8a4e"], ["青", 175, "#4e9088"], ["蓝", 215, "#3f689f"], ["紫", 280, "#7c5a94"], ["灰", -1, "#8f8b84"]];
const palC = new Map();
const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n, l = (x + n) / 2; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), h = x === r ? ((g - b) / d) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, s, l]; };
export async function palette(a) { if (palC.has(a.id)) return palC.get(a.id); const im = new Image(); if (!a.met) im.crossOrigin = "anonymous"; im.src = pic(a, 0); try { await im.decode(); } catch { return null; } const c = document.createElement("canvas"); c.width = c.height = 36; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, 36, 36); let d; try { d = x.getImageData(0, 0, 36, 36).data; } catch { return null; } const B = new Map(), hues = HUES.map(() => 0); let gray = 0; const N = 1296; for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 5) * 64 + (d[i + 1] >> 5) * 8 + (d[i + 2] >> 5), q = B.get(k) || [0, 0, 0, 0]; q[0] += d[i]; q[1] += d[i + 1]; q[2] += d[i + 2]; q[3]++; B.set(k, q); const [h, s, l] = hsl(d[i], d[i + 1], d[i + 2]); if (s < 0.16 || l < 0.12 || l > 0.94) { gray++; continue; } HUES.forEach(([, H], j) => { if (H < 0) return; const dd = Math.abs(((h - H + 540) % 360) - 180); if (dd < 30) hues[j] += (1 - dd / 30) * Math.min(1, s * 2); }); }
  const cs = [...B.values()].sort((p, q) => q[3] - p[3]).map((q) => [q[0] / q[3], q[1] / q[3], q[2] / q[3]]), pick = []; for (const c2 of cs) { if (pick.every((p) => Math.hypot(p[0] - c2[0], p[1] - c2[1], p[2] - c2[2]) > 46)) pick.push(c2); if (pick.length === 5) break; } const hex = (q) => "#" + q.map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""); hues[7] = gray / N; const o = { colors: pick.map(hex), hues: hues.map((v, i) => (i < 7 ? v / N : v)) }; palC.set(a.id, o); return o; }
/* ---------- 芝加哥艺术博物馆的公有领域作品（能连上网才有） ---------- */
const API = "https://api.artic.edu/api/v1", WK = 7 * 864e5;
const fix = (a, room) => ({ ...a, cn: a.cn || (room.artists.find((q) => (a.artist || "").includes(q.match || q.q)) || {}).cn || a.artist, orig: a.orig || a.title, place: "芝加哥艺术博物馆", room: room.id });
export const link = (a) => (a.met ? `https://www.metmuseum.org/art/collection/search/${a.met}` : `https://www.artic.edu/artworks/${a.id}`);
export async function far(room) { const key = "og.v1." + room.id; try { const c = JSON.parse(localStorage.getItem(key) || "null"); if (c && c.items && c.items.length && Date.now() - c.t < WK) return c.items.map((a) => fix(a, room)); } catch {}
  const out = []; for (const a of room.artists || []) { const c = new AbortController(), tm = setTimeout(() => c.abort(), 9000); try { const r = await fetch(`${API}/artworks/search?q=${encodeURIComponent(a.q)}&query[term][is_public_domain]=true&limit=30&fields=id,title,artist_title,date_display,medium_display,image_id,is_public_domain,artwork_type_title,thumbnail,dimensions`, { signal: c.signal }); if (!r.ok) throw 0; const J = await r.json(); let n = 0; for (const d of J.data || []) { if (!d.image_id || !d.is_public_domain || !(d.artist_title || "").includes(a.match)) continue; if (room.types && !room.types.includes(d.artwork_type_title)) continue; const t = d.thumbnail || {}; if (!t.width || t.width / t.height > 3 || t.height / t.width > 3) continue; out.push({ id: d.id, title: d.title, orig: d.title, artist: d.artist_title, cn: a.cn || d.artist_title, date: d.date_display || "", medium: d.medium_display || "", dims: "", desc: "", w: t.width, h: t.height, place: "芝加哥艺术博物馆", type: d.artwork_type_title, room: room.id, img: d.image_id, lqip: t.lqip || "" }); if (++n >= 5) break; } } catch { if (!out.length) { clearTimeout(tm); return null; } } clearTimeout(tm); }
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), items: out })); } catch {} return out; }
