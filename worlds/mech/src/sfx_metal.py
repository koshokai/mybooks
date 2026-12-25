#!/usr/bin/env python3
# 地面版的「重金属」声音层：numpy 合成（原创）。叠在原来的音效下面，给砍中、落地、脚步、爆炸补上金属声和低频。
# 用法：python3 src/sfx_metal.py [--out DIR]  → hit.mp3 + hit.json
import numpy as np, sys, os, json, subprocess
from scipy.signal import butter, sosfilt
SR = 44100; rng = np.random.default_rng(41)
OUT = os.path.abspath(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else os.path.join(os.path.dirname(os.path.abspath(__file__)), "../assets/audio")
T = lambda d: np.arange(int(d * SR)) / SR
filt = lambda x, f, k="low", o=2: sosfilt(butter(o, np.clip(np.array(f) / (SR / 2), 1e-4, .99), k, output="sos"), x)
sat = lambda x, g: np.tanh(x * g) / np.tanh(g)
noise = lambda d: rng.standard_normal(int(d * SR))
dec = lambda d, a, t: np.minimum(1, T(d) / a) * np.exp(-np.maximum(0, T(d) - a) / t)
def drop(f0, f1, d, c, tau):  # 低频重锤：音高往下掉，带一点饱和，手机小喇叭也能听出「咚」
    t = T(d); f = f1 + (f0 - f1) * np.exp(-t * c); return np.sin(2 * np.pi * np.cumsum(f) / SR) * dec(d, .002, tau)
def plate(f, d, n, tau, bright, spread=.012):  # 钢板：一组不成整数倍的共振，高的先停
    t = T(d); y = np.zeros(len(t)); r = (1, 1.59, 2.14, 2.76, 3.42, 4.18, 5.40, 6.77, 8.93, 10.7, 13.1)[:n]
    for i, k in enumerate(r):
        for s in (-1, 1): y += np.sin(2 * np.pi * f * k * (1 + s * spread * rng.random()) * t + rng.random() * 6.28) * np.exp(-t / (tau / (1 + i * .42))) * (bright ** i)
    return y / np.abs(y).max()
def rattle(d, n, lo, hi):  # 落下来的碎片
    y = np.zeros(int(d * SR))
    for i in range(n):
        q = plate(rng.uniform(lo, hi), .16, 5, .03, .8) * rng.uniform(.2, 1); a = int((.06 + .8 * rng.random() ** 1.4) * (d - .2) * SR); y[a:a + len(q)] += q * (1 - a / len(y))
    return y
def fin(x, pk, d): n = int(.02 * SR); x = filt(x, 28, "high"); x[-n * 3:] *= np.linspace(1, 0, n * 3) ** 2; return x / np.abs(x).max() * pk
S = {}
d = .62; S["clang"] = fin(sat(drop(150, 58, d, 26, .10) * .95 + plate(296, d, 11, .16, .9) * 1.25 + filt(noise(d), (1400, 8200), "band") * dec(d, .0008, .013) * .9 + filt(noise(d), (180, 900), "band") * dec(d, .001, .045) * .9, 1.9), .92, d)
d = .66; S["clang_b"] = fin(sat(drop(140, 54, d, 24, .11) * .95 + plate(251, d, 11, .18, .9) * 1.25 + filt(noise(d), (1200, 7600), "band") * dec(d, .0008, .015) * .9 + filt(noise(d), (160, 850), "band") * dec(d, .001, .05) * .9, 1.9), .92, d)
d = 1.25; S["clang2"] = fin(sat(drop(150, 44, d, 15, .2) * 1.15 + plate(173, d, 11, .36, .92) * 1.35 + filt(noise(d), (900, 7000), "band") * dec(d, .0008, .022) + filt(noise(d), (90, 700), "band") * dec(d, .001, .11) * 1.1, 2.1) + rattle(d, 7, 900, 2600) * .22, .95, d)
d = .95; S["stomp"] = fin(sat(drop(140, 42, d, 14, .17) * 1.35 + filt(noise(d), 420) * dec(d, .001, .09) * 3.4 + plate(137, d, 9, .17, .84) * .85 + filt(noise(d), (500, 3200), "band") * dec(d, .001, .03) * .6, 2.2) + rattle(d, 6, 500, 1500) * .16, .95, d)
for n, f in (("foot", 1), ("foot_b", .92)): d = .34; S[n] = fin(sat(drop(120 * f, 52 * f, d, 22, .065) * 1.1 + filt(noise(d), 600) * dec(d, .001, .032) * 2.4 + plate(193 * f, d, 8, .075, .84) * .75 + filt(noise(d), (1500, 5000), "band") * dec(d, .001, .008) * .4, 1.8), .85, d)
d = 1.9; S["sub"] = fin(sat(drop(110, 34, d, 6, .42) * 1.5 + filt(noise(d), 200) * dec(d, .004, .4) * 5.5 + filt(noise(d), (170, 900), "band") * dec(d, .002, .24) * 1.7, 2.0), .95, d)
d = 1.35; b = filt(noise(d), 300) * dec(d, .002, .24) * 4.2; S["mboom"] = fin(sat(drop(140, 40, d, 10, .2) * 1.2 + b + filt(noise(d), (260, 2400), "band") * dec(d, .001, .1) * 2.2 + filt(noise(d), (2400, 9000), "band") * dec(d, .0006, .022) * 1.1, 2.2) + rattle(d, 11, 700, 2800) * .2, .95, d)
if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); gap = np.zeros(int(.06 * SR)); out, meta, p = [gap], {}, len(gap)
    for k, x in S.items(): meta[k] = [round(p / SR, 4), round(len(x) / SR + .02, 3)]; out += [x, gap]; p += len(x) + len(gap)
    y = np.concatenate(out); f = os.path.join(OUT, "hit.mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "112k", f], input=(np.clip(y, -1, 1) * 32767).astype("<i2").tobytes(), check=True)
    json.dump(meta, open(os.path.join(OUT, "hit.json"), "w"), separators=(",", ":"))
    for k, x in S.items():
        P = np.abs(np.fft.rfft(x)) ** 2; F = np.fft.rfftfreq(len(x), 1 / SR); s = P.sum(); print(f"{k:8} {len(x) / SR:.2f}s 峰 {np.abs(x).max():.2f} RMS {20 * np.log10(np.sqrt((x ** 2).mean())):.1f}  <80Hz {P[F < 80].sum() / s:.0%}  80-300 {P[(F >= 80) & (F < 300)].sum() / s:.0%}  300-2k {P[(F >= 300) & (F < 2000)].sum() / s:.0%}  >2k {P[F >= 2000].sum() / s:.0%}")
    print(round(len(y) / SR, 1), "秒", os.path.getsize(f) // 1024, "KB")
