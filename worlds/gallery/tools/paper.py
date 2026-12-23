"""和纸：从大都会 CC0 藏品 57054（浮世绘版画）的高清图里取一块没有印到颜色的纸，去掉整体明暗，接成无缝的灰度图。
深色木料：Poly Haven 的 dark_wood。用法：python paper.py <57054.jpg> <dark_wood_c.jpg> <tex 文件夹>"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
Image.MAX_IMAGE_PIXELS = None
src, wc, out = sys.argv[1:4]; S = 350; M = 60
g = np.asarray(Image.open(src).convert("L").crop((1560, 622, 1560 + S + M, 622 + S + M)), np.float32)
g = g - gaussian_filter(g, 45, mode="reflect"); w = np.linspace(0, 1, M)
a = g[:, :S].copy(); a[:, :M] = g[:, :M] * w + g[:, S:S + M] * (1 - w); b = a[:S].copy(); b[:M] = a[:M] * w[:, None] + a[S:S + M] * (1 - w)[:, None]
b = gaussian_filter(b, .5, mode="wrap"); lo, hi = np.percentile(b, [.4, 99.6]); b = (b - b.mean()) / (max(-lo, hi) * 1.05) * .5 + .5
Image.fromarray((np.clip(b, 0, 1) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).convert("RGB").save(f"{out}/paper.webp", quality=84, method=6)
c = np.asarray(Image.open(wc).convert("RGB").resize((768, 768), Image.LANCZOS), np.float32) / 255; l = c.mean(-1, keepdims=True); c = l + (c - l) * .34; c = c / c.mean() * .42  # 去一点红，亮度居中，颜色在材质里再压
Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(f"{out}/dark.webp", quality=82, method=6)
