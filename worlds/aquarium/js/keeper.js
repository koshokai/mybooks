// 存档与日子：谁在等你、今天照看什么、开门、说晚安、相处的记忆、离开的时间
import { HALLS, HALL, JOBS, QUIZ, WISH, TALK, CODEX, TITLES, SHOP, CRABN, DIARY, ACH } from "./content.js";
import { PLUGS, PLUG } from "./plug.js";
import { FRIENDS, NEAR, say } from "./friends.js";

const KEY = "wx.aquarium.keeper.v1";
const A = window.WXArcade || { getStardust: () => 0, addStardust: () => 0, unlock: () => false, on() {} };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), pick = (a) => a[Math.floor(Math.random() * a.length)];
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let uid = Date.now() % 1e6; export const nid = (p) => p + (uid++).toString(36);

function fresh() {
  const fish = (sp) => ({ id: nid("r"), sp, name: "", hunger: 40, happy: 90, born: 0, v: 0 });
  return {
    v: 1, created: Date.now(), last: Date.now(), day: 1, phase: "intro", rep: 0, coin: 80, visitors: 0, jobs: [], enc: [], open: null, seen: {}, diary: [], prev: [], frags: [["plate", 1], ["leather", 0]], told: {}, letter: 0,
    stat: { quiz: 0, jobs: 0, released: 0, five: 0, swaps: 0 }, dust: { d: "", n: 0 }, gift: "", set: { sound: true, music: true }, wall: "navy", own: { navy: 1 }, hall: "jelly",
    halls: {
      jelly: { flow: 0.5, food: 62, light: "deep", cycle: false, polyp: null, list: [["moon", 1.05], ["moon", 0.85], ["moon", 0.95], ["moon", 0.7], ["moon", 0.8], ["nettle", 0.85]].map(([sp, k]) => ({ id: nid("j"), sp, k })) },
      reef: { food: 58, salt: 35, ca: 430, blue: 0, frags: [], fish: ["clown", "clown", "bluetang", "yellowtang", "gramma", ...Array(12).fill("chromis")].map(fish) },
      tide: { food: 60, tide: 0.5, swaps: 0, crabs: [{ name: "阿搬", size: 1, shell: 0, shellSize: 1.05 }, { name: "石头", size: 0.8, shell: 1, shellSize: 0.85 }, { name: "慢慢", size: 1.15, shell: 2, shellSize: 1.2 }] },
      horse: { food: 60, pump: 1, grass: [], list: [{ c: 0 }, { c: 2, k: 0.9, preg: true }, { c: 1, k: 1.05 }, { c: 3, k: 0.85 }] },
      ocean: { food: 80, dirt: 0.5, photos: [] }, rescue: { n: 0, step: 0, food: 50, done: [] }, fresh: {}, ...Object.fromEntries(PLUGS.map((p) => [p.hall.id, JSON.parse(JSON.stringify(p.save || {}))])),
    },
  };
}
const merge = (d, s) => { for (const k in d) { if (s[k] === undefined) s[k] = d[k]; else if (d[k] && typeof d[k] === "object" && !Array.isArray(d[k]) && s[k] && typeof s[k] === "object") merge(d[k], s[k]); } return s; };

export class Keeper {
  constructor() { let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {} this.isNew = !s || s.v !== 1; this.S = this.isNew ? fresh() : merge(fresh(), s); this.holding = null; this.away = this.isNew ? null : this.catchUp(); if (!this.S.jobs.length && this.S.phase !== "open" && this.S.phase !== "closed") this.plan(); this.save(); }
  save() { this.S.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(this.S)); } catch (e) {} }
  reset() { this.S = fresh(); this.plan(); this.save(); }

  /* ---------------- 离开的时候，时间照样过，只是很温柔 ---------------- */
  drift(h) { const H = this.S.halls; if (this.S.own.auto) h *= 0.5; const dn = (o, k, r, lo) => { if (o[k] > lo) o[k] = Math.max(lo, o[k] - r * h); }; dn(H.jelly, "food", 2.4, 28); dn(H.reef, "food", 2.4, 28); dn(H.tide, "food", 1.8, 28); dn(H.horse, "food", 3, 28); H.ocean.dirt = Math.min(0.9, H.ocean.dirt + 0.012 * h); H.reef.salt = Math.min(36.6, H.reef.salt + 0.03 * h); H.reef.ca = Math.max(392, H.reef.ca - 0.8 * h); for (const p of PLUGS) p.drift && p.drift(H[p.hall.id], h); }
  catchUp() { const S = this.S, h = clamp((Date.now() - S.last) / 36e5, 0, 24 * 60); this.drift(Math.min(h, 72)); const r = { h, gift: 0 }; const k = dayKey(); if (S.gift && S.gift !== k) { r.gift = 30; S.coin += 30; if (S.frags.length < 8) { const f = pick(SHOP.reef.frags); S.frags.push([f[0], f[1]]); r.frag = f; } } S.gift = k; return r; }
  live(dt) { this.lt = (this.lt || 0) + dt; if (this.lt > 20) { this.drift(this.lt / 3600); this.lt = 0; this.save(); } }

  /* ---------------- 展厅 ---------------- */
  isOpen(id) { const h = HALL[id]; return !h.day && h.rep === undefined ? true : h.day ? this.S.day >= h.day : this.S.rep >= h.rep || !!this.S.told["un_" + id]; }
  /** 没正式开放的厅也能先进去看看；救助站要等第一只海龟送来 */
  canVisit(id) { return this.isOpen(id) || id !== "rescue"; }
  get halls() { return HALLS.filter((h) => this.isOpen(h.id)); }
  get title() { let t = TITLES[0]; for (const q of TITLES) if (this.S.rep >= q[0]) t = q; const i = TITLES.indexOf(t); return { n: t[1], next: TITLES[i + 1] || null, from: t[0] }; }

  /* ---------------- 有名字的住客：记得你来过几天，熟了才看得出小习惯 ---------------- */
  /** 某个厅里（不写就是全部）现在在的住客 */
  friends(h) { const S = this.S; return FRIENDS.filter((f) => (!h || f.h === h) && (!f.here || f.here(S))).map((f) => ({ ...f, key: say(f.key, S) || f.id, sp: say(f.sp, S), n: say(f.n, S), idle: say(f.idle, S), back: say(f.back, S), night: say(f.night, S) })); }
  friend(id) { return this.friends().find((f) => f.id === id) || null; }
  bond(f) { const S = this.S, b = (S.bond ||= {})[f.key], p = b ? b.p : 0, lv = NEAR.filter((n) => p >= n).length; return { p, lv, days: b ? S.day - b.d + 1 : 0, met: !!b, last: b ? b.t : 0, habits: (f.habits || []).slice(0, lv) }; }
  /** 看望或照看都会记住；同一天里各算一次。返回刚发现的小习惯 */
  visit(f, kind) { const S = this.S, B = (S.bond ||= {}), b = (B[f.key] ||= { d: S.day, p: 0, t: 0 }), k = "_" + kind; b.t = Date.now(); if (b[k] === S.day) return null; b[k] = S.day; const a = this.bond(f).lv; b.p++; const c = this.bond(f).lv, h = c > a ? f.habits[c - 1] : null; if (h) (S.learn ||= []).push([f.n, h]); this.save(); return h; }
  /** 现在最想见你的一位：先看今天的状态，再照顾到每个厅轮着来 */
  calling() {
    const S = this.S, now = Date.now(), morning = S.phase === "morning" || S.phase === "intro", C = (S.called ||= {}), n = (S.calls = (S.calls || 0) + 1), away = this.away ? this.away.h : 0; let best = null;
    for (const h of this.halls) { const F = this.friends(h.id), j = morning ? S.jobs.filter((q) => !q.done && q.k.startsWith(h.id + "."))[0] : null, d = j && JOBS[j.k], f = d ? F.find((q) => q.id === d.who) || null : F[n % (F.length || 1)] || null, last = Math.max(0, ...F.map((q) => this.bond(q).last)); if (!d && !f) continue;
      const v = (S.phase === "intro" ? (h.id === "jelly" ? 9 : 0) : 0) + (j ? 0.5 : 0) + this.hunger(h.id) * 0.8 + (last ? clamp((now - last) / 36e5 / 48, 0, 1) * 0.4 : 0.2) + Math.min(8, n - (C[h.id] || 0)) * 0.22; if (!best || v > best.v) best = { v, h: h.id, f, many: !f || /们$/.test(f.n), line: away >= 20 && f && this.bond(f).met ? `${f.back || f.idle}` : d ? d.call || d.t : f.idle || h.s }; }
    if (best) { C[best.h] = n; this.caller = best.f && best.f.id; } this.save(); return best;
  }
  hunger(id) { const H = this.S.halls, p = PLUG[id]; if (p) return p.care ? 1 - clamp(p.care(H[id])[0], 0, 100) / 100 : 0.4; if (id === "ocean") return H.ocean.dirt * 0.7; if (id === "rescue") return 0.6; if (id === "fresh") return 0.4; return 1 - H[id].food / 100; }
  /** 隔了一阵没来，每个厅里最想你的那位会先到玻璃边 */
  get missed() { return this.away && this.away.h >= 8 ? this.friends().filter((f) => this.isOpen(f.h) && this.bond(f).met).sort((a, b) => (b.id === this.caller) - (a.id === this.caller) || this.bond(b).p - this.bond(a).p).filter((f, i, L) => L.findIndex((q) => q.h === f.h) === i) : []; }

  /* ---------------- 今天照看什么 ---------------- */
  plan() {
    const S = this.S, d = S.day; let L;
    if (d === 1) L = ["jelly.flow", "jelly.feed", "reef.salt", "reef.feed", "tide.shell", "fresh.feed"];
    else {
      const pool = { jelly: ["jelly.feed", "jelly.bubble", "jelly.flow"], reef: ["reef.salt", "reef.check", "reef.feed", "reef.ca"], tide: ["tide.feed", "tide.clean", "tide.shell"], fresh: ["fresh.feed", "fresh.water"], horse: ["horse.feed", "horse.grass"], ocean: ["ocean.photo", "ocean.wipe", "ocean.net"] };
      for (const p of PLUGS) pool[p.hall.id] = p.pool(S.halls[p.hall.id], S);
      if (S.frags.length && d > 2) pool.reef.push("reef.plant"); if (S.halls.horse.grass.length > 8) pool.horse.pop(); L = [];
      for (const h of this.halls) { if (h.id === "rescue") { L.push("rescue." + ["net", "bath", "feed", "barn", "feed", "release"][S.halls.rescue.step]); continue; }
        if (h.id === "horse" && S.halls.horse.list.some((q) => q.preg) && !S.prev.includes("horse.feed") === false) { L.push("horse.birth"); continue; }
        const old = pool[h.id].filter((k) => !S.prev.includes(k)); L.push(pick(old.length ? old : pool[h.id])); }
      if (d === 2) L = ["rescue.net", PLUG.cold ? "cold.feed" : "jelly.bubble", ...(pool.polar ? [pick(pool.polar)] : []), "reef.check", "tide.feed", "fresh.water"]; const rest = this.halls.filter((h) => pool[h.id]); while (L.length < 5) { const k = pick(pool[pick(rest).id]); if (!L.includes(k)) L.push(k); }
      if (L.length > 7) { const y = S.prev.map((k) => k.split(".")[0]), w = (k) => (/^rescue/.test(k) ? -2 : !y.includes(k.split(".")[0]) ? -1 : /ocean|horse/.test(k) ? 0 : 1); L = shuffle(L).sort((a, b) => w(a) - w(b)).slice(0, 7); }
    }
    S.jobs = L.map((k) => ({ k, done: 0, p: 0 })); S.phase = S.phase === "intro" ? "intro" : "morning";
  }
  job(k) { return this.S.jobs.find((j) => j.k === k); }
  active(k) { const j = this.job(k); return j && !j.done && (this.S.phase === "morning" || this.S.phase === "intro") ? j : null; }
  get next() { const S = this.S; if (S.phase === "morning" || S.phase === "intro") { const L = S.jobs.filter((j) => !j.done); return (S.day === 2 && L.find((j) => j.k === "rescue.net")) || L.find((j) => j.k.split(".")[0] === S.hall) || L[0] || null; } return null; }
  get left() { return this.S.jobs.filter((j) => !j.done).length; }
  progress(k, p) { const j = this.active(k); if (j) j.p = Math.max(j.p, clamp(p, 0, 1)); return j; }
  finish(k) { const j = this.active(k); if (!j) return null; const S = this.S; j.done = 1; j.p = 1; const c = JOBS[k].coin; S.coin += c; S.stat.jobs++; for (const f of this.friends(k.split(".")[0])) this.visit(f, "care"); if (k === "jelly.feed") S.halls.jelly.food = 100; if (k === "tide.shell") { S.stat.swaps++; if (S.stat.swaps >= 5) this.ach("swap5"); } const p = PLUG[k.split(".")[0]]; if (p && p.done) p.done(k, S.halls[p.hall.id], S); if (k === "horse.birth") this.ach("birth"); if (k === "ocean.photo" && S.halls.ocean.photos.length >= 6) this.ach("photo6"); this.save(); return { coin: c }; }
  usedFrag() { const S = this.S, h = this.holding; if (!h) return; S.frags.splice(h.i, 1); this.holding = null; this.save(); }
  ach(id) { if (A.unlock("aquarium:keeper-" + id, ACH[id])) this.onAch && this.onAch(ACH[id]); }

  /* ---------------- 开馆 ---------------- */
  care() { const H = this.S.halls, v = [H.jelly.food, H.reef.food, H.tide.food, 100 - Math.abs(H.reef.salt - 35) * 25, H.reef.ca >= 405 ? 100 : 60]; if (this.isOpen("horse")) v.push(H.horse.food); if (this.isOpen("ocean")) v.push(100 - H.ocean.dirt * 90); for (const p of PLUGS) if (p.care && this.isOpen(p.hall.id)) v.push(...p.care(H[p.hall.id])); return clamp(v.reduce((a, b) => a + clamp(b, 0, 100), 0) / v.length, 0, 100); }
  openDoors() {
    const S = this.S; S.phase = "open"; S.stat.opened = (S.stat.opened || 0) + 1; const hs = this.halls.map((h) => h.id), used = (S.used ||= []); let q = QUIZ.map((x, i) => i).filter((i) => hs.includes(QUIZ[i].h) && !used.includes(i)); if (q.length < 3) { used.length = 0; q = QUIZ.map((x, i) => i).filter((i) => hs.includes(QUIZ[i].h)); }
    q = shuffle(q); const w = shuffle(WISH.map((x, i) => i).filter((i) => hs.includes(WISH[i].h) && !WISH[i].ok(S.halls[WISH[i].h]))), t = shuffle(TALK.map((x, i) => i).filter((i) => hs.includes(TALK[i].h) && !(S.talked ||= []).includes(i)));
    let L; if (S.day === 1) L = [{ t: "quiz", i: 0 }, { t: "wish", i: 3 }, { t: "quiz", i: 8 }]; else { L = [{ t: "quiz", i: q[0] }, { t: "quiz", i: q[1] }, { t: "wish", i: w[0] }]; if (t.length) L.push({ t: "talk", i: t[0] }); else L.push({ t: "quiz", i: q[2] }); L = shuffle(L.filter((e) => e.i !== undefined)); }
    for (const e of L) { if (e.t === "quiz" && !used.includes(e.i)) used.push(e.i); if (e.t === "talk") S.talked.push(e.i); } S.halls.reef.blue = 0; S.enc = L.map((e) => ({ ...e, done: 0, ok: 0 })); this.save();
  }
  enc(e) { return e.t === "quiz" ? QUIZ[e.i] : e.t === "wish" ? WISH[e.i] : TALK[e.i]; }
  get nextEnc() { return this.S.phase === "open" ? this.S.enc.find((e) => !e.done) || null : null; }
  answer(e, ok) { e.done = 1; e.ok = ok ? 1 : 0; const S = this.S; if (ok && e.t === "quiz") { S.stat.quiz++; if (S.stat.quiz >= 10) this.ach("quiz10"); } S.coin += ok ? 12 : 4; this.save(); return ok ? 12 : 4; }

  /* ---------------- 关灯，说晚安 ---------------- */
  close() {
    const S = this.S, care = this.care(), good = S.enc.filter((e) => e.ok).length, all = S.enc.length || 1; const star = clamp(Math.round((care / 100) * 2.6 + (Math.min(all, good + (S.own.guide ? 1 : 0)) / all) * 2.4), 1, 5), vis = Math.round((16 + Math.min(S.rep, 500) * 0.3 + this.halls.length * 4 + star * 3 + Math.random() * 6) * (S.own.poster ? 1.2 : 1)), coin = Math.round(vis * 0.9), rep = 6 + star * 2, r0 = S.rep;
    S.rep += rep; S.coin += coin; S.visitors += vis; if (star === 5) { S.stat.five++; this.ach("five"); } const k = dayKey(); if (S.dust.d !== k) S.dust = { d: k, n: 0 }; const dust = clamp(12 - S.dust.n, 0, 3 + star); if (dust) { A.addStardust(dust, "aquarium"); S.dust.n += dust; }
    const un = HALLS.filter((h) => (h.day && h.day === S.day + 1) || (h.rep && r0 < h.rep && S.rep >= h.rep)); const text = DIARY[S.day - 1] || this.auto(star, good); const page = { d: S.day, date: new Date().toLocaleDateString("zh-CN", { month: "long", day: "numeric" }), star, vis, t: text }; S.diary.push(page); if (S.diary.length > 60) S.diary.shift(); S.phase = "closed"; S.report = { star, vis, coin, rep, dust, care: Math.round(care), good, all, un: un.map((h) => h.id), t: text, nite: this.lull(), learn: (S.learn || []).slice(0, 2) }; S.learn = []; if (S.day === 1) this.ach("day1"); if (S.day === 7) this.ach("week"); if (typeof A.recordBest === "function") A.recordBest("aquarium", S.rep, "high"); this.save(); return S.report;
  }
  /** 睡前的一两句：谁吃得香，谁先睡着 */
  lull() { const S = this.S, L = [], fed = S.jobs.filter((j) => j.done && /feed|supper|hungry/.test(j.k)).map((j) => this.friend(JOBS[j.k].who)).filter(Boolean), F = this.friends().filter((f) => f.night && this.isOpen(f.h)); if (fed.length) { const f = pick(fed); L.push(`${f.n}今天吃得最香。`); } const rest = F.filter((f) => !fed.length || !L[0].startsWith(f.n)); if (rest.length) L.push(pick(rest).night + "。"); return L; }
  auto(star, good) { const S = this.S, H = S.halls, a = []; if (S.jobs.some((j) => j.k === "ocean.photo" && j.done)) a.push("今天在窗前等到了它。拍照的时候我忘了呼吸。"); if (S.jobs.some((j) => j.k === "rescue.release")) a.push("又送走一只海龟。池子空了，心里没有。"); if (S.jobs.some((j) => j.k === "horse.birth")) a.push("海马爸爸今天当了爸爸。小的比指甲盖还小，全都会游。"); if (S.jobs.some((j) => j.k === "tide.clean")) a.push("从潮池里捡出一小堆塑料。希望明天少一点。"); for (const p of PLUGS) if (p.diary && S.jobs.some((j) => j.done && j.k.startsWith(p.hall.id + "."))) a.push(...p.diary(S)); a.push("水声、灯光、脚步声。普通的一天，每个缸都好好的。", "关灯以后在水母厅多坐了十分钟，没有理由。", `今天来了 ${good} 个问得特别认真的客人。`, "盐度稳，水温稳，人也稳。"); void H; void star; const last = S.diary.slice(-6).map((d) => d.t); return a.find((t) => !last.includes(t)) || pick(a); }
  nextDay() {
    const S = this.S, H = S.halls, R = H.rescue; const rj = S.jobs.find((j) => j.k.startsWith("rescue.")); if (rj && rj.done) { R.step++; if (R.step > 5) { R.step = 0; R.n++; } }
    if (S.jobs.some((j) => j.k === "horse.birth" && j.done)) { for (const q of H.horse.list) q.preg = false; H.horse.due = S.day + 4; } if (H.horse.due && S.day >= H.horse.due && H.horse.list.length) { pick(H.horse.list).preg = true; H.horse.due = 0; }
    for (const j of H.jelly.list) if (j.k < 0.8) j.k = Math.min(0.85, j.k + 0.06); if (H.jelly.polyp) H.jelly.polyp.d++; const c = pick(H.tide.crabs); if (c.size < 1.2) c.size = +(c.size + 0.015).toFixed(3);
    H.jelly.food = Math.max(35, H.jelly.food - 34); H.reef.food = Math.max(35, H.reef.food - 30); H.tide.food = Math.max(35, H.tide.food - 26); H.horse.food = Math.max(35, H.horse.food - 34); H.ocean.dirt = Math.min(0.85, H.ocean.dirt + 0.14); H.reef.salt = clamp(H.reef.salt + 0.25, 33, 37); H.reef.ca = Math.max(395, H.reef.ca - 9); for (const f of H.reef.fish) f.hunger = 60; const dk = S.jobs.filter((j) => j.done).map((j) => j.k); for (const p of PLUGS) p.night && p.night(H[p.hall.id], S, dk);
    S.prev = S.jobs.map((j) => j.k); S.enc = []; S.report = null; S.day++; S.phase = "morning"; for (const h of HALLS) if (h.rep && S.rep >= h.rep) S.told["un_" + h.id] = 1; this.plan(); this.save();
  }
  /* ---------------- 图鉴与贝壳 ---------------- */
  see(id) { const S = this.S; if (S.seen[id]) return false; S.seen[id] = Date.now(); S.coin += 5; const n = Object.keys(S.seen).length; if (n >= 10) this.ach("codex10"); if (n >= CODEX.length) this.ach("codexAll"); this.save(); return true; }
  buy(h, it) { const S = this.S, H = S.halls[h]; if (S.coin < it.c) return "贝壳还不够，再攒两天"; if (h === "reef" && !it.fish) { if (S.frags.length >= 10) return "断枝放不下了，先种几株"; S.frags.push([it.k, it.v]); } else if (PLUG[h]) { const Q = SHOP[h]; if (Q.count(H) >= Q.max) return "这里住满了，再多就太挤"; Q.add(H, it, nid); } else { const L = H[h === "reef" ? "fish" : h === "tide" ? "crabs" : "list"]; if (L.length + (it.q || 1) > SHOP[h].max) return "这里住满了，再多就太挤"; if (h === "jelly") L.push({ id: nid("j"), sp: it.k, k: 0.8 + Math.random() * 0.2 }); if (h === "reef") for (let i = 0; i < (it.q || 1); i++) L.push({ id: nid("r"), sp: it.k, name: "", hunger: 30, happy: 90, born: 0, v: 0 }); if (h === "tide") { const z = pick([0.8, 0.9, 1.05]); L.push({ name: CRABN[L.length % CRABN.length], size: z, shell: Math.floor(Math.random() * 4), shellSize: z * 1.05 }); } if (h === "horse") L.push({ c: it.c0, k: 0.85 + Math.random() * 0.2 }); } S.coin -= it.c; this.save(); return null; }
  own(it) { const S = this.S; if (S.own[it.k]) return null; if (S.coin < it.c) return "贝壳还不够，再攒两天"; S.coin -= it.c; S.own[it.k] = 1; this.save(); return null; }
  /* 水螅体：真实 6 小时或照看两天后放出碟状幼体 */
  polyp() { const p = this.S.halls.jelly.polyp; if (!p) return null; const k = clamp(Math.max((Date.now() - p.t) / 216e5, p.d / 2), 0, 1); return { k, ready: k >= 1 }; }
  startPolyp() { this.S.halls.jelly.polyp = { t: Date.now(), d: 0 }; this.save(); }
  hatch() { const J = this.S.halls.jelly; if (J.list.length >= SHOP.jelly.max) return false; J.polyp = null; for (let i = 0; i < Math.min(2, SHOP.jelly.max - J.list.length); i++) J.list.push({ id: nid("j"), sp: "moon", k: 0.4 }); this.save(); return true; }
}
