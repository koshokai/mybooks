/* 结算页：盖章 → 数字滚动 → 战利品一张张亮出来。点一下空白处直接跳到最后 */
import { RAR, slot, itemName, power, hue, rank } from "../../js/gear.js";
import { ICO } from "../../js/icons.js";

const LINE = { S: "滴水不漏", A: "打得漂亮", B: "守住了", C: "勉强撑住" }, still = matchMedia("(prefers-reduced-motion: reduce)");

/** 整章总评：每关都是 S 才给 S，其余取平均 */
export function total(L) { if (!L.length) return "B"; if (L.every((r) => r === "S")) return "S"; const v = L.reduce((a, r) => a + "CBAS".indexOf(r), 0) / L.length; return "CBA"[Math.min(2, Math.round(v))]; }

export function createResult({ el, sfx }) {
  const $ = (q) => el.querySelector(q); let T = [], raf = 0, fin = null;
  const at = (s, f) => T.push(setTimeout(f, s * 1000)), stop = () => { T.forEach(clearTimeout); T = []; cancelAnimationFrame(raf); fin = null; };
  const card = ({ it, how }, i, n) => `<li class="q${it.x ? "3 qx" : it.r}${how === "已分解" ? " off" : ""}" style="--q:${hue(it)};--d:${Math.min(n - 1, 6) - Math.min(i, 6)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[it.s]}"/></svg><small>${it.x ? "首领专属" : RAR[it.r].name} · ${slot(it.s).name} · Lv.${it.lv}</small><b>${itemName(it)}</b><span>战力 ${power(it)}<em>${how}</em></span></li>`;
  /** d：rank, ranks[{r,t}], bonus, rows[[名称, 数值, 显示函数, 标记]], loot[{it,how}], gold, parts, wait */
  function show(d) {
    stop(); const L = [...d.loot].sort((a, b) => (a.how === "已分解") - (b.how === "已分解") || rank(b.it) - rank(a.it) || power(b.it) - power(a.it)), w = d.wait || 0;
    el.classList.remove("play", "skip"); el.dataset.r = d.rank; el.style.setProperty("--w", w + "s"); el.style.setProperty("--n", Math.min(L.length, 7));
    $("#stamp b").textContent = d.rank; $("#stampT").textContent = LINE[d.rank];
    $("#ranks").innerHTML = d.ranks.map((g) => `<div data-r="${g.r}"><b>${g.r}</b><span>${g.t}</span></div>`).join("");
    $("#rows").innerHTML = d.rows.map(([a, , , tag]) => `<div><dt>${a}</dt><dd><i></i>${tag ? `<em>${tag}</em>` : ""}</dd></div>`).join("");
    $("#haul h3").innerHTML = `战利品<span>${L.length ? L.length + " 件" : "这一趟没有掉落装备"}</span><q>金币 +${d.gold}</q>${d.parts > 0 ? `<q>零件 +${d.parts}</q>` : ""}${d.bonus ? `<strong>${d.bonus}</strong>` : ""}${d.sig ? `<strong class="sg">${d.sig}</strong>` : ""}`;
    $("#haul ul").innerHTML = L.map((q, i) => card(q, i, L.length)).join(""); $("#haul ul").scrollLeft = 0;
    const N = [...$("#rows").querySelectorAll("i")], set = (k) => N.forEach((n, i) => { const [, v, f] = d.rows[i], s = f ? f(v * k) : Math.round(v * k) + ""; if (n.textContent !== s) n.textContent = s; });
    fin = () => { stop(); set(1); el.classList.add("skip"); };
    void el.offsetWidth; el.classList.add("play"); if (still.matches) { fin(); return; }
    set(0); at(w + 0.42, () => sfx("stamp", d.rank)); at(w + 0.7, () => { const t0 = performance.now(), go = (t) => { const k = Math.min(1, (t - t0) / 800); set(1 - (1 - k) ** 3); if (k < 1) raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); });
    at(w + 1.7, () => set(1)); // 页面切到后台时动画帧会停，这里兜底
    const m = Math.min(L.length, 7); for (let i = 0; i < m; i++) at(w + 1.35 + (m - 1 - i) * 0.13, () => sfx("card", L[i].it.x ? 3 : L[i].it.r)); at(w + 1.6 + m * 0.13, () => (fin = null));
  }
  el.addEventListener("click", (e) => { if (fin && !e.target.closest("button")) fin(); });
  $("#haul ul").addEventListener("wheel", (e) => { const u = e.currentTarget; if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && u.scrollWidth > u.clientWidth) { u.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  return { show, stop };
}
