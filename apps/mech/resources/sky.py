"""App 版自己生成的银河和环带行星（网页版用的两张是 CC BY / BY-SA，不装进 App）：python3 resources/sky.py"""
import numpy as np, cv2, os
H = os.path.dirname(os.path.abspath(__file__)) + "/"
def cube(n, rng): return rng.random((n, n, n)).astype(np.float32)
def noise(P, f, L):  # 球面上的三维噪声：左右接得上，两极不挤
    n = L.shape[0]; q = P * f + 100; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (t[..., 0] if a else 1 - t[..., 0]) * (t[..., 1] if b else 1 - t[..., 1]) * (t[..., 2] if c else 1 - t[..., 2]); o = o + w * L[(i[..., 0] + a) % n, (i[..., 1] + b) % n, (i[..., 2] + c) % n]
    return o
def fbm(P, f, k, L): return sum(noise(P + j * 7.3, f * 2.03 ** j, L) * 0.5 ** (j + 1) for j in range(k)) / (1 - 0.5 ** k)
def sphere(w, h):
    lo = (np.arange(w) + .5) / w * 2 * np.pi - np.pi; la = np.pi / 2 - (np.arange(h) + .5) / h * np.pi; lo, la = np.meshgrid(lo, la)
    return lo, la, np.dstack([np.cos(la) * np.cos(lo), np.sin(la), np.cos(la) * np.sin(lo)]).astype(np.float32)
def ramp(x, S): xs = [s[0] for s in S]; return np.dstack([np.interp(x, xs, [s[1][c] for s in S]) for c in range(3)])
def save(name, rgb, small):
    im = (np.clip(rgb, 0, 1) * 255 + np.random.default_rng(1).random(rgb.shape) - .5).clip(0, 255).round().astype(np.uint8)[..., ::-1]
    cv2.imwrite(H + name + ".webp", im, [cv2.IMWRITE_WEBP_QUALITY, 90]); cv2.imwrite(H + name + "_s.webp", cv2.resize(im, small, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 88])
def milky(w, h, small):
    R = np.random.default_rng(42); L = cube(64, R); lo, la, P = sphere(w, h); c = np.exp(-(lo / .85) ** 2)  # 中间是银心
    b = la + (fbm(P, 2.2, 3, L) - .5) * .16; wd = .20 + .17 * c; band = np.exp(-np.abs(b / wd) ** 1.6) * (.34 + .66 * c) * (.55 + .9 * fbm(P, 7, 5, L))
    core = np.exp(-((lo / .34) ** 2 + (la / .17) ** 2)) * .55; d = 1 - np.abs(fbm(P, 4.5, 6, L) - .5) * 2; dust = np.clip((d - .74) * 4.6, 0, 1) * np.exp(-(b / (wd * .62)) ** 2)
    rift = np.exp(-((b - .012 * np.sin(lo * 5)) / (.024 + .03 * fbm(P, 6, 4, L))) ** 2) * (.35 + .65 * np.exp(-(lo / 1.5) ** 2)); I = (band * .95 + core) * (1 - .82 * np.clip(dust + rift * .8, 0, 1)) + .012
    warm = np.clip(core * 1.5 + c * .5, 0, 1)[..., None]; col = I[..., None] * (warm * np.array([1.0, .84, .66]) + (1 - warm) * np.array([.72, .82, 1.0]))
    neb = np.clip(fbm(P, 15, 4, L) - .63, 0, 1) * 5 * np.exp(-(b / .09) ** 2); col += neb[..., None] * np.array([.30, .07, .13]) * .6
    st = np.zeros((h, w, 3), np.float32); N = w * h // 95; u = R.random(N * 3); v = R.random(N * 3); y = (np.arccos(1 - 2 * v) / np.pi * h).astype(int).clip(0, h - 1); x = (u * w).astype(int).clip(0, w - 1); keep = R.random(N * 3) < .16 + 1.6 * I[y, x]; x, y = x[keep], y[keep]
    m = R.random(len(x)) ** 9 * .85 + .05; tint = np.stack([1 - .25 * R.random(len(x)), np.full(len(x), .93), 1 - .3 * R.random(len(x))], 1); np.maximum.at(st, (y, x), (m[:, None] * tint).astype(np.float32)); st = st + cv2.GaussianBlur(st, (0, 0), .8) * .8
    save("milky", col * .9 + st, small)
def giant(w, h, small):  # 气态行星：纬向云带、剪切出来的涡卷、几个椭圆风暴
    R = np.random.default_rng(9); L = cube(64, R); lo, la, P = sphere(w, h); S = [(-.38, .9, .15, .075, 1), (.46, -1.6, .06, .032, -1), (.30, 1.9, .05, .026, -1), (-.62, -.5, .055, .03, 1), (-.60, 2.5, .04, .022, -1)]; X, Y = lo.copy(), la.copy(); spot = 0
    for y0, x0, rx, ry, s in S:
        dx = (lo - x0 + np.pi) % (2 * np.pi) - np.pi; dy = la - y0; r = np.sqrt((dx / rx) ** 2 + (dy / ry) ** 2); a = 2.6 * s * np.exp(-(r / 1.1) ** 2); X += -dx + (dx * np.cos(a) - dy * rx / ry * np.sin(a)); Y += -dy + (dy * np.cos(a) + dx * ry / rx * np.sin(a)); spot = np.maximum(spot, np.exp(-(r * .95) ** 4) * (1 if rx > .1 else .55)); Y += np.sign(dy) * .018 * np.exp(-((r - 1.25) / .5) ** 2)
    Q = np.dstack([np.cos(Y) * np.cos(X), np.sin(Y) * 1.0, np.cos(Y) * np.sin(X)]).astype(np.float32); St = Q * np.array([1, 4.2, 1], np.float32); w1 = fbm(St, 3.2, 5, L) - .5; w2 = fbm(St + 9 + w1[..., None] * .9, 7.5, 5, L) - .5; y = Y + w1 * .085 + w2 * .05
    b = .5 + .30 * np.sin(y * 17 + .6) + .16 * np.sin(y * 31 + 2.1) + .08 * np.sin(y * 57); b = b + w2 * .42 + (fbm(St + w2[..., None] * 1.4, 17, 4, L) - .5) * .30; b = b * np.interp(np.abs(la), [0, .8, 1.25, 1.57], [1, 1, .7, .5]) + np.interp(np.abs(la), [0, .8, 1.25, 1.57], [0, 0, .13, .2])
    col = ramp(b, [(0, (.36, .22, .15)), (.25, (.58, .38, .25)), (.45, (.76, .58, .42)), (.65, (.88, .77, .62)), (.85, (.95, .90, .80)), (1.1, (.98, .96, .90))]); sp = ramp(np.clip(b, 0, 1), [(0, (.55, .24, .14)), (1, (.84, .52, .36))]); k = spot[..., None] * .8; col = col * (1 - k) + sp * k
    pole = np.clip((np.abs(la) - .95) / .5, 0, 1)[..., None] * .5; save("jupiter", col * (1 - pole) + col.mean(2, keepdims=True) * np.array([.80, .84, .90]) * pole, small)
if __name__ == "__main__":
    a = cv2.imread(H + "../../../worlds/cosmos/assets/milky.webp").shape; s = cv2.imread(H + "../../../worlds/cosmos/assets/milky_s.webp").shape; milky(a[1], a[0], (s[1], s[0]))
    a = cv2.imread(H + "../../../worlds/cosmos/assets/jupiter.webp").shape; s = cv2.imread(H + "../../../worlds/cosmos/assets/jupiter_s.webp").shape; giant(a[1], a[0], (s[1], s[0]))
