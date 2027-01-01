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
      t: "潮心防衛線", d: "四十年前、帰灯号は帰り道に七つの灯台ステーションを残した。いま、その灯がひとつずつ消えていく。機体を選び、七つの星へ。灯を、もう一度ともせ。地上から宇宙まで、五十四ステージ。",
      gate: { t: "潮心防衛線", sub: "TIDE HEART", ms: 78, go: "タップして起動", key: "クリック / Enter で起動", ld: "長明号に接続中", L: ["四十年前、帰灯号が遠い宇宙から帰ってきた。", "帰り道に七つの灯台ステーションを残した。<br>どの灯にも「潮心」のかけらが燃えている。", "潮心を追いつづけるものがいる。名は「蝕」。<br>灯があるかぎり、蝕は灯のまわりを回り、地球を見つけられない。", "その灯が、ひとつずつ消えはじめた。", "三機の機体。三人のパイロット。七つの星。", "灯を、もう一度ともせ。"] },
      fail: "読み込みに失敗しました。通信を確認して再読み込みしてください", retry: "通信が不安定です。自動で再試行しています", clear: "キャッシュを消して再試行", check: "自己診断", ok: "ファイルはすべて取得できました",
      to: "移動中 · ", acts: { 1: ["第八章", "砕けた環"], 2: ["第九章", "灯の消えた船"], 3: ["第十章", "四十機"], 4: ["第十一章", "空の巣"], 5: ["第十二章", "火を返す"], 6: ["航路", "出港"], 7: ["航路", "伝令"], 8: ["航路", "沈船の道"] },
      tips: ["推進を押しつづけると、当たりにくい", "熱が黄色に入ったら排熱。一気に冷える", "盾持ちは正面から撃ち抜けない。背後の噴射口を撃とう", "飛行形態は速い。伝令にも追いつける", "ミサイルを長押しすると、円の中を次々とロック", "止まると狙い撃ちされる。飛びながら撃とう", "緑の光は航行記録。近づいてスキャンを長押し", "敵が多いときは、長明号の艦砲を呼ぼう"],
      all: "星図へ移動中。すべてのステージが開いています",
    },
    en: {
      t: "Tideheart Line", d: "Forty years ago, on her way home, the Homeward left seven lamp stations behind. Now the lamps are going out, one by one. Choose a mech, go to seven planets, and light them again. Fifty-four stages, from the ground all the way into space.",
      gate: { t: "Tideheart Line", sub: "SEVEN LAMPS", ms: 38, go: "Tap to Start", key: "Click or press Enter", ld: "Linking to the Ever Bright", L: ["Forty years ago, the Homeward came back from very far away.", "On the way she left seven lamp stations.<br>In each lamp burns a sliver of tideheart.", "Something hunts tidehearts. We call it the Eclipse.<br>While the lamps burn, it circles them and can't find Earth.", "Now the lamps are going out, one by one.", "Three mechs. Three pilots. Seven planets.", "Go and light them again."] },
      fail: "Failed to load. Check your connection and refresh", retry: "Connection unstable. Retrying automatically", clear: "Clear cache and retry", check: "Self-check", ok: "all files reachable",
      to: "En route · ", acts: { 1: ["Chapter 8", "Broken Ring"], 2: ["Chapter 9", "The Dark Ship"], 3: ["Chapter 10", "Forty"], 4: ["Chapter 11", "Empty Nest"], 5: ["Chapter 12", "Return the Fire"], 6: ["The Route", "Departure"], 7: ["The Route", "The Courier"], 8: ["The Route", "Wreck Passage"] },
      tips: ["Hold Boost and keep moving. You are much harder to hit", "Vent when the heat reaches the yellow zone and you cool all at once", "You can't shoot through a Bulwark's front. Get behind it and hit the thruster", "Go jet to move fast. Fast enough to catch a courier", "Hold Missiles and the targets in the circle lock one by one", "Sit still and everyone aims at you. Keep flying while you shoot", "A green light is a voyage log. Get close and hold Scan", "Too many of them? Call the Ever Bright's Barrage"],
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
