"""把大都会艺术博物馆公共数据集（CC0）里的原图裁边、缩放成网页用的 WebP，并生成 works-meta.js。
用法：python3 prepare.py <存放 {编号}.jpg 的文件夹> [更多文件夹]
原图：https://storage.googleapis.com/gcs-public-data--met/{编号}/0.jpg"""
import base64, io, json, os, re, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'img')
ROOM = {int(a): b for a, b in re.findall(r'^\s*\[(\d+), "(\w+)"', open(os.path.join(HERE, '..', 'works.js'), encoding='utf-8').read(), re.M)}
IDS = list(ROOM)
# 手动裁切（左、上、右、下，占比）：去掉画框、色卡或装裱
CROP = {435702: (.028, .06, .028, .06), 44590: (.29, 0, .32, 0), 36490: (.012, .02, .012, .03), 436532: (.02, .02, .03, .03)}

def trim(a):
    """裁掉四边近黑或近白的单色边"""
    h, w = a.shape[:2]; L = a.mean(-1)
    def run(get, n):
        k = 0
        while k < n * .09:
            v = get(k)
            if v.std() < 17 and (v.mean() < 46 or v.mean() > 214): k += 1
            else: break
        return k
    t, b = run(lambda k: L[k], h), run(lambda k: L[h - 1 - k], h); l, r = run(lambda k: L[:, k], w), run(lambda k: L[:, w - 1 - k], w)
    return l, t, w - r, h - b

def one(i):
    f = next(p for d in sys.argv[1:] for p in [os.path.join(d, f'{i}.jpg')] if os.path.exists(p))
    im = Image.open(f).convert('RGB'); w, h = im.size
    if i in CROP:
        l, t, r, b = CROP[i]; im = im.crop((int(w * l), int(h * t), int(w * (1 - r)), int(h * (1 - b))))
    else:
        s = im.resize((max(1, w // 4), max(1, h // 4)), Image.BOX); l, t, r, b = trim(np.asarray(s).astype('f4'))
        q = 2 if (l or t or r < s.width or b < s.height) else 0
        im = im.crop(((l + q) * 4, (t + q) * 4, min(w, (r - q) * 4), min(h, (b - q) * 4)))
    if ROOM[i] not in ('ukiyoe', 'ink'):  # 油画：再往里收 1%，去掉画布毛边
        w, h = im.size; d = round(min(w, h) * .011); im = im.crop((d, d, w - d, h - d))
    w, h = im.size; pano = max(w / h, h / w) > 1.85; m = 2300 if pano else 1500
    k = min(1, m / max(w, h)); big = im.resize((round(w * k), round(h * k)), Image.LANCZOS); big.save(f'{OUT}/{i}.webp', quality=78, method=6)
    k = min(1, 560 / max(w, h) * (1.5 if pano else 1)); im.resize((round(w * k), round(h * k)), Image.LANCZOS).save(f'{OUT}/{i}_s.webp', quality=74, method=6)
    k = 24 / max(w, h); t = im.resize((max(3, round(w * k)), max(3, round(h * k))), Image.LANCZOS); bio = io.BytesIO(); t.save(bio, 'WEBP', quality=62, method=6)
    return i, [big.width, big.height, 'data:image/webp;base64,' + base64.b64encode(bio.getvalue()).decode()]

if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex: meta = dict(ex.map(one, IDS))
    open(os.path.join(HERE, '..', 'works-meta.js'), 'w').write('/* 由 tools/prepare.py 生成：编号 → [宽, 高, 极小预览图] */\nwindow.MET_META = ' + json.dumps(meta, separators=(',', ':')) + ';\n')
    print(len(IDS), '幅')
