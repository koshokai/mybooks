/*
 * 启动大门：载入时灯塔徽章被潮心一点点点亮，下方逐句讲故事；载入完点一下，大门打开进机库。
 * 普通脚本，先于模块执行。main.js 用 __gate.p(0..1) 报进度，__gate.ready() 等玩家点启动，__gate.open() 开门。
 */
(function () {
  var ja = document.documentElement.lang === "ja", $ = function (s) { return document.querySelector(s); }, G = $("#load"), say = $("#gtSay"), go = $("#gtGo"), pct = $("#ldN"), i = -1, timer = 0, stopped = false, t0 = performance.now();
  var RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var T = ja ? { t: "潮心防衛線", go: "タップして起動", key: "クリック / Enter で起動", ld: "潮心に接続中", L: ["四十年前、海が街をまるごと呑みこんだ。", "灯台の地下で、エネルギーコア「潮心」だけが動きつづけた。<br>その力で、灯台街は生きのびた。", "けれど灯台は、あの夜から一度も点いていない。", "今朝未明、港の底で何かが目を覚ました。<br>地球のものではない。狙いは「潮心」。", "三機の機体。三人のパイロット。最後の防衛線。", "潮心を守れ。灯台に、もう一度灯を。"] }
    : { t: "潮心防线", go: "点击启动", key: "点击 / 按 Enter 启动", ld: "正在接入潮心", L: ["四十年前，海水漫上来，吞掉了整座城。", "灯塔底下，能量核心「潮心」还在转。<br>靠着它，灯塔街活了下来。", "而灯塔，从那一夜起再没亮过。", "今天凌晨，港底有东西醒了。<br>它不属于地球，它要的是「潮心」。", "三台机甲，三个驾驶员，最后一道防线。", "守住潮心。把灯塔，重新点亮。"] };
  var title = '<b class="gt-t">' + T.t + '</b><small>TIDE HEART</small>', touch = matchMedia("(hover: none) and (pointer: coarse)").matches;
  $("#ldT").textContent = T.ld; go.querySelector("b").textContent = touch ? T.go : T.key;
  function show(h) { say.classList.remove("on"); timer = setTimeout(function () { say.innerHTML = h; void say.offsetWidth; say.classList.add("on"); }, i < 0 ? 0 : 420); }
  function next() { if (stopped) return; if (i < 0) show(title); else if (i < T.L.length) show("<p>" + T.L[i] + "</p>"); else { show(title); i = 99; return; } var h = i < 0 ? "" : T.L[i]; i++; setTimeout(next, i === 0 ? 2300 : 1900 + h.replace(/<br>/, "").length * (ja ? 78 : 95)); }
  next();
  var g = { v: 0, p: function (k) { if (k < g.v) return; g.v = k; G.style.setProperty("--p", k); pct.textContent = Math.round(k * 100) + "%"; } };
  g.ready = function () { return new Promise(function (ok0) { g.p(1); setTimeout(ok0, Math.max(0, 2600 - (performance.now() - t0))); }).then(function () { return new Promise(function (ok) { G.classList.add("rdy"); go.tabIndex = 0; try { go.focus({ preventScroll: true }); } catch (e) {}
    var on = function (e) { if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); G.removeEventListener("click", on); removeEventListener("keydown", on); ok(); }; G.addEventListener("click", on); addEventListener("keydown", on); }); }); };
  /** 点火 → 门缝透光 → 开门；cb(1) 点火瞬间，cb(2) 门开始动 */
  g.open = function (cb) { stopped = true; clearTimeout(timer); G.classList.add("go"); say.classList.remove("on"); cb && cb(1); return new Promise(function (ok) { setTimeout(function () { G.classList.add("opn"); cb && cb(2); setTimeout(ok, RM ? 200 : 900); setTimeout(function () { G.remove(); }, 1900); }, RM ? 150 : 900); }); };
  g.skip = function () { stopped = true; clearTimeout(timer); G.remove(); };
  window.__gate = g;
})();
