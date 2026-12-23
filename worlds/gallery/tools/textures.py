"""画廊的材质贴图：全部由公式算出（雕花金框、锦缎、拼木、大理石、灰泥、裱绫），没有使用任何外部素材。
用法：python3 textures.py   → 写到 ../tex/"""
import os, numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tex'); os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng(7); pi = np.pi
sat = lambda x: np.clip(x, 0, 1)
def ss(a, b, x): t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t)
def grid(w, h): return np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
def blur(a, s):  # 周期性高斯模糊（自动无缝）
    h, w = a.shape; fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.rfftfreq(w)[None]; sx, sy = s if isinstance(s, tuple) else (s, s)
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * pi * pi * ((fx * sx) ** 2 + (fy * sy) ** 2)), s=(h, w))
def fbm(w, h, base=4, octs=6, gain=.5, ax=1, ay=1):  # 频域噪声，无缝
    n = np.zeros((h, w)); amp = 1
    for o in range(octs):
        s = w / (base * 2 ** o) * .35; b = blur(R.standard_normal((h, w)), (s * ax, s * ay)); n += amp * b / (b.std() + 1e-9); amp *= gain
    return n / n.std()
def normal(hh, k):
    dx = (np.roll(hh, -1, 1) - np.roll(hh, 1, 1)) * k; dy = (np.roll(hh, -1, 0) - np.roll(hh, 1, 0)) * k
    n = np.stack([-dx, dy, np.ones_like(hh)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return n * .5 + .5
def save(name, a, q=86):
    a = np.clip(a, 0, 1); Image.fromarray((a * 255 + .5).astype('u1')).save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
col = lambda *c: np.array(c, 'f8') / 255
mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]

def gilt():
    W, H = 1024, 512; u, v = grid(W, H); h = np.zeros((H, W))
    def leaf(cx, n, v0, v1, wid, flip, amp, lobes=5):
        x = ((u * n - cx + .5) % 1) - .5; t = (v - v0) / (v1 - v0); t = 1 - t if flip else t; ins = (t > 0) & (t < 1); t = sat(t)
        env = wid * np.sin(pi * np.minimum(1, t ** .8)) ** .75 * (1 + .30 * np.abs(np.sin(lobes * pi * t)) - .12); a = np.abs(x) / np.maximum(env, 1e-4)
        body = sat(1 - a ** 2.4) ** .6; vein = .5 + .5 * np.cos((a * 2.6 - t * lobes) * 2 * pi); rib = np.exp(-(x / .012) ** 2)
        curl = .55 + .6 * np.sin(pi * t ** 1.3)
        return ins * (amp * body * curl * (.72 + .28 * vein) + amp * .22 * rib * body)
    # 内侧光边 + 珠链
    h += .10 * ss(0, .02, v) * (1 - ss(.045, .055, v))
    x = ((u * 22 + .5) % 1 - .5) / 22 * 2; y = (v - .10) * 1.05; r = np.sqrt(x ** 2 + y ** 2) / .036; h = np.maximum(h, .55 * np.sqrt(sat(1 - r ** 2)))
    # 莨苕叶凹槽
    z = (v > .15) & (v < .62); bg = .05 * z; A = np.maximum(leaf(0, 4, .17, .62, .47, True, .62), leaf(.5, 4, .15, .52, .26, False, .78, 4)); A = np.maximum(A, leaf(.25, 4, .30, .60, .16, True, .5, 3)); A = np.maximum(A, leaf(.75, 4, .30, .60, .16, True, .5, 3)); h = np.maximum(h, bg + A)
    # 细线脚
    for c in (.155, .635): h = np.maximum(h, .42 * np.sqrt(sat(1 - ((v - c) / .012) ** 2)))
    # 月桂叶束
    t = (v - .75) / .095; tor = np.sqrt(sat(1 - t ** 2)); q = ((u * 14 + np.abs(t) * .75) % 1); lf = np.sin(pi * q) ** .6 * (.75 + .25 * np.cos(pi * 2 * (t * 1.5))); mid = np.exp(-(t / .07) ** 2) * .2; h = np.maximum(h, tor * (.45 + .42 * lf - mid))
    # 卵箭纹外沿
    x = ((u * 12 + .5) % 1 - .5); y = (v - .915) / .05; e = np.sqrt(sat(1 - (x / .30) ** 2 - y ** 2)); ring = np.exp(-((np.sqrt((x / .40) ** 2 + (y / 1.15) ** 2) - 1) / .13) ** 2) * .5; dart = np.exp(-((np.abs(x) - .5) / .035) ** 2) * (np.abs(y) < 1.1) * .5; h = np.maximum(h, np.maximum(.65 * e, np.maximum(ring, dart)))
    h = np.maximum(h, .3 * ss(.965, .975, v))
    h = blur(h, 1.1); chip = fbm(W, H, 6, 6); fine = fbm(W, H, 60, 3)
    cav = sat((blur(h, 7) - h) * 5 + .1); high = sat((h - blur(h, 9)) * 4)
    n = normal(h + .012 * fine, 26)
    gold = col(214, 164, 84); deep = col(92, 52, 22); bole = col(134, 48, 26); hi = col(246, 208, 132)
    c = mix(np.broadcast_to(gold, (H, W, 3)), hi, high * .55); c = mix(c, deep, sat(cav * .95)); c = mix(c, bole, sat(ss(1.25, 2.4, chip) * (high * .9 + .15)) * .7); c = c * (1 + .035 * fine[..., None])
    save('gilt_c', c, 84); save('gilt_n', n, 88)

def damask():  # 石榴纹锦缎：尖拱形骨架 + 层层包裹的石榴
    W, H = 768, 1024; U, V = grid(W, H)
    def motif(ox, oy):
        x = ((U - ox + .5) % 1 - .5); y = ((V - oy + .5) % 1 - .5); ax = np.abs(x); o = np.zeros_like(x)
        def bud(cy, hh, w0, k, ser):  # 花苞：高 hh、半宽 w0
            t = sat((y - cy) / hh + .5); w = w0 * np.sin(pi * t ** .82) ** .85 * (1 + ser * np.abs(np.sin(k * pi * t))); ins = (np.abs(y - cy) < hh / 2); return np.where(ins, ax / np.maximum(w, 1e-4), 9), t
        q, t = bud(.02, .60, .235, 7, .16); o = np.maximum(o, ss(1.0, .95, q) * ss(.74, .79, q)); vein = .5 + .5 * np.cos((q * 2.2 + t * 7) * 2 * pi)
        o = np.maximum(o, ss(.66, .61, q) * ss(.40, .45, q) * (vein > .35)); q2, t2 = bud(.05, .34, .088, 5, .10); lat = np.minimum(np.abs(np.sin(pi * (x * 26 + y * 19))), np.abs(np.sin(pi * (x * 26 - y * 19)))); o = np.maximum(o, ss(1.0, .92, q2) * np.maximum(ss(.70, .78, q2), ss(.30, .42, lat)))
        for s_, cy, L, wd, tilt in ((1, -.36, .17, .030, .55), (-1, -.36, .17, .030, .55), (1, -.40, .13, .022, 1.1), (-1, -.40, .13, .022, 1.1), (1, .345, .13, .024, 2.35), (-1, .345, .13, .024, 2.35), (1, -.43, .15, .018, 0.0)):  # 顶冠与底叶
            X = x * s_; Y = (y - cy) * 1.33; dx, dy = np.sin(tilt), -np.cos(tilt); a = X * dx + Y * dy; p = np.abs(X * dy - Y * dx + .35 * a * a / L * (tilt > 0)); tt = sat(a / L); o = np.maximum(o, ((a > 0) & (a < L)) * ss(1.05, .9, p / (wd * np.sin(pi * tt ** .7) ** .8 + 1e-4)))
        return o
    m = np.maximum(motif(.5, .5), motif(0., 0.)); y = (V % 1) - .5; A = .5 * (.5 + .5 * np.cos(2 * pi * y)) ** .92; d = np.abs(np.abs(U - .5) - A) / np.sqrt(1 + (1.35 * np.sin(2 * pi * y)) ** 2)
    ser = .017 * (1 + .75 * np.abs(np.sin(2 * pi * V * 9))); m = np.maximum(m, ss(1.05, .9, d / ser) * ss(.12, .24, d / ser)); m = blur(m, .8)
    warp = .5 + .5 * np.sin(2 * pi * U * 256); weft = .5 + .5 * np.sin(2 * pi * V * 341); save('damask', sat(.10 + .76 * m * (.84 + .16 * weft) + .12 * (1 - m) * warp), 78)

def wood(W, H, tone, dark, along=1):  # 纹理沿 v 方向
    g = fbm(W, H, 5, 5, .55, 1, 14); ring = .5 + .5 * np.sin(fbm(W, H, 2, 3, .5, 1, 9) * 5 + grid(W, H)[0] * 2 * pi * 3); pore = ss(1.3, 2.6, fbm(W, H, 90, 2, .5, .7, 14)); t = sat(.45 + .17 * g + .22 * (ring - .5)); c = mix(np.broadcast_to(col(*dark), (H, W, 3)), col(*tone), t); return c * (1 - .28 * pore[..., None])

def marble():
    S = 1024; u, v = grid(S, S)
    def veins(k, base, sharp, wob): w1 = fbm(S, S, base, 6, .55); return np.exp(-np.abs(np.sin(pi * (u * k[0] + v * k[1]) + wob * w1)) * sharp)
    cloud = fbm(S, S, 3, 5, .5); a = veins((2, 1), 3, 15, .75); b = veins((1, 3), 5, 30, 1.0); f = veins((4, 3), 6, 70, 1.6); fade = sat(.5 + .45 * fbm(S, S, 3, 3))
    c = np.broadcast_to(col(240, 236, 228), (S, S, 3)); c = mix(c, col(206, 201, 194), sat(.35 + .25 * cloud) * .8); c = mix(c, col(132, 126, 122), sat(a * (.35 + .65 * fade)) * .8); c = mix(c, col(176, 148, 108), sat(b * (1 - fade)) * .6); c = mix(c, col(150, 146, 142), sat(f * fade) * .35); save('marble', c, 80)

def plaster():
    S = 512; h = .6 * fbm(S, S, 6, 4) + .5 * fbm(S, S, 40, 3) + .5 * blur(np.abs(fbm(S, S, 14, 2, .5, 3, 1)), 1); save('plaster_n', normal(h, .22), 80)

def brocade():  # 裱绫：龟背锦地 + 小团花
    S = 512; u, v = grid(S, S); k = 4; x, y = u * k, v * k
    hexd = np.abs(np.cos(pi * 2 * x)) + np.abs(np.cos(pi * 2 * y)); lat = ss(.10, .03, np.abs(hexd - 1)); o = np.zeros((S, S))
    for ox, oy in ((.5, .5), (0, 0)):
        X = ((x + ox) % 1 - .5); Y = ((y + oy) % 1 - .5); r = np.hypot(X, Y); t = np.arctan2(Y, X); o = np.maximum(o, ss(1.03, .95, r / (.17 * (1 + .22 * np.cos(6 * t)))) * (1 - ss(.02, .01, np.abs(r - .065)))); 
    m = blur(np.maximum(lat * .55, o), .8); th = .5 + .5 * np.sin(2 * pi * u * 128) * np.sin(2 * pi * v * 128); save('brocade', sat(.60 + .20 * m + .08 * (th - .5)), 80)

import sys
for f in (gilt, damask, marble, plaster, brocade):
    if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]: f()
