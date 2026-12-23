"""把思源宋体（Noto Serif SC，OFL）裁成只含本馆用字的小字体。用法：PYTHONPATH=<fonttools> python3 font.py <fontsource 的 files 文件夹>"""
import sys, os, re, glob
from fontTools import subset
src = sys.argv[1]; R = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); txt = "".join(open(f, encoding="utf-8").read() for f in glob.glob(R + "/*.js") + glob.glob(R + "/js/**/*.js", recursive=True) + [R + "/index.html"])
cjk = sorted({c for c in txt if ord(c) > 0x2000} | set("第一二三四五六七八九十〇零年月日幅厘米×“”‘’，。、；：？！（）《》·—…●○　")); lat = [chr(i) for i in range(32, 0x250)] + list("–—‘’“”…×·")
for w in (400, 600):
    for part, ch, out in (("chinese-simplified", cjk, f"gallery-serif-{w}.woff2"), ("latin", lat, f"gallery-latin-{w}.woff2")):
        o = subset.Options(); o.flavor = "woff2"; o.layout_features = ["kern", "liga", "locl", "palt"] if part == "latin" else ["locl"]; f = subset.load_font(f"{src}/noto-serif-sc-{part}-{w}-normal.woff2", o); s = subset.Subsetter(o); s.populate(text="".join(ch)); s.subset(f); subset.save_font(f, f"{R}/fonts/{out}", o); have = set(f.getBestCmap()); print(out, os.path.getsize(f"{R}/fonts/{out}"), "缺", "".join(c for c in ch if ord(c) not in have)[:60] if part != "latin" else "")
