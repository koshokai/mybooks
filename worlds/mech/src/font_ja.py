"""日文标题字体子集：python font_ja.py 源.woff2 拉丁.woff2 → ../assets/font/tide-serif-jp-900.woff2（Noto Serif JP 900，OFL 1.1）
字表由 js/i18n.js 的 SERIF 导出（node 打印到 stdin）。"""
import sys
from fontTools import subset
chars = sys.stdin.read()
o = subset.Options(); o.flavor = "woff2"; o.layout_features = ["kern", "palt"]; o.name_IDs = [0, 13, 14]; o.notdef_outline = True
f = subset.load_font(sys.argv[1], o); s = subset.Subsetter(o); s.populate(text=chars); s.subset(f); subset.save_font(f, sys.argv[2], o)
cm = set(f.getBestCmap()); print(len(chars), "chars; missing:", "".join(c for c in chars if ord(c) not in cm))
