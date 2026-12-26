/* 用哪种语言：网址里的 ?lang= > 上次选的 > 系统语言（日语、中文，其余一律英语）。放在页面最前面，字还没画出来就定好；App 里存档可能晚一步才还原，所以 i18n.js 会再问一次 */
(window.__pickLang = function () { var K = "wx.aquarium.lang", ok = /^(zh|ja|en)$/, q = (location.search.match(/[?&]lang=(\w+)/) || [])[1], s = null; try { s = localStorage.getItem(K); } catch (e) {}
  var n = (navigator.languages && navigator.languages[0]) || navigator.language || "zh", l = ok.test(q) ? q : ok.test(s) ? s : /^zh/i.test(n) ? "zh" : /^ja/i.test(n) ? "ja" : "en"; /* 只有中文的那会儿就来过的人，照旧看中文；定下来就存住 */
  if (l !== s) try { if (!ok.test(q) && (localStorage.getItem("wx.aquarium.keeper.v1") || localStorage.getItem("wx.aquarium.v1"))) l = "zh"; localStorage.setItem(K, l); } catch (e) {}
  document.documentElement.lang = l === "zh" ? "zh-CN" : l; document.documentElement.classList.toggle("tr", l !== "zh"); return l; })();
