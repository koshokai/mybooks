"""把公开的行星 / 恒星数据整理成网页用的小文件。
用法：python3 prepare.py <解压后的 npm 包目录>  （astraeus、astraeus-data、astraeus-data-constellations、three-globe）
来源与许可见 ../assets/CREDITS.md"""
import json, os, struct, sys
import numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
S = sys.argv[1].rstrip('/') + '/'
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets') + '/'
A, D = S + 'astraeus/src/assets/textures/', S + 'astraeus-data/src/textures/'

def save(im, name, w, q=82, small=1024):
    im = im.convert('RGB')
    for ww, suf in ((w, ''), (small, '_s')):
        im.resize((ww, ww // 2), Image.LANCZOS).save(f'{O}{name}{suf}.webp', quality=q, method=6)

def sat(im, k):
    a = np.asarray(im.convert('RGB')).astype('f4'); g = a.mean(-1, keepdims=True)
    return Image.fromarray(np.clip(g + (a - g) * k, 0, 255).astype('u1'))

def fill_black(im):
    """拼图里没拍到的黑色区域：用同经度附近的颜色柔和补上"""
    a = np.asarray(im.convert('RGB')).astype('f4'); m = a.max(-1) > 14
    avg = a[m].mean(0); base = np.where(m[..., None], a, avg)
    b = Image.fromarray(base.astype('u1')).filter(ImageFilter.GaussianBlur(24))
    soft = np.asarray(Image.fromarray((m * 255).astype('u1')).filter(ImageFilter.GaussianBlur(6))).astype('f4')[..., None] / 255
    soft = np.clip(soft * 2 - 1, 0, 1)
    return Image.fromarray((base * soft + np.asarray(b) * (1 - soft)).astype('u1'))

op = Image.open
save(op(A + 'mercury-2k.jpg'), 'mercury', 2048)
save(op(A + 'venus-2k-balanced.jpg'), 'venus', 2048, 78)
save(op(A + 'moon-lroc-2k.jpg'), 'moon', 2048)
save(sat(op(A + 'mars-2k.jpg'), 0.78), 'mars', 2048)
save(op(A + 'jupiter-2k.jpg'), 'jupiter', 2048, 86)
save(op(A + 'saturn-2k.jpg'), 'saturn', 1024, 88, 512)
save(op(A + 'uranus-2k.jpg'), 'uranus', 1024, 88, 512)
save(op(A + 'neptune-2k.jpg'), 'neptune', 1024, 88, 512)
# 地球：海洋提亮一点，否则在暗处看不见
e = np.asarray(op(A + 'earth-bmng-july-4k.jpg').convert('RGB')).astype('f4') / 255
e = np.clip(e ** 0.86 * 1.06, 0, 1); save(Image.fromarray((e * 255).astype('u1')), 'earth', 2048, 84)
save(op(S + 'three-globe/example/img/earth-night.jpg'), 'earth_night', 2048, 78)
c = op(S + 'three-globe/example/clouds/clouds.png').convert('RGBA'); al = np.asarray(c).astype('f4'); al = al[..., 3] / 255 * al[..., :3].mean(-1) / 255
save(Image.fromarray((np.clip(al, 0, 1) * 255).astype('u1')).convert('RGB'), 'clouds', 2048, 76)
for n, f in (('io', 'io-2k'), ('europa', 'europa-2k'), ('ganymede', 'ganymede-2k'), ('callisto', 'callisto-2k'), ('triton', 'triton-4k')):
    im = op(D + f + '.jpg').convert('RGB').resize((1024, 512), Image.LANCZOS)
    if n in ('europa', 'callisto', 'triton'): im = fill_black(im)
    if n == 'callisto': im = Image.fromarray(np.clip(np.asarray(im).astype('f4') * 1.7 + 14, 0, 255).astype('u1'))
    im.resize((512, 256), Image.LANCZOS).save(f'{O}{n}.webp', quality=82, method=6)
save(op(D + 'milky-way.jpg'), 'milky', 3072, 80, 1536)

# —— 恒星与星座：赤道坐标 J2000 → 黄道坐标（y 向上），与太阳系盘面一致 ——
EPS = np.radians(23.4392911)
def ecl(ra, dec):
    r, d = np.radians(ra), np.radians(dec)
    x, y, z = np.cos(d) * np.cos(r), np.cos(d) * np.sin(r), np.sin(d)
    ye, ze = y * np.cos(EPS) + z * np.sin(EPS), -y * np.sin(EPS) + z * np.cos(EPS)
    return np.array([x, ze, -ye])
stars = json.load(open(S + 'astraeus/src/assets/stars/hyg-v42-naked-eye.json'))['stars']
stars.sort(key=lambda s: s[2])
b = bytearray(struct.pack('<I', len(stars)))
hip = {}
for ra, dec, mag, bv, h in stars:
    v = ecl(ra, dec); hip[h] = v
    b += struct.pack('<3hBB', *[int(round(c * 32767)) for c in v], int(np.clip((mag + 1.6) / 8.2 * 255, 0, 255)), int(np.clip(((0.65 if bv is None else bv) + 0.4) / 2.4 * 255, 0, 255)))
open(O + 'stars.bin', 'wb').write(b)
ZH = dict(And='仙女座', Ant='唧筒座', Aps='天燕座', Aql='天鹰座', Aqr='宝瓶座', Ara='天坛座', Ari='白羊座', Aur='御夫座', Boo='牧夫座', Cae='雕具座', Cam='鹿豹座', Cap='摩羯座', Car='船底座', Cas='仙后座', Cen='半人马座', Cep='仙王座', Cet='鲸鱼座', Cha='蝘蜓座', Cir='圆规座', CMa='大犬座', CMi='小犬座', Cnc='巨蟹座', Col='天鸽座', Com='后发座', CrA='南冕座', CrB='北冕座', Crt='巨爵座', Cru='南十字座', Crv='乌鸦座', CVn='猎犬座', Cyg='天鹅座', Del='海豚座', Dor='剑鱼座', Dra='天龙座', Equ='小马座', Eri='波江座', For='天炉座', Gem='双子座', Gru='天鹤座', Her='武仙座', Hor='时钟座', Hya='长蛇座', Hyi='水蛇座', Ind='印第安座', Lac='蝎虎座', Leo='狮子座', Lep='天兔座', Lib='天秤座', LMi='小狮座', Lup='豺狼座', Lyn='天猫座', Lyr='天琴座', Men='山案座', Mic='显微镜座', Mon='麒麟座', Mus='苍蝇座', Nor='矩尺座', Oct='南极座', Oph='蛇夫座', Ori='猎户座', Pav='孔雀座', Peg='飞马座', Per='英仙座', Phe='凤凰座', Pic='绘架座', PsA='南鱼座', Psc='双鱼座', Pup='船尾座', Pyx='罗盘座', Ret='网罟座', Scl='玉夫座', Sco='天蝎座', Sct='盾牌座', Ser='巨蛇座', Sex='六分仪座', Sge='天箭座', Sgr='人马座', Tau='金牛座', Tel='望远镜座', TrA='南三角座', Tri='三角座', Tuc='杜鹃座', UMa='大熊座', UMi='小熊座', Vel='船帆座', Vir='室女座', Vol='飞鱼座', Vul='狐狸座')
fig = json.load(open(S + 'astraeus-data-constellations/data/figures.json')); out = []; miss = 0
for k, segs in fig.items():
    L = []
    for p in segs:
        q = []
        for e_ in p:
            v = hip.get(e_) if isinstance(e_, int) else ecl(*(e_ if isinstance(e_, list) else (e_.get('raDeg'), e_.get('decDeg'))))
            if v is not None: q += [round(float(c), 4) for c in v]
        if len(q) == 6: L += q
        else: miss += 1
    out.append([k, ZH[k], L])
print('星座', len(out), '缺线', miss, '恒星', len(stars))
json.dump(out, open(O + 'constellations.json', 'w'), ensure_ascii=False, separators=(',', ':'))
