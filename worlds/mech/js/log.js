/* 图鉴与航行记录：主页「更多」里打开 */
import { DEX, LAND, RECS, seen } from "./dex.js";
import { ACTS } from "./campaign.js";
export function openLog({ tr = (s) => s, sfx = () => {} }) {
  const D = seen(), el = document.createElement("section"), n = (o, L) => Object.keys(L).filter((k) => o[k]).length; let tab = "land"; el.id = "log"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", tr("图鉴"));
  const TABS = [["land", "地面的敌人", n(D.land, LAND), Object.keys(LAND).length], ["dex", "太空的敌人", n(D.dex, DEX), Object.keys(DEX).length], ["rec", "航行记录", RECS.filter((r) => D.rec[r.id]).length, RECS.length]];
  const foe = (L, S, how) => Object.entries(L).map(([k, q]) => (S[k] ? `<li><b>${tr(q.name)}<small>${tr(q.role)}</small></b><span>${tr(q.tip)}</span></li>` : `<li class="un"><b>？？？</b><span>${tr(how)}</span></li>`)).join("");
  const body = () => (tab === "land" ? foe(LAND, D.land, "打倒一台就会记下来") : tab === "dex" ? foe(DEX, D.dex, "在太空里靠近它，按住「扫描」") : RECS.map((r) => (D.rec[r.id] ? `<li class="rc"><b>${tr(r.name)}</b><span>${tr(r.text)}</span></li>` : `<li class="un"><b>？？？</b><span>${tr("在这里找：")}${tr(ACTS.find((a) => a.act === r.act).name)} · ${tr(ACTS.find((a) => a.act === r.act).levels[r.s])}</span></li>`)).join(""));
  const draw = () => { el.innerHTML = `<div><header><h2>${tr("图鉴")}</h2><nav>${TABS.map(([k, t, a, b]) => `<button type="button" data-t="${k}" class="${k === tab ? "on" : ""}">${tr(t)}<i>${a}/${b}</i></button>`).join("")}</nav><button type="button" class="x" aria-label="${tr("关闭")}"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></header><ul>${body()}</ul></div>`; };
  draw(); document.body.append(el); sfx("ui");
  return new Promise((ok) => { const end = () => { removeEventListener("keydown", kd, true); el.remove(); sfx("ui"); ok(); }, kd = (e) => { if (e.code === "Escape") { e.preventDefault(); e.stopPropagation(); end(); } }; el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.t) { tab = b.dataset.t; sfx("ui"); draw(); } else end(); }); addEventListener("keydown", kd, true); });
}
