// 角色立绘。人物：以 VRoid Project 官方示例模型为底（授权允许商用、修改、再分发），发色瞳色重做，
// 驾驶服、耳麦、老灯的帽子眼镜胡子都是自己建模，赛璐璐打光后渲染成图（制作脚本见 src/cast/）。「蚀」没有身体，用矢量画。
// portrait(id, { size, mood, crop, flip }) → 元素；mood: calm | talk | smile | shout | hurt；crop: "bust"(5:6) | "face"(正方形)
const NS = "http://www.w3.org/2000/svg", DIR = new URL("../assets/cast/", import.meta.url).href, CAST = { zhi: 1, ran: 1, ji: 1, xi: 0, deng: 0 }; // 1 = 有半身像
const FR = ["calm", "a", "o", "blink", "smile", "shout", "hurt"], ALIAS = { talk: "a", tense: "hurt", serious: "shout" };
let uid = 0;
const S = (d, c, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const moods = (calm, talk, hurt) => `<g class="pt-calm">${calm}</g><g class="pt-talk">${talk}</g><g class="pt-hurt">${hurt}</g>`;
const DEFS = {
  shi() {
    const c = "#ff4a1c", id = "ps" + (++uid);
    const core = (dx) => `<g transform="translate(${dx} 0)"><circle cx="150" cy="172" r="78" fill="${c}"/><circle cx="158" cy="165" r="74" fill="#0a0506"/><path d="M84 172Q150 128 216 172Q150 216 84 172Z" fill="none" stroke="${c}" stroke-width="3.5"/><path class="pt-pupil" d="M150 140C160 160 160 184 150 204C140 184 140 160 150 140Z" fill="${c}"/><circle cx="150" cy="172" r="5" fill="#0a0506"/></g>`;
    const slice = (y, hgt, dx) => `<clipPath id="${id}${y}"><rect x="0" y="${y}" width="300" height="${hgt}"/></clipPath><g clip-path="url(#${id}${y})">${core(dx)}</g>`;
    return `<circle cx="150" cy="172" r="112" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="2 9" opacity=".7"/><circle cx="150" cy="172" r="96" fill="none" stroke="${c}" stroke-width="1" opacity=".45"/>` +
      S("M150 44L150 70M150 274L150 300M22 172L48 172M252 172L278 172", c, 2) +
      moods(
        slice(60, 72, 0) + slice(132, 14, -12) + slice(146, 44, 0) + slice(190, 10, 9) + slice(200, 90, 0) + `<rect x="30" y="131" width="40" height="3" fill="${c}"/><rect x="238" y="190" width="34" height="3" fill="${c}"/><rect x="226" y="120" width="18" height="2" fill="${c}" opacity=".6"/>`,
        slice(60, 60, 0) + slice(120, 18, 14) + slice(138, 40, -4) + slice(178, 16, -16) + slice(194, 96, 0) + `<rect x="222" y="121" width="52" height="3" fill="${c}"/><rect x="24" y="180" width="44" height="3" fill="${c}"/><rect x="40" y="206" width="20" height="2" fill="${c}" opacity=".6"/>`,
        slice(60, 50, -6) + slice(110, 22, 18) + slice(132, 30, -14) + slice(162, 20, 10) + slice(182, 24, -20) + slice(206, 90, 4) + S("M118 110L140 150L128 168L156 196L146 232", "#0a0506", 5) + S("M118 110L140 150L128 168L156 196L146 232", c, 1.5) + `<rect x="18" y="118" width="60" height="4" fill="${c}"/><rect x="228" y="170" width="54" height="4" fill="${c}"/><rect x="20" y="214" width="36" height="3" fill="${c}"/>`);
  },
};
const CSS = `.pt{display:block;overflow:hidden}.pt i{display:block;width:100%;height:100%;background-repeat:no-repeat;background-size:700% 100%}.pt.fl i{transform:scaleX(-1)}.pt.bu i{background-size:contain;background-position:50% 100%}
svg.pt .pt-talk,svg.pt .pt-hurt{display:none}svg.pt[data-mood=hurt] .pt-calm{display:none}svg.pt[data-mood=hurt] .pt-hurt{display:inline}svg.pt.pt-speak .pt-calm,svg.pt.pt-speak .pt-talk{display:inline}svg.pt.pt-speak .pt-calm{animation:ptflap .3s steps(1) infinite}svg.pt.pt-speak .pt-talk{animation:ptflap .3s steps(1) -.15s infinite}@keyframes ptflap{0%{opacity:1}50%,100%{opacity:0}}`;
export const PORTRAIT_IDS = [...Object.keys(CAST), "shi"];
export const hasPortrait = (id) => id in CAST || !!DEFS[id];
export const eyesURL = (id) => (CAST[id] ? DIR + id + "_e.webp" : "");
export function preloadCast(ids = Object.keys(CAST)) { for (const id of ids) { new Image().src = DIR + id + ".webp"; } }
// 眨眼和口型：只在头像可见时走一个共用的计时器
const live = new Set(); let timer = 0;
function tick() { const t = performance.now(); for (const e of live) { if (!e.isConnected) { if (++e._off > 60) live.delete(e); continue; } e._off = 0; let f = e._base; if (e.classList.contains("pt-speak")) f = [f === "shout" ? "shout" : "a", e._base, "o", e._base][((t / 95) | 0) % 4]; else if (e._base === "calm") { if (t > e._bl + 130) e._bl = t + 1800 + Math.random() * 3200; else if (t > e._bl) f = "blink"; } if (f !== e._f) { e._f = f; e.firstChild.style.backgroundPosition = `${(FR.indexOf(f) / 6) * 100}% 0`; } } if (!live.size) { clearInterval(timer); timer = 0; } }
export function portrait(id, { size = 96, mood = "calm", crop = "bust", flip = false } = {}) {
  if (!document.getElementById("pt-css")) { const st = document.createElement("style"); st.id = "pt-css"; st.textContent = CSS; document.head.append(st); }
  const face = crop === "face", w = typeof size === "number" ? size + "px" : size; let e;
  if (id in CAST) {
    e = document.createElement("div"); const i = document.createElement("i"), bust = !face && CAST[id]; e.append(i); e.className = `pt pt-${id}${bust ? " bu" : ""}${flip ? " fl" : ""}`; i.style.backgroundImage = `url("${DIR}${id}${bust ? "_b" : ""}.webp")`;
    e._off = 0; e._bl = performance.now() + 1500; e.setMood = (m) => { m = ALIAS[m] || m || "calm"; e._base = FR.includes(m) ? m : "calm"; e._f = null; if (!bust) { live.add(e); if (!timer) timer = setInterval(tick, 60); } return e; }; e.setMood(mood === "talk" ? "calm" : mood);
    if (!bust) i.style.backgroundPosition = "0 0";
  } else {
    e = document.createElementNS(NS, "svg"); e.setAttribute("viewBox", face ? "22 44 256 256" : "0 0 300 360"); e.setAttribute("class", "pt pt-" + id); e.setAttribute("preserveAspectRatio", "xMidYMin slice"); e.innerHTML = DEFS[id] ? DEFS[id]() : ""; e.setMood = (m) => { e.dataset.mood = m === "hurt" || m === "tense" ? "hurt" : "calm"; return e; }; e.setMood(mood);
  }
  e.setAttribute("aria-hidden", "true"); e.style.cssText += `;width:${w};height:auto;aspect-ratio:${face ? "1" : "5/6"}`; return e;
}
