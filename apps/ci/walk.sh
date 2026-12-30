#!/bin/bash
# 在模拟器的真 App 里走一遍。用法：walk.sh mech|aquarium 模拟器号 App.app 截图放哪
# 走不完、画面一片黑、App 中途没了，都算失败
set -u; A=$1; ID=$2; APP=$3; OUT=$4; HERE=$(cd "$(dirname "$0")" && pwd); BID=io.github.koshokai.$A; mkdir -p "$OUT"
python3 - "$A" "$APP/public" "$HERE" <<'P'
import os,sys
a,pub,here=sys.argv[1:]; open(f"{pub}/walk.js","w",encoding="utf-8").write("".join(open(f"{here}/{x}.js",encoding="utf-8").read()+"\n" for x in ("look","walk-"+a)) + ""); os.environ.get("NOSHOCK") and open(f"{pub}/walk.js","a",encoding="utf-8").write("\nwindow.__shock = async () => '';\n") # 旧版对照：那时还没有“收走再接上”，跳过
def sub(f,x,y):
    s=open(f,encoding="utf-8").read(); assert x in s,(f,x); open(f,"w",encoding="utf-8").write(s.replace(x,y,1))
if a=="mech":
    sub(f"{pub}/index.html",'land.html"+location.search','land.html?test&lang=zh"')
    for f in ("index.html","space/index.html"): sub(f"{pub}/worlds/mech/{f}","</body>",'<script src="/walk.js"></script></body>')
else: sub(f"{pub}/index.html","</body>",'<script src="/walk.js"></script></body>')
P
[ $? = 0 ] || exit 1
swiftc "$HERE/black.swift" -o /tmp/black || { echo "失败：判断黑屏的小程序编不过"; exit 1; } # 先编好，编不过马上就知道
xcrun simctl terminate "$ID" $BID 2>/dev/null; xcrun simctl uninstall "$ID" $BID; xcrun simctl install "$ID" "$APP" && xcrun simctl launch "$ID" $BID || exit 1
D=$(xcrun simctl get_app_container "$ID" $BID data)/Library; n=0; R=1; quiet=0; : > /tmp/walk.txt
while [ $quiet -lt 75 ]; do # 每 2 秒看一次；150 秒没有新进展就算卡住
  sleep 2; quiet=$((quiet+1))
  python3 - "$D" > /tmp/walk.txt <<'P'
import json,sys
b=None
for f in ("save-a.json","save-b.json"):
    try: q=json.load(open(sys.argv[1]+"/"+f,encoding="utf-8")); b=q if b is None or q["t"]>b["t"] else b
    except Exception: pass
for x in json.loads((b or {}).get("data",{}).get("wx.walk",'{"log":[]}'))["log"]: print(x.replace("\n"," "))
P
  m=$(wc -l < /tmp/walk.txt | tr -d ' '); [ "$m" -gt "$n" ] || continue; quiet=0; tail -n +$((n+1)) /tmp/walk.txt; n=$m
  case "$(tail -1 /tmp/walk.txt)" in "看 "*) xcrun simctl io "$ID" screenshot --type=jpeg "$OUT/walk-$(printf %02d $n).jpg" >/dev/null 2>&1; echo "  截好 walk-$(printf %02d $n) $(date +%T)"; /tmp/black "$OUT/walk-$(printf %02d $n).jpg" | grep -v "^有画面" && { sleep 3; xcrun simctl io "$ID" screenshot --type=jpeg "$OUT/again-$(printf %02d $n).jpg" >/dev/null 2>&1; echo "  三秒后再拍："; /tmp/black "$OUT/again-$(printf %02d $n).jpg"; tail -1 /tmp/walk.txt; };; "走完了"*) R=0; break;; "失败"*) break;; esac
done
xcrun simctl io "$ID" screenshot --type=jpeg "$OUT/walk-end.jpg" >/dev/null 2>&1; [ $quiet -lt 75 ] || echo "失败：卡住了，150 秒没有进展。最后一步：$(tail -1 /tmp/walk.txt)"
grep -E "^脚本出错" /tmp/walk.txt && R=1
xcrun simctl spawn "$ID" launchctl list | grep -q $BID || { echo "失败：App 不在了（闪退）"; R=1; }
/tmp/black "$OUT"/walk-[0-9]*.jpg || R=1
[ $R = 0 ] && echo "走一遍：通过" || echo "::error::$A 没走通，不能上传"; exit $R
