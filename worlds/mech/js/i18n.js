/*
 * 三种语言：中文（原文）、日文、英文。原文就是词条的键；选语言、取词典都在 lang.js（页面最前面的普通脚本），这里只管查词和换字。
 * 日文词典：ja-base.js、ja.js（剧情）、ja-space.js（太空和新界面）、ja-school.js（入学）；英文同名：en-base.js、en.js、en-space.js、en-school.js。
 * t(s) 翻一句；deep(o) 翻整个数据表；html(s) 翻模板里的文字节点；page() 翻网页里写好的字；watch() 跟着页面自动翻。漏翻的句子记在 window.__miss（测试用）。
 * 词典没取到（网络太差）时按中文运行，不影响开局。
 */
const ML = (typeof window !== "undefined" && window.mechLang) || {}, PK = ML.packs || null;
export const LANG = PK ? ML.lang : "zh", JA = LANG === "ja", EN = LANG === "en";
export function setLang(l) { try { localStorage.setItem("wx.mech.lang", l); } catch {} try { parent !== window && parent.__mechShell && parent.__mechShell.lang(l); } catch {} const u = new URL(location.href); u.searchParams.set("lang", l); location.replace(u); }
const D = {}, P = [];
if (PK) { const { base, story, space, school, tale } = PK; Object.assign(D, base.default); for (const k in school.default) if (!(k in D) && !(k in story.default)) D[k] = school.default[k]; Object.assign(D, space.default, story.default, tale.default); /* 同一句以剧情文件为准，新故事（tale）排最后 */ P.push(...space.rules(t), ...base.rules(t, D), ...story.rules(t)); }
const HAN = /[\u4e00-\u9fff]/, KANA = /[\u3040-\u30ff]/, NUM = /\d+(?:\.\d+)?/g, SEP = /(\s*·\s*|\s*[：|]\s*|\u3000+|\s{2,}|\s*▸\s*|\s*「|」\s*)/, OUT = new Set(Object.values(D)), cache = new Map(); if (typeof window !== "undefined") window.__miss = new Set();
/** 英文版：拼句子时留下的全角标点换成半角的，再收拾多出来的空格 */
const WIDE = /[\u3001\u3002\u300c-\u300f\u3000\uff01-\uff5e]/, HALF = { "：": ": ", "「": " “", "」": "” ", "『": " “", "』": "” ", "（": " (", "）": ") ", "，": ", ", "。": ". ", "、": ", ", "；": "; ", "\u3000": "\u2003" };
const half = (s) => { if (!EN || !WIDE.test(s)) return s; const m = s.match(/^( *)([\s\S]*?)( *)$/), r = m[2].replace(/[\u3001\u3002\u300c-\u300f\u3000\uff01-\uff5e]/g, (c) => HALF[c] || String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/ {2,}/g, " ").replace(/ ?\u2003 ?/g, "\u2003").replace(/ ([,.:;!?)])/g, "$1"); return m[1] + (/\w/.test(r) ? r.trim() : r) + m[3]; };
/** 英文字母比汉字多，读得也快：按字数算时间的地方乘上它 */
export const PACE = EN ? 0.5 : 1;
export function t(s) {
  if (!PK || typeof s !== "string") return s; if (!HAN.test(s)) return half(s); let r = cache.get(s); if (r !== undefined) return r; const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), k = m[2]; r = D[k];
  if (r === undefined && !OUT.has(k)) for (const [re, to] of P) { if (re.test(k)) { const x = k.replace(re, to); if (x !== "null" && x !== k) { r = x; break; } } }
  if (r === undefined && !OUT.has(k)) r = loose(k);
  if (r === undefined) { r = k; if (!OUT.has(k)) window.__miss.add(k); } else { r = half(r); OUT.add(r); } r = m[1] + r + m[3]; cache.set(s, r); return r;
}
/** 整句没有：先把数字换成 # 再查，再按 · 、全角空格这些分隔号拆开，每一段都查得到才算 */
function loose(k) { const one = (s) => { if (!HAN.test(s) || KANA.test(s) || OUT.has(s)) return s; if (D[s] !== undefined) return D[s]; const v = s.match(NUM); if (v) { const r = D[s.replace(NUM, "#")]; if (r !== undefined) { let i = 0; return r.replace(/#/g, () => v[i++]); } } for (const [re, to] of P) if (re.test(s)) { const x = s.replace(re, to); if (x !== "null" && x !== s) return x; } const m = s.match(/^(.*[\u4e00-\u9fff])(\s*[\d×+−-][\d.%/\skms]*)$/); if (m && D[m[1]] !== undefined) return D[m[1]] + m[2]; }; const a = one(k); if (a !== undefined) return a; const L = k.split(SEP); if (L.length < 2) return; let out = ""; for (let i = 0; i < L.length; i++) { const q = i % 2 || !L[i] ? L[i] : one(L[i]); if (q === undefined) return; out += q; } return out; }
/** 已经翻好的句子（比如换过名字的台词）：记下来，不再当成漏翻 */
export const known = (s) => (OUT.add(s), s);
/** 整页自动翻：太空战场的文字都从这里过（英文版的地面也用它兜底）。改动在画面刷新之前就换好，看不到闪；已经有假名的不动 */
export function watch(root = document.body) {
  if (!PK) return; const fix = (n) => { const s = n.nodeValue; if (EN ? !HAN.test(s) && !WIDE.test(s) : !HAN.test(s) || KANA.test(s)) return; if (n.parentNode && n.parentNode.closest && n.parentNode.closest("#langs")) return; const r = t(s); if (r !== s) n.nodeValue = r; }, walk = (e) => { if (e.nodeType === 3) return fix(e); if (e.nodeType !== 1 || /^(SCRIPT|STYLE|CANVAS)$/.test(e.tagName)) return; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (!/SCRIPT|STYLE/.test(w.currentNode.parentNode.tagName)) fix(w.currentNode); };
  new MutationObserver((L) => { for (const m of L) if (m.type === "characterData") fix(m.target); else m.addedNodes.forEach(walk); }).observe(root, { childList: true, characterData: true, subtree: true }); walk(root);
}
export function deep(o) { if (!PK) return o; if (typeof o === "string") return t(o); if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) o[i] = deep(o[i]); return o; } if (o && typeof o === "object" && Object.getPrototypeOf(o) === Object.prototype) for (const k in o) o[k] = deep(o[k]); return o; }
export const html = (s) => (PK ? s.replace(/>([^<>]+)</g, (m, a) => (HAN.test(a) || (EN && WIDE.test(a)) ? `>${t(a)}<` : m)).replace(/(title|aria-label)="([^"]*)"/g, (m, a, b) => `${a}="${t(b)}"`) : s);
export function page() { if (!PK) return; document.documentElement.lang = LANG; document.title = t(document.title); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), L = []; while (w.nextNode()) if (!/SCRIPT|STYLE/.test(w.currentNode.parentNode.tagName) && !w.currentNode.parentNode.closest("#langs")) L.push(w.currentNode); for (const n of L) n.nodeValue = t(n.nodeValue); document.querySelectorAll("[title],[aria-label]").forEach((e) => { for (const a of ["title", "aria-label"]) if (e.hasAttribute(a)) e.setAttribute(a, t(e.getAttribute(a))); }); }
