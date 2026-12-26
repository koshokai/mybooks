/* 日语版、英语版。原文（中文）就是词条的键，译文在 ../lang/ja.js、../lang/en.js；键里的 {0} {1} 是空位。
   页面上的字不用一处处改代码：watch() 盯着整个页面，新出现的中文在画到屏幕上之前就换好。画布上的字用 t()。
   漏翻的句子记在 window.__miss 里，测试时看 */
export const LANG = window.__pickLang ? window.__pickLang() : "zh", ZH = LANG === "zh";
const KEY = "wx.aquarium.lang", HAN = LANG === "en" ? /[\u4e00-\u9fff、，。「」：（）！？]/ : /[\u4e00-\u9fff]/, SP = LANG === "en" ? " " : "", miss = (window.__miss = new Set()); let D = {}, R = []; const OUT = new Set(), cache = new Map(), done = new WeakMap();
export function setLang(l) { try { localStorage.setItem(KEY, l); } catch (e) {} const u = new URL(location.href); u.searchParams.delete("lang"); location.replace(u); }
/* 有空位的词条变成正则，字多的排在前面先试 */
function setup(d) { D = d; const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); for (const k in d) { OUT.add(d[k]); if (!/\{\w+\}/.test(k)) continue; const p = k.split(/\{(\w+)\}/), id = []; let re = "", lit = "", n = 0; p.forEach((s, i) => { if (i % 2) { id.push(s); re += "([\\s\\S]*?)"; } else { re += esc(s); n += s.length; if (s.length > lit.length) lit = s; } }); R.push({ re: new RegExp("^" + re + "$"), lit, n, id, to: d[k] }); } R.sort((a, b) => b.n - a.n); }
/* 一句话：整句 → 带空位的句子 → 按标点拆开，一段一段尽量长地去配。译不出来返回 null */
function one(k, dp) { if (!HAN.test(k)) return k; if (Object.hasOwn(D, k)) return D[k]; if (OUT.has(k)) return k; if (dp > 4) return null;
  for (const r of R) { if (k.length < r.n || !k.includes(r.lit)) continue; const m = k.match(r.re); if (!m) continue; const v = {}; let ok = true; r.id.forEach((i, j) => { const g = part(m[j + 1], dp + 1); if (g === null) ok = false; v[i] = g; }); if (ok) return r.to.replace(/\{(\w+)\}/g, (_, i) => v[i]); }
  return null; }
const keep = (s, f) => { const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), r = m[2] ? f(m[2]) : ""; return r === null ? null : m[1] + r + m[3]; };
const AND = { ja: { "和": "と", "或": "か", "跟": "と" }, en: { "和": " and ", "或": " or ", "跟": " and " } }[LANG] || {}, PU = /([。！？\n·，、「」（）：])/, near = (a, b) => (a && SP && !/[\s“(]$/.test(a) && !/^[\s,.!?”):;]/.test(b) ? SP : "");
/* 「甲或乙」「甲、乙和丙」：每一头都是词条才算 */
function pair(k, dp) { for (const w in AND) for (let i = k.indexOf(w); i > 0; i = k.indexOf(w, i + 1)) { const a = one(k.slice(0, i), 5), b = a !== null && k.length > i + 1 ? part(k.slice(i + 1), Math.max(dp, 4)) : null; if (b !== null) return a + AND[w] + b; } return null; }
function part(s, dp) { return keep(s, (k) => { if (!HZ.test(k)) return punct(k).trim() === "" ? "" : punct(k).replace(/ {2,}/g, " "); let r = one(k, dp); if (r !== null) return r; const L = k.split(PU).filter(Boolean); if (L.length > 1) { let out = "", i = 0; for (; i < L.length;) { let hit = null, j = Math.min(L.length, i + 24); for (; j > i; j--) { if (i === 0 && j === L.length) continue; hit = keep(L.slice(i, j).join(""), (q) => one(q, dp + 1)); if (hit !== null) break; } if (hit === null) { if (PU.test(L[i])) { hit = L[i] === "\n" ? "\n" : punct(L[i]); j = i + 1; } else if ((hit = pair(L[i].trim(), dp)) !== null) j = i + 1; else return null; } else if (j === i + 1 && PU.test(L[i])) hit = L[i] === "\n" ? "\n" : punct(L[i]); out += near(out, hit) + hit; i = j; } return out; } return pair(k, dp); }); }
const HZ = /[\u4e00-\u9fff]/, EN = { "。": ". ", "！": "! ", "？": "? ", "，": ", ", "、": ", ", "「": " “", "」": "” ", "（": " (", "）": ") ", "：": ": " }, punct = (s) => (LANG === "en" ? s.replace(/[。！？，、「」（）：]/g, (c) => EN[c]) : s);
export function t(s) { if (ZH || typeof s !== "string" || !HAN.test(s)) return s; let r = cache.get(s); if (r !== undefined) return r; r = part(s, 0); if (r === null) { r = s; miss.add(s.trim()); } else { r = r.replace(/ {2,}/g, " "); OUT.add(r.trim()); } if (cache.size > 4000) cache.clear(); cache.set(s, r); return r; }
const AT = ["aria-label", "placeholder", "title", "alt"];
/* 英语：句子里夹着链接的时候，两边留出空格 */ const gap = (n, r) => { if (!SP || !n.parentElement || !/^(P|SPAN)$/.test(n.parentElement.tagName)) return r; if (n.previousSibling) r = r.replace(/^\s+(?=[.,;!?])/, ""); const a = n.previousSibling, b = n.nextSibling; return (a && a.nodeType === 1 && /^[\w“]/.test(r) ? " " : "") + r + (b && b.nodeType === 1 && /[\w,;.”]$/.test(r) ? " " : ""); };
function fix(n) { const s = n.nodeValue; if (done.get(n) === s || !HAN.test(s)) return; const p = n.parentElement; if (!p || p.closest("[translate=no],script,style")) return; const r = gap(n, t(s)); done.set(n, r); if (r !== s) n.nodeValue = r; }
function attrs(e) { for (const a of AT) if (e.hasAttribute(a)) { const s = e.getAttribute(a), r = t(s); if (r !== s) e.setAttribute(a, r); } }
function walk(e) { if (e.nodeType === 3) return fix(e); if (e.nodeType !== 1) return; attrs(e); e.querySelectorAll("[aria-label],[placeholder],[title],[alt]").forEach(attrs); const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), L = []; while (w.nextNode()) L.push(w.currentNode); L.forEach(fix); }
function watch() { document.title = t(document.title); new MutationObserver((L) => { for (const m of L) if (m.type === "characterData") fix(m.target); else if (m.type === "attributes") attrs(m.target); else m.addedNodes.forEach(walk); }).observe(document.body, { childList: true, characterData: true, attributes: true, attributeFilter: AT, subtree: true }); walk(document.body); }
export const ready = ZH ? Promise.resolve() : (LANG === "ja" ? import("../lang/ja.js") : import("../lang/en.js")).then((m) => { setup(m.default); watch(); }).catch((e) => console.warn("译文没载进来", e)).then(() => document.documentElement.classList.remove("tr"));
/** 地图上每个厅的单字图标：日语换成日本汉字，英语用厅名的首字母 */
const JK = { 鱼: "魚", 鲸: "鯨", 鲎: "古", 虾: "蟹", 马: "馬", 极: "極" }; export const mark = (h) => (ZH ? h.k : LANG === "ja" ? JK[h.k] || h.k : t(h.n)[0]);
/** 下面那条窄窄的厅名、地图上的厅名：日语省掉「の部屋」。极地厅那排小标签也用短名 */
const SHORT = { 北极熊: "クマ", 北极狐: "キツネ", 礁洞与沙地: "岩穴", 雨林大河厅: "大河" }; export const brief = (n) => (LANG === "ja" ? SHORT[n] || t(n).replace(/の部屋$/, "") : t(n));
/** 三个字样的切换按钮：标题页和菜单里都用 */
export const picker = () => `<span class="lang" translate="no">${[["zh", "中文"], ["ja", "日本語"], ["en", "English"]].map(([k, n]) => `<button type="button" data-l="${k}"${k === LANG ? ' class="on" aria-current="true"' : ""}>${n}</button>`).join("")}</span>`;
document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".lang [data-l]"); if (!b) return; e.preventDefault(); e.stopPropagation(); if (b.dataset.l !== LANG) { dispatchEvent(new Event("pagehide")); setLang(b.dataset.l); } }, true);
