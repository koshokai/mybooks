/*
 * 选语言、取词典。普通脚本，放在模块映射（importmap）后面、别的脚本前面。
 *   选哪一种：网址 ?lang= → 存下来的 wx.mech.lang → 浏览器语言（zh* 中文，ja* 日文，其他英文）；第一次定下来就存住。
 *   词典：只取选中那一种，和页面同时开始下载；中文就是原文，不用取。main.js 等 mechLang.ready 之后再载入，所以看不到闪一下中文。
 *   网不好：每个文件重试两次；还是取不到，ready 照样放行，游戏按中文开（见 i18n.js），不会卡在载入页。
 * 载入页的字也在这里（那时候词典还没到）。加 data-shell 的网页（横屏外壳）只换标题，不取词典。
 */
(function () {
  var ALL = { zh: "zh-CN", ja: "ja", en: "en" }, FILES = ["base", "story", "space", "school", "tale"], NAMES = { base: "-base", story: "", space: "-space", school: "-school", tale: "-tale" };
  var W = {
    ja: {
      t: "潮心防衛線", d: "怪物を倒しているつもりだった。ほんとうの相手は、四十一回失敗した自分たち。変形する機体に乗り、三人と一隻の船で、七つの星門へ。地上から宇宙まで五十四ステージ。三つの選択、三つの結末。",
      gate: { t: "潮心防衛線", sub: "TIDE HEART", ms: 78, go: "タップして起動", key: "クリック / Enter で起動", ld: "長明号に接続中", L: ["人類最後の船、長明号。<br>乗っているのは四百十二人。", "帰り道には、七つの星門。<br>どの門の前にも、行く手をふさぐものがいる。", "私たちは、それを「蝕」と呼ぶ。", "酸素は、あと九十日。", "三機の機体。三人のパイロット。", "今度こそ、最後までたどり着く。"] },
      fail: "読み込みに失敗しました。通信を確認して再読み込みしてください", retry: "通信が不安定です。自動で再試行しています", clear: "キャッシュを消して再試行", check: "自己診断", ok: "ファイルはすべて取得できました",
      to: "移動中 · ", acts: { 1: ["残響", "三回目"], 2: ["残響", "九回目"], 3: ["残響", "十七回目"], 4: ["残響", "二十六回目"], 5: ["残響", "三十八回目"], 6: ["航路", "出港"], 7: ["航路", "伝令"], 8: ["航路", "沈船の道"] },
      tips: ["推進を押しつづけると、当たりにくい", "熱が黄色に入ったら排熱。一気に冷える", "盾持ちは正面から撃ち抜けない。背後の噴射口を撃とう", "飛行形態は速い。伝令にも追いつける", "ミサイルを長押しすると、円の中を次々とロック", "止まると狙い撃ちされる。飛びながら撃とう", "緑の光は残響。近づいてスキャンを長押し", "敵が多いときは、長明号の艦砲を呼ぼう"],
      all: "星図へ移動中。すべてのステージが開いています",
    },
    en: {
      t: "Tideheart Line", d: "You think you are fighting monsters. You are fighting yourselves, from the forty-one times you failed. Three pilots, three transforming mechs, one ship and seven Stargates. Fifty-four stages from the ground into space, three choices, three endings.",
      gate: { t: "Tideheart Line", sub: "THE FORTY-SECOND", ms: 38, go: "Tap to Start", key: "Click or press Enter", ld: "Linking to the Ever Bright", L: ["The last ship of humankind is the Ever Bright.<br>She carries 412 people.", "On the way home stand seven Stargates.<br>At every one, something bars our way.", "We call it the Eclipse.", "Ninety days of oxygen left.", "Three mechs. Three pilots.", "This time, we go all the way."] },
      fail: "Failed to load. Check your connection and refresh", retry: "Connection unstable. Retrying automatically", clear: "Clear cache and retry", check: "Self-check", ok: "all files reachable",
      to: "En route · ", acts: { 1: ["Echo", "The Third"], 2: ["Echo", "The Ninth"], 3: ["Echo", "The Seventeenth"], 4: ["Echo", "The Twenty-Sixth"], 5: ["Echo", "The Thirty-Eighth"], 6: ["The Route", "Departure"], 7: ["The Route", "The Courier"], 8: ["The Route", "Wreck Passage"] },
      tips: ["Hold Boost and keep moving. You are much harder to hit", "Vent when the heat reaches the yellow zone and you cool all at once", "You can't shoot through a Bulwark's front. Get behind it and hit the thruster", "Go jet to move fast. Fast enough to catch a courier", "Hold Missiles and the targets in the circle lock one by one", "Sit still and everyone aims at you. Keep flying while you shoot", "A green light is an echo. Get close and hold Scan", "Too many of them? Call the Ever Bright's Barrage"],
      all: "Opening the star map with every stage unlocked",
    },
  };
  var D = document, me = D.currentScript, q = (/[?&]lang=(zh|ja|en)(?![\w-])/.exec(location.search) || [])[1], saved = null, nav = String(navigator.language || "").toLowerCase(), l;
  /* 以前就玩过、又没选过语言的人：那时候只有中文和日文，照旧，不会忽然变成英文 */
  try { saved = localStorage.getItem("wx.mech.lang"); if (!ALL[saved] && !q) { for (var i = 0, old = false; i < localStorage.length; i++) if (/^wx\.mech\./.test(localStorage.key(i))) old = true; localStorage.setItem("wx.mech.lang", saved = /^ja/.test(nav) ? "ja" : old || /^zh/.test(nav) ? "zh" : "en"); } } catch (e) {}
  l = q || (ALL[saved] ? saved : /^zh/.test(nav) ? "zh" : /^ja/.test(nav) ? "ja" : "en"); if (q) try { localStorage.setItem("wx.mech.lang", q); } catch (e) {}
  var w = W[l] || null, M = (window.mechLang = { lang: l, words: w, packs: null, ready: Promise.resolve() });
  D.documentElement.lang = ALL[l]; if (!w) return;
  D.title = w.t; [['meta[name="description"]', w.d], ['meta[property="og:title"]', w.t], ['meta[property="og:description"]', w.d]].forEach(function (x) { var e = D.querySelector(x[0]); if (e) e.content = x[1]; });
  if (!me || me.hasAttribute("data-shell")) return;
  if (l === "ja") { var k = D.createElement("link"); k.rel = "stylesheet"; k.href = "https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700;900&display=swap"; D.head.appendChild(k); }
  var base = me.src.replace(/lang\.js.*$/, ""), wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  /** 换个网址再取一次：浏览器会记住失败过的模块网址，原样重试没有用 */
  var get = function (f, n) { return import(base + l + NAMES[f] + ".js" + (n ? "?r=" + Date.now() : "")).catch(function (e) { if (n >= 2) throw e; return wait(500 + n * 1000).then(function () { return get(f, n + 1); }); }); };
  M.ready = Promise.race([Promise.all(FILES.map(function (f) { return get(f, 0); })), wait(20000).then(function () { throw new Error("timeout"); })])
    .then(function (L) { var p = {}; FILES.forEach(function (f, i) { p[f] = L[i]; }); M.packs = p; }).catch(function (e) { console.error("词典没有取到，先用中文：", e); D.documentElement.lang = "zh-CN"; });
})();
