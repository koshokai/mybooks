// 客人的来去：今天来谁、去哪儿、走了以后留下什么。只有逻辑和存档，界面在 guests-ui.js
import { G, GUESTS, ARCS, DRIFT } from "./guests-data.js";
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const gs = (S) => { const g = (S.g ||= {}); for (const [k, v] of [["seen", {}], ["arc", {}], ["mail", []], ["due", []], ["nick", {}], ["keep", []], ["kinds", []], ["sea", 0]]) if (g[k] === undefined) g[k] = v; return g; };
/** 今天能带他去的地方：厅开着，住客也在 */
export const opts = (K, g) => (g.opts || []).filter((o) => { if (!o.f) return true; const f = K.friend(o.f); return !!f && K.isOpen(f.h); });
const okay = (K, g) => { const o = (h) => K.isOpen(h); if (g.k === "mood") return opts(K, g).length >= 2; if (g.hs) return g.hs.every(o); if (g.h && !o(g.h)) return !!(g.alt && o(g.alt[0])); return true; };
const make = (K, g, at) => { const alt = g.h && !K.isOpen(g.h) && g.alt, e = { t: "g", id: g.id, done: 0, ok: 0 }; if (g.hs) { e.h = pick(g.hs); e.at = at || pick(g.hs); } else if (g.h) { e.h = alt ? alt[0] : g.h; if (alt) e.sp = alt[1]; e.at = g.k === "find" || g.k === "shot" ? at || e.h : e.h; } else e.at = at || pick(K.halls).id; return e; };
/** 一天来几位、各为了什么：昨天刚有过的先歇一歇，走动的事一天最多两件 */
export function plan(K, quiz, wish) {
  const S = K.S, s = gs(S), D = S.day, L = [], kinds = []; let at = S.hall;
  const add = (g) => { const e = make(K, g, Math.random() < 0.6 ? at : null); L.push(e); kinds.push(g.k); at = e.h || e.at; };
  if (D === 1) { add(G.f_dream); L.push({ t: "wish", i: 3, done: 0, ok: 0 }); add(G.m_rain); s.kinds = ["find", "wish", "mood"]; return L; }
  const due = ARCS.filter((a) => { const q = s.arc[a.id]; return D >= a.d && (!q ? true : q.n < a.eps.length && D >= q.next) && okay(K, G[a.id + ((q ? q.n : 0) + 1)]); }).sort((a, b) => (s.arc[a.id] ? s.arc[a.id].next : a.d) - (s.arc[b.id] ? s.arc[b.id].next : b.d));
  for (const a of due.slice(0, due.length > 2 ? 2 : 1)) add(G[a.id + ((s.arc[a.id] ? s.arc[a.id].n : 0) + 1)]);
  const want = D === 2 ? 4 : D < 5 ? 4 : 5, walk = (k) => ["find", "shot", "lost", "wish"].includes(k), pool = ["mood", "find", "shot", "lost", "like", "name", "talk", "wish", "quiz"].map((k) => ({ k, w: Math.random() + (k === "mood" ? 0.9 : k === "talk" || k === "like" ? 0.25 : k === "quiz" ? -0.15 : 0) - (s.kinds.includes(k) && k !== "mood" ? 0.55 : 0) })).sort((a, b) => b.w - a.w);
  for (const { k } of pool) { if (L.length >= want) break; if (kinds.includes(k) || (walk(k) && kinds.filter(walk).length >= 2)) continue;
    if (k === "quiz" || k === "wish") { const e = k === "quiz" ? quiz() : wish(); if (e) { L.push(e); kinds.push(k); } continue; }
    let C = GUESTS.filter((g) => !g.arc && g.k === k && okay(K, g)); if (!C.length) continue; const lo = Math.min(...C.map((g) => s.seen[g.id] || 0)); C = lo ? C.sort((a, b) => s.seen[a.id] - s.seen[b.id]).slice(0, Math.max(1, C.length >> 1)) : C.filter((g) => !s.seen[g.id]); if (k === "name") C = C.filter((g) => !s.nick[g.sp]); if (C.length) add(pick(C)); }
  s.kinds = kinds; /* 老朋友放在中间，先来的那位最好就在眼前 */ const i = L.findIndex((e) => (e.at || "") === S.hall); if (i > 0) L.unshift(L.splice(i, 1)[0]); return L;
}
/** 他现在在哪儿、说什么：{last} 换成上回带他去看的那位 */
export function look(K, e) { const g = G[e.id], s = gs(K.S), a = g.arc && s.arc[g.arc], last = (a && a.last) || "圆圆", say = (x) => (typeof x === "string" ? x.replaceAll("{last}", last) : x); return { ...g, q: say(g.q), a: g.a && g.a.map(say), sp: e.sp || g.sp, h: e.go ? e.h || e.at : e.at, to: e.h }; }
/** 接住了：记下来，该寄信的寄信，熟客往下走一段。返回要不要留下纪念 */
export function settle(K, e, last) {
  const S = K.S, s = gs(S), g = G[e.id]; e.done = 1; e.ok = 1; s.seen[g.id] = S.day; s.n = (s.n || 0) + 1; if (g.mail) s.due.push({ d: S.day + 2 + Math.floor(Math.random() * 2), id: g.id }); let keep = null;
  if (g.arc) { const a = ARCS.find((q) => q.id === g.arc), q = (s.arc[a.id] ||= { n: 0, next: 0 }); q.n = Math.max(q.n, g.ep + 1); q.next = S.day + (a.gap[g.ep] || 3); if (last) q.last = last; if (q.n >= a.eps.length && !s.keep.includes(a.id)) { s.keep.push(a.id); keep = a.keep; } }
  K.save(); return keep;
}
/** 晚安页上的几句：今天来过的人 */
export const byes = (S) => S.enc.filter((e) => e.t === "g" && e.done && G[e.id] && G[e.id].bye).map((e) => G[e.id].bye);
/** 过了一夜：到日子的信放进信箱，一天最多一封；写过漂流瓶的，海会还一样东西 */
export function dawn(K) { const S = K.S, s = gs(S), i = s.due.findIndex((m) => m.d <= S.day); if (i >= 0) { const m = s.due.splice(i, 1)[0]; s.mail.push({ d: S.day, id: m.id, r: 0 }); } if (s.sea) { s.sea = 0; const n = s.keep.filter((k) => k.startsWith("sea:")).length; if (n < DRIFT.length) { s.keep.push("sea:" + n); s.wash = n; } } }
export const unread = (S) => gs(S).mail.find((m) => !m.r) || null;
export const keeps = (S) => gs(S).keep.map((k) => { if (k.startsWith("sea:")) { const d = DRIFT[+k.slice(4)]; return { it: d[0], n: d[1], t: d[2] }; } const a = ARCS.find((q) => q.id === k); return a ? a.keep : null; }).filter(Boolean);
export const regulars = (S) => ARCS.map((a) => { const q = gs(S).arc[a.id]; return q && q.n ? { a, n: q.n, end: q.n >= a.eps.length, bye: a.eps[q.n - 1].bye } : null; }).filter(Boolean);
