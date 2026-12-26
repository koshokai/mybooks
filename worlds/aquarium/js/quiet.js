// 安静下来：和它们待一会儿。陪客人坐着也用这个；“歇一会儿”里可以跟水母呼吸、看着、写给大海、关灯睡觉
import { WATCH, ITEM } from "./guests-data.js";
import { gs } from "./guests.js";
import { LANG } from "./i18n.js";
/* 能打的电话：用哪种语言，哪个地方就排在最前面 */
const LINES = [["zh", "12356", "中国大陆", "全国统一心理援助热线，接听时段各地不同"], ["ja", "0120-279-338", "日本", "よりそいホットライン，24 小时，可以选外语"], ["en", "988", "美国、加拿大", "988 生命线，24 小时，打电话或发短信都行"], ["uk", "116 123", "英国、爱尔兰", "Samaritans，24 小时，免费"]];
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), svg = (d) => `<svg viewBox="0 0 24 24">${d.split("|").map((q) => `<path d="${q}"/>`).join("")}</svg>`;
const ZOOM = { polar: 1.12, rescue: 1.12, ocean: 1.16, bay: 1.1, old: 1.18 };

/* 心情：say 是先接住的那句，l 是坐着的时候慢慢出现的话，h 是推荐去的厅，go 是推荐怎么待着，sea 是大海的回答 */
export const MOODS = [
  { id: "tired", n: "有点累", say: "那就先不动。", h: ["jelly", "polar", "tide"], go: "watch", l: ["今天做到这里就可以了。", "水母一天里大部分时间都在漂。漂着，也是在过日子。", "帝王蟹走累了就停下。停多久，它自己说了算。", "你已经坐下了，这就很好。", "深海里，几百年才积起薄薄一层泥。慢慢来，也是有的。", "浪来的时候，寄居蟹会先蹲下。等浪过去再走。"], sea: "海把你写的那些，一个字一个字地泡软了。" },
  { id: "mess", n: "心里乱", say: "一次只看一只。", h: ["jelly", "ocean", "reef"], go: "breath", l: ["水面上有浪，往下几十米就静了。", "寄居蟹搬家之前，要把新壳里里外外量好多遍。想得多，是因为在意。", "沙丁鱼群看着乱。每一条只顾着身边那几条，就不会撞。", "先数三只，再想别的。", "不用现在就想好。"], sea: "潮水把它们冲散了，分成一件一件的，没那么挤了。" },
  { id: "sad", n: "有点难过", say: "难过可以待在这儿，不用收拾。", h: ["jelly", "ocean", "bay"], go: "watch", ask: 1, l: ["灯很暗，没有人看得清谁。", "眼泪是咸的，海也是。它见得多了。", "退潮的时候，什么都露在外面。过几个小时，水会回来。", "不用马上好起来。", "海绵每天滤过很多很多水，浑的进去，清的出来，一点一点地。", "你坐多久，它们就陪多久。"], sea: "海收下了。它很大，放得下。" },
  { id: "alone", n: "有点孤单", say: "你一来，就不是一个人了。", h: ["reef", "gem", "bay"], go: "watch", ask: 1, l: ["海豚隔着很远，也会叫一声自己的名字，等别人应。", "枪虾看不清，虾虎鱼不会挖洞。它们住在一起，刚刚好。", "鹦鹉螺总是一个游。可是每天夜里，它们都往同一片浅一点的水里去。", "这个厅里，除了你，还有很多颗心在跳。水母不算，它没有。", "有人也在等你说话，只是不好意思先开口。"], sea: "很远的地方，有人也在今天，往海里放了一只瓶子。" },
  { id: "angry", n: "憋着气", say: "先不用讲道理。", h: ["gem", "cold", "ocean"], go: "sea", l: ["雀尾螳螂虾一拳下去，水都会冒泡。打完，它就回洞里去了。", "浪一天要撞石头一万多回。撞完了，退回去，再来。", "把这口气吹给大海，它接得住。", "河豚鼓起来，是因为害怕，不是因为凶。", "等水静下来，再看。"], sea: "一个大浪打过来，把它拍在礁石上，碎了。" },
  { id: "awake", n: "睡不着", say: "不用睡着，躺着就行。", h: ["jelly", "rescue", "polar"], go: "sleep", ask: 1, l: ["灯会慢慢暗下去，不用管它。", "海豚睡觉，只睡一半的脑子，留一半看着。今天我们替你看着。", "海龟把壳卡在礁石下面，就不会漂走了。", "有的鹦嘴鱼睡前会吐一层透明的被子，把自己裹起来。", "水声会一直留着。"], sea: "海把它收好了，明天再说。" },
  { id: "glad", n: "挺开心的", say: "那今天的水都亮一点。", h: ["bay", "reef", "gem"], go: "watch", l: ["把今天记下来，哪天拿出来用。", "白鲸会吐泡泡圈玩，没有别的原因。", "跟它们说说，它们嘴很严。", "玻璃上也有一个人在笑，是你。", "海豚跃起来的时候，水花是真的。"], sea: "海把它翻了个面，晒了晒，亮晶晶的。" },
  { id: "blank", n: "说不上来", say: "说不上来也可以。", h: ["jelly", "old", "horse"], go: "watch", l: ["水母没有大脑，也过了五亿多年。", "雾天的海，也还是海。", "鱼没有眼皮，它们发呆的时候，看起来都很认真。", "先看着。看着看着就知道了，不知道也没关系。", "什么都不想，其实很费功夫。你做得很好。"], sea: "海没看懂，但是它看完了。" },
];
const WAYS = { breath: ["跟着水母呼吸", "它张开，你吸气；它收拢，你呼气", [1, 3, 5]], watch: ["安静看一会儿", "什么都不用做，镜头会自己走", [1, 3, 10]], sea: ["写给大海", "写完就放进海里，不保存，也没有别人看见", null], sleep: ["关灯，陪我睡", "灯和声音会一点点小下去", [10, 20, 30]] };

/* 漂流瓶：一只斜躺着的玻璃瓶，里面卷着一张纸 */
const BOTTLE = `<svg viewBox="0 0 220 110" aria-hidden="true"><defs><linearGradient id="bg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9fbf6" stop-opacity=".85"/><stop offset=".22" stop-color="#9fd8cc" stop-opacity=".42"/><stop offset=".62" stop-color="#4d9c96" stop-opacity=".34"/><stop offset="1" stop-color="#d9f6ee" stop-opacity=".7"/></linearGradient><linearGradient id="bg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf0d2"/><stop offset=".5" stop-color="#efdcae"/><stop offset="1" stop-color="#c9ab74"/></linearGradient><linearGradient id="bg3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9b07a"/><stop offset="1" stop-color="#8d6238"/></linearGradient></defs><g transform="rotate(-9 110 55)"><path d="M58 39h72a7 7 0 0 1 0 32H58z" fill="url(#bg2)"/><path d="M58 39c8 4 8 28 0 32" fill="#d9bf8a"/><path d="M94 38v34" stroke="#b5423c" stroke-width="4"/><path d="M30 22h98c20 0 24 20 44 22h16v22h-16c-20 2-24 22-44 22H30c-12 0-18-14-18-33s6-33 18-33z" fill="url(#bg1)" stroke="#e6fff8" stroke-opacity=".75" stroke-width="1.600"/><path d="M34 28h90c12 0 20 8 30 15" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="4" stroke-linecap="round"/><path d="M24 78c4 5 8 6 14 6h64" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2.400" stroke-linecap="round"/><path d="M186 41h7v28h-7z" fill="url(#bg1)" stroke="#e6fff8" stroke-opacity=".8"/><path d="M190 46h17a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-17z" fill="url(#bg3)"/></g></svg>`;
export function makeQuiet(A) {
  const { stage, audio, K, body } = A, S = () => K.S; let run = null, pickM = null;
  const D = () => stage.grain.uniforms.uDark;
  /** o = { f 看着谁（不写就轮着看）, lines, sec, breath, sleep, btn } */
  async function quiet(o) {
    if (run) run.stop(); const el = document.createElement("div"); el.id = "qt"; el.innerHTML = `${o.breath ? '<div class="ring"><i></i><u></u></div>' : ""}<p></p><button>${o.btn || "坐够了"}</button>`; body.append(el); body.classList.add("quiet"); A.hint("");
    const p = el.querySelector("p"), T0 = performance.now(), me = (run = { on: true, full: false }); let lock = null, done; const over = new Promise((r) => (done = r)); me.stop = () => { if (me.on) { me.on = false; done(); } }; try { if (!o.sleep && navigator.wakeLock) lock = await navigator.wakeLock.request("screen"); } catch (e) {}
    el.querySelector("button").onclick = (e) => { e.stopPropagation(); audio.click(); me.stop(); }; el.onclick = () => { el.classList.add("tap"); clearTimeout(me.tp); me.tp = setTimeout(() => el.classList.remove("tap"), 3200); };
    const h = S().hall, L = K.friends(h).filter((f) => WATCH[f.id] && A.hall() && A.hall().who && !(h === "polar" && f.id !== (o.f || f.id))); let fi = o.f ? Math.max(0, L.findIndex((f) => f.id === o.f)) : 0, ft = performance.now(); const z = (o.f ? 1 : 0.94) * (ZOOM[h] || 1.36);
    const eye = setInterval(() => { const H = A.hall(); if (!H || !H.who || !L.length || S().hall !== h) return; if (!o.f && performance.now() - ft > 34000) { ft = performance.now(); fi = (fi + 1) % L.length; } const q = H.who(L[fi].id); if (q && q.pos) { const W = stage.win, zz = Math.max(1.04, z), mx = W.hx * (1 - 1 / zz), my = W.hy * (1 - 1 / zz); stage.focus({ x: Math.max(W.cx - mx, Math.min(W.cx + mx, q.pos.x)), y: Math.max(W.cy - my, Math.min(W.cy + my, q.pos.y)) }, zz); } }, 50);
    const say = async (t) => { p.classList.remove("on"); await wait(700); if (!me.on) return; p.textContent = t; p.classList.add("on"); }, d0 = D().value;
    const breath = async () => { const r = el.querySelector(".ring"), u = r.querySelector("u"); await wait(1600); while (me.on) { r.className = "ring in"; u.textContent = "吸气"; audio.noise(4, 520, 0.5, 0.05, "lowpass", 3.6); await wait(4000); if (!me.on) return; r.className = "ring out"; u.textContent = "呼气"; audio.noise(6, 360, 0.5, 0.06, "lowpass", 0.8); await wait(6000); } };
    const talk = async () => { const Q = [...o.lines]; await wait(900); let i = 0; while (me.on) { const t = Q[i % Q.length]; if (i >= Q.length && !o.long) { p.classList.remove("on"); return; } await say(t); await wait(o.f ? 3400 + t.length * 95 : 5200 + t.length * 130); if (!me.on) return; if (!o.f) { p.classList.remove("on"); await wait(o.sleep ? 16000 : i < 3 ? 2600 : 9000); } i++; } };
    if (o.breath) breath(); talk(); const tick = setInterval(() => { const k = (performance.now() - T0) / (o.sec * 1000); if (o.sleep) { D().value = d0 + (0.94 - d0) * Math.min(1, k * 1.05); if (k > 0.6) audio.vol(Math.max(0, 1 - (k - 0.6) / 0.38), 2); } if (k >= 1) { me.full = true; me.stop(); } }, 200);
    await over; clearInterval(eye); clearInterval(tick); clearTimeout(me.tp); try { lock && lock.release(); } catch (e) {} me.sec = (performance.now() - T0) / 1000;
    if (o.sleep && me.full) { /* 睡着了就让它黑着，碰一下再亮 */ el.className = "dark"; p.textContent = ""; await new Promise((r) => (el.onclick = r)); }
    if (o.sleep) { audio.vol(1, 2); const a = D().value; await A.anim(900, (k) => (D().value = a * (1 - k))); } el.remove(); body.classList.remove("quiet"); stage.resetView(); if (run === me) run = null; return me;
  }

  /* ---------------- 歇一会儿 ---------------- */
  function open() {
    const b = A.sheet("歇一会儿", `<div class="moods"><p>今天怎么样？</p><div class="mg">${MOODS.map((m) => `<button data-m="${m.id}">${m.n}</button>`).join("")}</div></div>`); b.onclick = (e) => { const q = e.target.closest("[data-m]"); if (q) { audio.click(); ways(MOODS.find((m) => m.id === q.dataset.m)); } };
  }
  function ways(m) {
    pickM = m; const order = [m.go, ...["watch", "breath", "sea", "sleep"].filter((k) => k !== m.go)], b = A.sheet(m.n, `<div class="ways"><p class="sy">${m.say}</p>${order.map((k, i) => { const w = WAYS[k]; return `<div class="wy${i ? "" : " best"}" data-w="${k}"><b>${w[0]}</b><small>${w[1]}</small><div>${w[2] ? w[2].map((n) => `<button data-n="${n}">${n} 分钟</button>`).join("") : '<button data-n="0">写几句</button>'}</div></div>`; }).join("")}${m.ask ? '<button class="lnk">已经难受很久了</button>' : ""}</div>`);
    b.onclick = (e) => { if (e.target.closest(".lnk")) return help(); const q = e.target.closest("[data-n]"); if (!q) return; audio.click(); const k = q.closest("[data-w]").dataset.w; if (k === "sea") return bottle(m); sit(m, k, +q.dataset.n); };
  }
  async function sit(m, k, min) {
    A.closeSheet(); const h = k === "breath" ? "jelly" : m.h.find((x) => K.isOpen(x)) || "jelly"; if (h !== S().hall) await A.go(h); if (S().hall !== h) return; A.dropTool(); const W = K.friends(h).flatMap((f) => WATCH[f.id] || []).sort(() => Math.random() - 0.5), M = [...m.l].sort(() => Math.random() - 0.5), lines = []; for (let i = 0; i < Math.max(M.length, k === "sleep" ? 0 : W.length); i++) { if (M[i]) lines.push(M[i]); if (W[i] && k !== "sleep") lines.push(W[i]); }
    const r = await quiet({ lines: k === "breath" ? [m.say, ...m.l] : lines, sec: min * 60, breath: k === "breath", sleep: k === "sleep", long: true, btn: "先到这儿" }); const c = (gs(S()).calm ||= { n: 0, s: 0 }); c.n++; c.s += Math.round(r.sec); K.save(); if (r.full && k !== "sleep") { audio.chime(); A.toast(`<b>坐了 ${min} 分钟</b><small>它们还在这儿，什么时候来都行</small>`, 4200); } else if (r.sec > 20) A.toast("<b>它们还在这儿</b><small>什么时候来都行</small>", 3200); A.back();
  }
  function bottle(m) {
    const b = A.sheet("写给大海", `<div class="sea"><textarea maxlength="300" rows="5" placeholder="想说什么都行，写给谁都行。" aria-label="写给大海"></textarea><p>不保存，也不会传到任何地方。放进海里，就没有了。</p><button class="btn">放进海里</button></div>`), t = b.querySelector("textarea");
    b.onclick = null; b.querySelector(".btn").onclick = async () => { const has = t.value.trim(); if (!has) { t.focus(); return A.toast("先写一两个字，哪怕只写“唉”"); } t.blur(); t.value = ""; A.closeSheet(); const el = document.createElement("div"); el.id = "float"; el.innerHTML = BOTTLE; body.append(el); body.classList.add("quiet"); audio.whoosh(); setTimeout(() => audio.pop(), 1300); await wait(5200); el.remove(); body.classList.remove("quiet"); gs(S()).sea = 1; K.save(); A.toast(`<b>漂远了</b><small>${m.sea}</small>`, 5200); A.back(); };
  }
  function help() { const b = A.sheet("先跟一个人说", `<div class="helps"><p>如果已经难受很久了，或者冒出过伤害自己的念头，请现在就告诉一个你信得过的人，或者打个电话。</p>${LINES.sort((a, b) => (b[0] === LANG) - (a[0] === LANG)).map(([, n, w, d]) => `<a href="tel:${n.replace(/\D/g, "")}"><b>${w} <span translate="no">${n}</span></b><small>${d}</small></a>`).join("")}<p>在别的地方，或者情况紧急，请直接打当地的急救电话。</p><p>水族馆一直开着。只是有些时候，需要的是一个真的人。</p></div>`); b.onclick = null; }
  return { quiet, open, sit, bottle, ways: (id) => ways(MOODS.find((m) => m.id === id)), stop: () => run && run.stop(), get on() { return !!run; }, icon: (k) => svg(ITEM[k] || ITEM.star) };
}
