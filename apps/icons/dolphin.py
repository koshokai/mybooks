# 海洋馆图标：用户给的原图 dolphin_src.webp，只提亮一点，小尺寸更清楚。python3 dolphin.py 输出.png
import os, sys
from PIL import Image, ImageEnhance as E
a = Image.open(os.path.dirname(os.path.abspath(__file__)) + "/dolphin_src.webp").convert("RGB"); a = E.Color(a).enhance(1.12); a = E.Contrast(a).enhance(1.06); E.Brightness(a).enhance(1.05).save(sys.argv[1])
