"""把霞鹜文楷、思源宋体（都是 SIL OFL 1.1）裁成只含水族馆里用到的字：
python3 apps/aquarium/font.py <解开的 lxgw-wenkai-webfont 包> <解开的 @fontsource/noto-serif-sc 包>
再加三个参数就连日语、英语的字体一起做：<klee-one 包> <shippori-mincho 包> <lora 包>（都是 @fontsource，OFL 1.1）
字改过、加过文案以后重跑一遍即可。成品另起名字 Misaki Kai、Misaki Song，授权全文放在旁边。"""
import json, re, sys, glob, os, shutil
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options
from fontTools.merge import Merger
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "worlds", "aquarium")
use = set(map(ord, " 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz，。、！？：；“”‘’「」『』（）《》—…·～%+-.,!?:;'\"()/&"))
for f in glob.glob(root + "/js/*.js") + glob.glob(root + "/*.html"):
    if "fish-photos" in f: continue
    s = re.sub(r"/\*.*?\*/", "", open(f, encoding="utf8").read(), flags=re.S); use |= {ord(c) for c in s if ord(c) > 0x2000}
def make(pkg, sheet, name, out, lic, use=use):
    css = open(os.path.join(pkg, sheet), encoding="utf8").read(); tmp = []; got = set()
    for m in re.finditer(r"url\(['\"]?\./(files/[^'\")]+\.woff2)", css):
        ft = TTFont(os.path.join(pkg, m[1])); have = set(ft.getBestCmap()) & (use - got)
        if not have: continue
        got |= have; o = Options(); o.layout_features = []; o.hinting = False; o.notdef_outline = True; o.drop_tables += ["GSUB", "GPOS", "GDEF", "vhea", "vmtx", "VORG", "BASE", "DSIG", "gasp", "morx", "feat", "FFTM"]
        sb = Subsetter(o); sb.populate(unicodes=have); sb.subset(ft); ft.flavor = None; p = f"/tmp/_mk{len(tmp)}.ttf"; ft.save(p); tmp.append(p)
    f = Merger().merge(tmp); [os.remove(p) for p in tmp]
    for r in f["name"].names:
        if r.nameID in (1, 3, 4, 16): r.string = name
        if r.nameID == 6: r.string = name.replace(" ", "") + "-Regular"
    f.flavor = "woff2"; d = os.path.join(root, "assets", "font"); os.makedirs(d, exist_ok=True); f.save(f"{d}/{out}.woff2"); shutil.copy(os.path.join(pkg, lic), f"{d}/{out}-OFL.txt")
    miss = sorted(chr(c) for c in use - got if 0x3000 <= c < 0x30000); print(name, len(got), "字", os.path.getsize(f"{d}/{out}.woff2") // 1024, "KB；没有的：", "".join(miss)[:200])
make(sys.argv[1], "lxgwwenkai-regular.css", "Misaki Kai", "misaki-kai", "OFL.txt")
make(sys.argv[2], "600.css", "Misaki Song", "misaki-song", "LICENSE")
if len(sys.argv) > 5:
    asc = set(range(0x20, 0x7f)) | set(map(ord, "“”‘’—–…·×°é"))
    ja = asc | set(map(ord, "，。、！？：；「」『』（）《》〈〉【】～ー・々〜％＋－０１２３４５６７８９")) | {ord(c) for l in open(root + "/lang/ja.js", encoding="utf8") if l.startswith('"') for v in json.loads("{" + l.rstrip().rstrip(",") + "}").values() for c in v if ord(c) > 0x2000} | set(range(0x3041, 0x3097)) | set(range(0x30a1, 0x30fd))
    make(sys.argv[3], "400.css", "Misaki Pen", "misaki-pen", "LICENSE", ja); make(sys.argv[4], "600.css", "Misaki Mincho", "misaki-mincho", "LICENSE", ja)
    make(sys.argv[3], "400.css", "Misaki Pen EN", "misaki-pen-en", "LICENSE", asc); make(sys.argv[5], "600.css", "Misaki Roman", "misaki-roman", "LICENSE", asc)
