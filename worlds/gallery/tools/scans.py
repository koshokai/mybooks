"""把 Poly Haven（CC0）的扫描材质整理成网页用的小图。用法：python3 -I scans.py <下载文件夹>
每种材质输出 <名>.webp（颜色）与 <名>_d.webp（红绿：法线，蓝：粗糙度）；家具类只要颜色和普通法线 <名>_n.webp。"""
import sys, os
import numpy as np
from PIL import Image
src, out = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tex")
def im(a, k, s): return Image.open(f"{src}/{a}_{k}.jpg").convert("RGB").resize((s, s), Image.LANCZOS)
FLOOR = {"oak": "herringbone_parquet", "boards": "wood_floor", "limestone": "marble_01", "checker": "floor_tiles_06", "slate": "plastered_wall_04"}
WALL = {"linen": ("rough_linen", 512), "plaster": ("painted_plaster_wall", 1024)}
WOOD = {"walnut": ("european_walnut_veneer_04", 768), "rose": ("rosewood_veneer_02", 768), "cedar": ("hinoki_planks", 1024), "leather": ("brown_leather", 512), "velvet": ("velour_velvet", 512)}
def pack(a, s, name, q=86):
    n, r = np.asarray(im(a, "n", s)), np.asarray(im(a, "r", s)); d = np.dstack([n[..., 0], n[..., 1], r[..., 0]]); Image.fromarray(d).save(f"{out}/{name}_d.webp", quality=q, method=6)
for k, a in FLOOR.items(): im(a, "c", 1024).save(f"{out}/{k}.webp", quality=80, method=6); pack(a, 1024, k, 80)
for k, (a, s) in WALL.items(): pack(a, s, k)
for k, (a, s) in WOOD.items(): im(a, "c", s).save(f"{out}/{k}.webp", quality=80, method=6); im(a, "n", s).save(f"{out}/{k}_n.webp", quality=80, method=6)
