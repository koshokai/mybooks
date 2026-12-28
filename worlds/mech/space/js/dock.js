// 底部字幕坞：警告、招架读条、占领进度都写在画面最下边，不占中间。只有内容变了才动页面。
const $ = (s) => document.querySelector(s);
const NM = { dash: ["闪", "#ff4a3a"], parry: ["弹", "#ffb84a"], cut: ["斩", "#63dcff"], far: ["离", "#c08aff"] };
export function createDock() {
  const A = $("#alert"), At = A.firstElementChild, Ab = A.lastElementChild, C = $("#cue"), H = $("#hold"), Ht = H.firstElementChild, Hb = H.lastElementChild.firstElementChild, last = {};
  const set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } };
  return {
    /** 一行警告：文字、颜色、进度（没有就不画条）、要不要闪 */
    alert(s, c = "#fff", k = -1, hot = false, dg = false) { set("a", s ? s + c + hot + dg : "", (v) => { A.classList.toggle("on", !!v); if (v) { At.textContent = s; A.style.setProperty("--c", c); A.classList.toggle("hot", hot); A.classList.toggle("dg", hot || dg); } }); set("ak", s ? Math.round(k * 40) : -99, (v) => { Ab.style.transform = `scaleX(${v < 0 ? 0 : v / 40})`; }); },
    /** 高端技能：名字、整串拍子、现在该按什么 */
    cue(cs, how) { set("c", cs ? `${cs.name}|${cs.i}|${cs.ok}|${how}` : "", (v) => { C.classList.toggle("on", !!v); if (!v) return; const [w, c] = NM[cs.k]; C.style.setProperty("--c", c); C.innerHTML = `<strong>${w}</strong><div><b>${cs.name}</b><p>${cs.L.map((k, i) => (i < cs.i ? `<i class="${cs.ok[i] ? "y" : "n"}">${cs.ok[i] ? "✓" : "×"}</i>` : `<i class="${i === cs.i ? "c" : ""}" style="--k:${NM[k][1]}">${NM[k][0]}</i>`)).join("")}</p></div><em>${how}</em>`; }); },
    hold(s, k, on) { set("h", s ? s + on : "", (v) => { H.classList.toggle("on", !!v); H.classList.toggle("off", !on); if (v) Ht.textContent = s; }); if (s) set("hk", Math.round(k * 100), (v) => (Hb.style.transform = `scaleX(${v / 100})`)); },
    clear() { this.alert(""); this.cue(null); this.hold(""); },
  };
}
