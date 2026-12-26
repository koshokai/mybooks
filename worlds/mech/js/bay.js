/*
 * 机库：一层一层往里走。没有任何付费内容，全部靠出击获得
 * 首层：机体站在中间，两边六个部位，下面是背包 / 改装 / 弹种与模块 / 补给站
 * 部位 → 同部位的全部装备 → 单件（装上、强化、继承、升阶、重铸、上锁、分解）；镜头跟着部位走
 */
import * as G from "./gear.js";
import { look, thumb } from "./arms.js";
import { ICO as SVG } from "./icons.js";
import { SIG, sigsOf, sigText, LVN, WAKE } from "./boss.js";
import { nodeOf, progress } from "./campaign.js";
import { t as tr } from "./i18n.js";

const css = document.createElement("link"); css.rel = "stylesheet"; css.href = new URL("../css/bay.css", import.meta.url).href; document.head.append(css);
const el = (h) => { const d = document.createElement("div"); d.innerHTML = h.trim(); return d.firstElementChild; }, sv = (k) => `<svg class="si" viewBox="0 0 24 24" aria-hidden="true"><path d="${SVG[k]}"/></svg>`, X = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>', BK = '<svg viewBox="0 0 24 24"><path d="M14 5l-7 7 7 7"/></svg>';
const val = (k, v, e = 0) => (k === "def" ? "−" : "+") + (v * (1 + e * 0.08)).toFixed(k === "reg" ? 2 : 1) + "%";
const ICO = { gold: '<svg class="ic g" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 9.5q4-3 8 0M8 13q4-3 8 0M8 16.5q4-3 8 0"/></svg>', parts: '<svg class="ic p" viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><circle cx="12" cy="12" r="3.4"/></svg>', sl: '<svg class="ic l" viewBox="0 0 24 24"><path d="M13 2l6 8-7 12-6-10z"/><path d="M6 12l13-2"/></svg>', se: '<svg class="ic e" viewBox="0 0 24 24"><path d="M12 2l7 9-7 11-7-11z"/><path d="M5 11h14M12 2v20"/></svg>' };
export const MAT = { parts: "零件", sl: "传奇碎片", se: "神级碎片" };
const cost = (c) => Object.entries(c).filter(([, n]) => n).map(([k, n]) => `${ICO[k]}${n}`).join(" ");
/** 首层左右两列的部位 */
const LEFT = ["gun", "blade", "pod"], RIGHT = ["core", "armor", "drive"];

export function createBay({ renderer, sfx, onChange, onView, onHunt, toast }) {
  let root = null, path = [], done = null, filt = "", rar = 0, picks = [], fr = 2, fs = "blade", sure = "", group = "导弹", lastK = "";
  const top = () => path[path.length - 1] || { p: "home" }, mats = () => ({ gold: G.gold(), ...G.mats() }), can = (c) => { const m = mats(); return Object.entries(c).every(([k, n]) => m[k] >= n); };
  const wallet = () => Object.entries(mats()).map(([k, n]) => `<span>${ICO[k]}<b>${n}</b></span>`).join("");
  const img = (it) => `<img src="${thumb(renderer, it)}" alt="">`;
  /** 名字：觉醒过的专属带上等级 */
  const nm = (it) => tr(G.itemName(it)) + (it.x && it.w > 1 ? " " + LVN[it.w] : "");
  /** 首领专属：在哪里、还差几次必掉 */
  const spot = (id) => { const n = nodeOf(SIG[id].at); return n ? `${n.code} ${tr(n.title)}` : ""; }, need = (id) => { const n = G.sigNeed(id); return tr(!G.sigGot(id) ? "第一次打倒必掉" : n > 2 ? "最多三次必掉一件" : n > 1 ? "再打两次必掉" : "下一次必掉"); };
  const sgBtn = (id) => { const q = SIG[id], n = G.sigGot(id); return `<button class="sgb${n ? "" : " off"}" data-sg="${id}">${img({ s: q.s, r: 2, x: id })}<span><b>${tr(q.name)}${n ? `<em>${tr("有过")} ×${n}</em>` : ""}</b><small>${tr(q.tr)} · ${tr(q.foe)}</small><small>${need(id)}</small></span></button>`; };
  /** 装备格子：图、名字、战力，比身上的强就标出来 */
  const cell = (it, o = {}) => { const eq = G.equipped(it.s), on = eq && eq.id === it.id, h = on ? null : G.heir(it), p = h ? h.p : G.power(it), up = !on && p > G.power(eq); return `<button class="gi ${G.cls(it)}${o.on ? " on" : ""}" data-i="${it.id}">${img(it)}<b>${nm(it)}</b><i>${G.power(it)}</i>${it.e ? `<em>+${it.e}</em>` : ""}${on ? `<u class="eq">${tr("已装")}</u>` : up ? '<u aria-label="↑">▲</u>' : ""}${it.k ? "<s>◆</s>" : ""}</button>`; };
  const slotBtn = (id) => { const s = G.slot(id), it = G.equipped(id), n = G.bag().filter((x) => x.s === id).length, b = G.better(id); return `<button class="slot ${it ? G.cls(it) : "no"}" data-s="${id}">${it ? img(it) : sv(id)}<span><small>${tr(s.name)}${n ? ` · ${n}` : ""}</small><b>${it ? nm(it) + (it.e ? ` +${it.e}` : "") : tr("空")}</b><i>${it ? tr("战力") + " " + G.power(it) : tr("出击就有掉落")}</i></span>${b ? `<u>▲</u>` : ""}</button>`; };
  const menu = (k, n, d, dot) => `<button data-go="${k}">${sv(k === "fit" ? "mod" : k)}<span><b>${tr(n)}</b><small>${d}</small></span>${dot ? "<u></u>" : ""}</button>`;
  const V = {
    home() {
      const B = G.bag().length, F = G.fitted(), any = G.SLOTS.some((s) => G.better(s.id)), gd = G.gold(), up = G.UPG.filter((u) => G.upLv(u.id) < u.max && G.upCost(u) <= gd).length, fz = [0, 1, 2].some((r) => G.fusable(r).length >= 3 && can(G.fuseCost(r))), nf = (L, id) => tr(L.find((q) => q.id === id).name);
      return `<div class="col l">${LEFT.map(slotBtn).join("")}</div><div class="col r">${RIGHT.map(slotBtn).join("")}</div><button class="best${any ? " hot" : ""}" data-a="best"${any ? "" : " disabled"}><b>${tr(any ? "一键装最强" : "已经是最强一套")}</b><span>${tr(any ? "强化等级会一起搬过去" : "总战力")}${any ? "" : " " + G.totalPower()}</span></button>
      <div class="menu">${menu("bag", "背包", `${B}/${G.cap()}`, B >= G.cap())}${menu("up", "改装", up ? tr("可升级") + " " + up : tr("永久生效"), up)}${menu("fit", "弹种与模块", nf(G.PODS, F.pod) + " · " + nf(G.MODS, F.mod))}${menu("shop", "补给站", tr("锻造、合成、指定部位"), fz)}</div>`;
    },
    slot({ s }) {
      const S = G.slot(s), eq = G.equipped(s), L = G.bag().filter((x) => x.s === s).sort((a, b) => (G.heir(b) || {}).p - (G.heir(a) || {}).p || G.power(b) - G.power(a)); L.sort((a, b) => { const p = (x) => { const h = G.heir(x); return h ? h.p : G.power(x); }; return p(b) - p(a); });
      return `<div class="pan"><h3>${tr(S.name)}<small>${tr("神级特性")} · ${tr(S.uniq[0])}：${tr(S.uniq[1])}</small></h3><div class="sgs">${sigsOf(s).map((q) => sgBtn(q.id)).join("")}</div><div class="lst grid">${eq ? cell(eq) : ""}${L.map((x) => cell(x)).join("")}${!eq && !L.length ? `<p class="nt">${tr("还没有这个部位的装备。精英机和首领掉得最多，补给站也能锻造。")}</p>` : ""}</div></div>`;
    },
    item({ id }) {
      const it = G.find(id); if (!it) return ""; const s = G.slot(it.s), D = look(it), eq = G.equipped(it.s), on = eq && eq.id === it.id, m = s.main.length, h = G.heir(it), d = G.power(it) - G.power(eq), y = G.yields(it), rc = G.reCost(it), lc = G.liftCost(it), full = it.e >= G.ENH, ec = { gold: G.enhCost(it), parts: G.enhParts(it) }, q = it.x && SIG[it.x], w = it.w || 1, fd = q && G.feed(it), eqv = Object.fromEntries((!on && eq ? eq.a : []).map(([k, v]) => [k, v * (1 + eq.e * 0.08)]));
      return `<div class="pan det ${G.cls(it)}"><div class="sh">${img(it)}<div><i>${q ? tr("首领专属") + " · " : ""}${tr(G.RAR[it.r].name)} · ${tr(s.name)} · ${tr("等级")} ${it.lv}</i><h3>${nm(it)}${it.e ? ` +${it.e}` : ""}</h3><p>${tr("战力")} <b>${G.power(it)}</b>${on ? ` <em class="u">${tr("已装上")}</em>` : ` <em class="${d >= 0 ? "u" : "d"}">${d >= 0 ? "▲" : "▼"} ${Math.abs(d)}</em>`}${h ? `<small>${tr("继承强化后")} ${h.p}</small>` : ""}</p></div></div>
      <div class="lst">${q ? `<p class="uq"><b>${tr(q.tr)} ${LVN[w]}</b>${sigText(it.x, w, tr)}</p><p class="ds">${w < WAKE ? tr("再拿到一件同名的，可以觉醒到") + " " + LVN[w + 1] + "：" + tr("数值") + " " + q.v[w] : tr(it.r < 3 ? "已经觉醒到头。神级碎片够了，可以淬成神级" : "已经觉醒到头")}</p>` : D ? `<p class="ds">${tr(D.desc)}</p>` : ""}<ul>${it.a.map(([k, v], i) => { const c = eqv[k], n = v * (1 + it.e * 0.08), z = c === undefined ? "" : n > c + 0.05 ? "u" : n < c - 0.05 ? "d" : ""; return `<li class="${i < m ? "m" : ""}"><span>${tr(G.AFF[k][0])}</span><b class="${z}">${val(k, v, it.e)}</b></li>`; }).join("")}</ul>${it.r === 3 ? `<p class="uq"><b>${tr(s.uniq[0])}</b>${tr(s.uniq[1])}</p>` : ""}</div>
      <div class="act">${on ? "" : `<button class="pri" data-a="equip">${tr("装上")}</button>`}${fd ? `<button class="wk" data-a="wake">${tr(sure === "w" + it.id ? "再点一次" : "觉醒")}<small>${LVN[w]} → ${LVN[Math.min(WAKE, w + (fd.w || 1))]} · ${tr("用掉一件同名的")}</small></button>` : ""}${G.canTemper(it) ? `<button class="wk e ${can({ se: G.TEMPER }) ? "" : "po"}" data-a="temper">${tr("淬成神级")}<small>${cost({ se: G.TEMPER })}</small></button>` : ""}<button data-a="enh"${full ? " disabled" : ""} class="${!full && can(ec) ? "" : "po"}">${tr("强化")}<small>${full ? tr("已满") : cost(ec)}</small></button>${h ? `<button data-a="inh">${tr("继承强化")}<small>+${it.e} → +${h.e}</small></button>` : ""}${lc.d ? `<button data-a="lift" class="${can({ gold: lc.gold, parts: lc.parts }) ? "" : "po"}">${tr("升阶")} +${lc.d}<small>${cost({ gold: lc.gold, parts: lc.parts })}</small></button>` : ""}${it.r > 1 ? `<button data-a="re" class="${can({ [rc[0]]: rc[1] }) ? "" : "po"}">${tr("重铸词条")}<small>${cost({ [rc[0]]: rc[1] })}</small></button>` : ""}${on ? `<button data-a="pin">${tr(it.pin ? "取消固定" : "固定")}<small>${tr(it.pin ? "一键装最强不换它" : "不让一键装最强换掉")}</small></button>` : `<button data-a="lock">${tr(it.k ? "解锁" : "上锁")}</button><button class="dg" data-a="brk"${it.k ? " disabled" : ""}>${tr(sure === "b" + it.id ? "再点一次" : "分解")}<small>${cost(y)}</small></button>`}</div></div>`;
    },
    bag() {
      const B = [...G.bag()].filter((x) => !filt || x.s === filt).sort((a, b) => G.rank(b) - G.rank(a) || G.power(b) - G.power(a)), n = G.bag().length, junk = (r) => G.bag().filter((x) => !x.k && !x.x && x.r <= r && G.power(x) <= G.power(G.equipped(x.s))).length;
      return `<div class="pan wide"><h3>${tr("背包")}<small class="${n >= G.cap() ? "full" : ""}">${tr("容量")} ${n}/${G.cap()}</small></h3><div class="ft"><button data-f="" class="${filt ? "" : "on"}">${tr("全部")}</button>${G.SLOTS.map((s) => `<button data-f="${s.id}" class="${filt === s.id ? "on" : ""}">${tr(s.name)}</button>`).join("")}</div><div class="lst grid">${B.map((x) => cell(x)).join("")}${filt ? "" : Array.from({ length: Math.max(0, G.cap() - n) }, () => '<div class="gi no"></div>').join("")}</div>
      <div class="act"><button data-b="0"${junk(0) ? "" : " disabled"}>${tr("分解普通")}<small>${junk(0)}</small></button><button data-b="1"${junk(1) ? "" : " disabled"}>${tr("分解稀有以下")}<small>${junk(1)}</small></button><button data-b="2" class="dg"${junk(2) ? "" : " disabled"}>${tr(sure === "a2" ? "再点一次" : "分解传奇以下")}<small>${junk(2)}</small></button><button data-a="auto">${tr("自动分解")}<small>${tr(["关", "普通", "稀有以下"][G.auto()])}</small></button>${G.cap() < G.CAPMAX ? `<button data-a="cap" class="${G.gold() < G.capCost() ? "po" : ""}">${tr("扩容")} +6<small>${ICO.gold}${G.capCost()}</small></button>` : ""}</div></div>`;
    },
    up() {
      const gs = [...new Set(G.UPG.map((u) => u.g))]; return `<div class="pan wide"><h3>${tr("改装")}<small>${tr("永久生效，三台机体都用得上")}</small></h3><div class="ft">${gs.map((g) => `<button data-g="${g}" class="${g === group ? "on" : ""}">${tr(g)}</button>`).join("")}</div><div class="lst ups">${G.UPG.filter((u) => u.g === group).map((u) => { const l = G.upLv(u.id), mx = l >= u.max, c = G.upCost(u); return `<button class="up${mx ? " mx" : ""}${!mx && G.gold() < c ? " po" : ""}" data-u="${u.id}"><b>${tr(u.name)}</b><span>${tr(u.desc)}</span><i>${Array.from({ length: u.max }, (_, i) => `<u class="${i < l ? "f" : ""}"></u>`).join("")}</i><em>${mx ? tr("已满") : ICO.gold + c}</em></button>`; }).join("")}</div></div>`;
    },
    fit() {
      const F = G.fitted(), row = (L, k, cur) => L.map((q) => { const ok = G.has(q.id); return `<button class="op${q.id === cur ? " on" : ""}" data-k="${k}" data-v="${q.id}"${ok ? "" : " disabled"}><b>${tr(q.name)}${q.id === cur ? `<em>${tr("使用中")}</em>` : ""}</b><span>${ok ? tr(q.desc) : `${tr("打倒一台")}「${tr(G.FROM[q.from])}」${tr("就会了")}`}</span></button>`; }).join("");
      return `<div class="pan"><h3>${tr("弹种与模块")}</h3><div class="lst"><h4>${tr("导弹打什么")}</h4>${row(G.PODS, "pod", F.pod)}<h4>${tr("护盾模块")}</h4>${row(G.MODS, "mod", F.mod)}</div></div>`;
    },
    shop() {
      const row = (k, n, d) => `<button class="op" data-go="${k}"><b>${tr(n)}</b><span>${d}</span></button>`, w = G.want(); return `<div class="pan"><h3>${tr("补给站")}</h3><div class="lst">${row("sigs", "首领专属", tr("十二件只有首领才掉的装备") + "　" + Object.keys(SIG).filter(G.sigGot).length + "/12")}${row("forge", "锻造", tr("用碎片打一件传奇或神级，部位自己挑"))}${row("fuse", "三合一", tr("三件同品质的，合成一件高一档的"))}${row("want", "想要的部位", w ? tr("现在盯着") + "：" + tr(G.slot(w).name) : tr("指定一个部位，它会掉得更多"))}${row("swap", "碎片兑换", tr("零件换碎片，碎片换更好的碎片"))}<p class="nt">${tr("掉落几率：普通 64%　稀有 28%　传奇 7%　神级 1%。难度越高，高品质越多")}<br>${tr("连续 36 件没有传奇必出传奇，连续 130 件没有神级必出神级")}</p></div></div>`;
    },
    sigs() { return `<div class="pan wide"><h3>${tr("首领专属")}<small>${tr("每个首领守着一件，别处不掉。想要哪件，就去打哪一关")}</small></h3><div class="lst sgs all">${G.SLOTS.map((s) => `<h4>${tr(s.name)}</h4>${sigsOf(s.id).map((q) => sgBtn(q.id)).join("")}`).join("")}</div></div>`; },
    sig({ id }) {
      const q = SIG[id], n = G.sigGot(id), it = [G.equipped(q.s), ...G.bag()].filter((x) => x && x.x === id).sort((a, b) => G.power(b) - G.power(a))[0]; return `<div class="pan det rx"><div class="sh${n ? "" : " off"}">${img({ s: q.s, r: 2, x: id })}<div><i>${tr("首领专属")} · ${tr(G.slot(q.s).name)}</i><h3>${tr(q.name)}</h3><p>${tr("守着它的")} <b>${tr(q.foe)}</b><br>${spot(id)}　${need(id)}</p></div></div>
      <div class="lst"><p class="uq"><b>${tr(q.tr)}</b>${sigText(id, it ? it.w : 1, tr)}</p><div class="lv3">${[1, 2, 3].map((w) => `<i class="${it && it.w === w ? "on" : it && it.w > w ? "m" : ""}">${LVN[w]}<b>${q.v[w - 1]}${q.d.includes("{v}%") ? "%" : ""}</b></i>`).join("")}</div><p class="nt">${tr("第一次打倒必掉。之后四成机会，连着两次没掉，第三次必掉。深渊难度六成，偶尔直接掉神级")}<br>${tr("同一件再拿到一次可以觉醒，也可以分解换碎片。觉醒满三级，能用神级碎片淬成神级")}</p></div>
      <div class="act"><button class="pri" data-a="hunt">${tr(progress().st[q.at].open ? "去打这一关" : "还没到这一关")}<small>${spot(id)}</small></button>${it ? `<button data-i="${it.id}">${tr("看我的这件")}<small>${nm(it)}${it.e ? " +" + it.e : ""}</small></button>` : ""}</div></div>`;
    },
    forge() { const M = G.mats(), [f, n] = G.FORGE[fr]; return `<div class="pan"><h3>${tr("锻造")}</h3><div class="lst"><div class="fr"><button data-r="2" class="r2${fr === 2 ? " on" : ""}">${tr("传奇")}</button><button data-r="3" class="r3${fr === 3 ? " on" : ""}">${tr("神级")}</button></div><div class="ft">${G.SLOTS.map((s) => `<button data-fs="${s.id}" class="${fs === s.id ? "on" : ""}">${tr(s.name)}</button>`).join("")}</div><p class="uq r${fr}">${fr === 3 ? `<b>${tr(G.slot(fs).uniq[0])}</b>${tr(G.slot(fs).uniq[1])}` : tr("传奇：两条副词条")}</p><button class="fg r${fr}" data-a="forge"${M[f] < n ? " disabled" : ""}><b>${tr("锻造")}</b><span>${ICO[f]}${M[f]} / ${n}</span><i style="--k:${Math.min(1, M[f] / n)}"></i></button><p class="nt">${tr(fr === 3 ? "分解神级得 14 个神级碎片，传奇碎片也能换" : "分解传奇得 12 个传奇碎片，稀有得 1 个")}</p></div></div>`; },
    fuse() { const L = G.fusable(rar), c = G.fuseCost(rar), ok = picks.length === 3; return `<div class="pan wide"><h3>${tr("三合一")}<small>${tr("三件都是同一个部位，合出来还是那个部位。强化等级取最高的一件")}</small></h3><div class="ft">${[0, 1, 2].map((r) => `<button data-q="${r}" class="${r === rar ? "on" : ""}">${tr(G.RAR[r].name)} → ${tr(G.RAR[r + 1].name)}</button>`).join("")}</div><div class="lst grid">${L.map((x) => cell(x, { on: picks.includes(x.id) })).join("") || `<p class="nt">${tr("背包里没有这个品质的装备")}</p>`}</div><div class="act"><button data-a="fill"${L.length < 3 ? " disabled" : ""}>${tr("选最弱的三件")}</button><button class="pri" data-a="fuse"${ok && can(c) ? "" : " disabled"}>${tr("合成")} ${picks.length}/3<small>${cost(c)}</small></button></div></div>`; },
    want() { const w = G.want(); return `<div class="pan"><h3>${tr("想要的部位")}<small>${tr("四成的掉落会变成这个部位")}</small></h3><div class="lst">${[["", "都行", "六个部位机会一样"], ...G.SLOTS.map((s) => [s.id, s.name, s.uniq[0] + "：" + s.uniq[1]])].map(([id, n, d]) => `<button class="op${id === w ? " on" : ""}" data-w="${id}"><b>${tr(n)}</b><span>${id ? d.split("：").map(tr).join("：") : tr(d)}</span></button>`).join("")}</div></div>`; },
    swap() { const M = G.mats(); return `<div class="pan"><h3>${tr("碎片兑换")}</h3><div class="lst sws">${Object.entries(G.SWAP).map(([k, [a, q]]) => `<button data-sw="${k}"${M[a] < q ? " disabled" : ""}>${ICO[a]}<b>${q}</b><i>→</i>${ICO[k]}<b>1</b><span>${tr(MAT[k])}</span></button>`).join("")}</div></div>`; },
  };
  const NAME = { home: "机库", bag: "背包", up: "改装", fit: "弹种与模块", shop: "补给站", forge: "锻造", fuse: "三合一", want: "想要的部位", swap: "碎片兑换", sigs: "首领专属" };
  function draw() {
    if (!root) return; const T = top(), k = JSON.stringify(T), old = root.querySelector(".lst"), y = old && k === lastK ? old.scrollTop : 0, sc = root.querySelector(".sc"); sc.className = "sc p-" + T.p + (k === lastK ? "" : " mv"); lastK = k; sc.innerHTML = V[T.p](T); root.querySelector(".wl").innerHTML = wallet(); root.querySelector("h2").textContent = tr("机库"); root.classList.toggle("deep", path.length > 0);
    root.querySelector(".bc").innerHTML = path.map((q) => tr(q.p === "slot" ? G.slot(q.s).name : q.p === "sig" ? SIG[q.id].name : q.p === "item" ? G.itemName(G.find(q.id) || { s: "gun", r: 0 }) : NAME[q.p])).map((n) => `<span>${n}</span>`).join(""); const n = root.querySelector(".lst"); if (n) n.scrollTop = y;
    const it = T.p === "item" && G.find(T.id); onView && onView(it ? it.s : T.p === "slot" ? T.s : T.p === "sig" ? SIG[T.id].s : T.p === "fit" ? "pod" : "all", path.length);
  }
  const go = (q) => { path.push(q); sure = ""; sfx("ui"); draw(); }, back = () => { if (!path.length) return close(); path.pop(); sure = ""; picks = []; sfx("ui"); draw(); };
  const ok = (s = "ui") => { sfx(s); onChange && onChange(); draw(); }, no = (m) => { sfx("empty"); toast(tr(m)); }, got = (y) => ["parts", "sl", "se"].filter((k) => y[k]).map((k) => `${tr(MAT[k])} +${y[k]}`).join("　"), flash = () => { const d = root && root.querySelector(".det"); if (d) { d.classList.remove("nw"); void d.offsetWidth; d.classList.add("nw"); } }, item = () => G.find(top().id);
  const ACT = {
    best() { const L = G.best(); if (!L.length) return no("身上已经是最强的了"); toast(L.map((q) => `${tr(G.slot(q.s).name)}　${tr(G.itemName(q.it))} ▲${q.d}`).join("　　")); ok("servo"); },
    equip() { G.equip(top().id); ok("servo"); }, enh() { G.enhance(item()) ? (ok("heal"), flash()) : no("金币或零件不够"); }, inh() { G.inherit(item()) ? (ok("heal"), flash()) : no("没有可以继承的强化"); }, lift() { G.lift(item()) ? (ok("heal"), flash()) : no("金币或零件不够"); }, re() { G.reforge(item()) ? (ok("heal"), flash()) : no("碎片不够"); }, lock() { G.lock(item()); ok(); }, pin() { G.pin(item()); ok("servo"); },
    wake() { const it = item(); if (sure !== "w" + it.id) { sure = "w" + it.id; return draw(); } sure = ""; if (!G.wake(it)) return no("没有同名的了"); toast(`${tr(G.itemName(it))}　${tr(SIG[it.x].tr)} ${LVN[it.w]}`); ok("unlock"); flash(); },
    temper() { const it = item(); if (!G.temper(it)) return no("神级碎片不够"); toast(`${tr(G.itemName(it))}　${tr("成了神级")}`); ok("unlock"); flash(); }, hunt() { const k = SIG[top().id].at; close(); onHunt && onHunt(k); },
    brk() { const it = item(); if ((it.r > 1 || it.e) && sure !== "b" + it.id) { sure = "b" + it.id; return draw(); } sure = ""; const y = G.breakDown(it.id); if (y) { path.pop(); toast(got(y)); ok("clamp"); } },
    cap() { G.expand() ? ok("heal") : no("金币不够"); }, auto() { G.setAuto((G.auto() + 1) % 3); ok(); }, fill() { picks = G.fusable(rar).slice(0, 3).map((x) => x.id); ok("card"); },
    fuse() { const it = G.fuse(picks); if (!it) return no("材料不够"); picks = []; path.push({ p: "item", id: it.id }); ok("unlock"); flash(); }, forge() { const it = G.forge(fr, fs, G.level()); if (it === "full") return no("背包满了，先分解几件"); if (!it) return no("碎片不够"); path.push({ p: "item", id: it.id }); ok("unlock"); flash(); },
  };
  const click = (e) => {
    const b = e.target.closest("button"); if (!b || !root) return; const d = b.dataset;
    if (d.sg) go({ p: "sig", id: d.sg }); else if (d.s) go({ p: "slot", s: d.s }); else if (d.go) go({ p: d.go }); else if (d.i) { const id = +d.i; if (top().p === "fuse") { picks = picks.includes(id) ? picks.filter((x) => x !== id) : picks.length < 3 ? [...picks, id] : picks; ok("card"); } else go({ p: "item", id }); }
    else if (d.f !== undefined) { filt = d.f; ok(); } else if (d.g) { group = d.g; ok(); } else if (d.r) { fr = +d.r; ok(); } else if (d.fs) { fs = d.fs; ok(); } else if (d.q) { rar = +d.q; picks = []; ok(); } else if (d.w !== undefined) { G.setWant(d.w); ok("servo"); } else if (d.k) { G.fit(d.k, d.v); ok("servo"); }
    else if (d.b) { const r = +d.b; if (r === 2 && sure !== "a2") { sure = "a2"; return draw(); } sure = ""; const y = G.breakAll(r); if (!y.n) return no("没有可以分解的（上锁的、比身上强的会留下）"); toast(tr("分解") + ` ×${y.n}　` + got(y)); ok("clamp"); }
    else if (d.sw) G.swap(d.sw) ? ok("tick") : no("材料不够"); else if (d.u) G.buy(d.u) ? ok("heal") : no(G.upLv(d.u) >= G.UPG.find((u) => u.id === d.u).max ? "已经满级" : "金币不够，出击可以赚金币"); else if (d.a === "close") close(); else if (d.a === "back") back(); else if (d.a) ACT[d.a]();
  };
  function close() { if (!root) return; root.classList.add("out"); const r = root; root = null; path = []; removeEventListener("keydown", key); onView && onView(null, 0); setTimeout(() => r.remove(), 220); sfx("ui"); done && done(); }
  const key = (e) => { if (e.code === "Escape") { e.preventDefault(); e.stopPropagation(); back(); } };
  return {
    get busy() { return !!root; }, close, thumb: (it) => thumb(renderer, it), get path() { return path; }, go,
    open(o = {}) { if (root) return Promise.resolve(); path = o.path || []; picks = []; sure = ""; lastK = ""; root = el(`<section id="bay"><header><button class="x" data-a="back" aria-label="${tr("返回")}">${BK}</button><h2></h2><nav class="bc"></nav><div class="wl"></div><button class="x" data-a="close" aria-label="${tr("关闭")}">${X}</button></header><div class="sc"></div></section>`); root.addEventListener("click", click); document.getElementById("ui").append(root); addEventListener("keydown", key); draw(); sfx("servo"); return new Promise((k) => (done = k)); },
  };
}
