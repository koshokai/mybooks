#!/usr/bin/env python3
# 三台机体的开火声：numpy 合成（原创）。澜 = 清脆的光束；燧 = 重炮；霆 = 超级加特林的连射声、启动、停转。
# 用法：python3 src/sfx_guns.py [--out DIR]  → gun.mp3 + gun.json
import numpy as np, sys, os, json, subprocess, tempfile
from scipy.signal import butter, sosfilt
SR = 44100; rng = np.random.default_rng(77)
OUT = os.path.abspath(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else os.path.join(os.path.dirname(os.path.abspath(__file__)), "../assets/audio")
T = lambda d: np.arange(int(d * SR)) / SR
filt = lambda x, f, k="low", o=2: sosfilt(butter(o, np.clip(np.array(f) / (SR / 2), 1e-4, .99), k, output="sos"), x)
sat = lambda x, g: np.tanh(x * g) / np.tanh(g)
noise = lambda d: rng.standard_normal(int(d * SR))
dec = lambda d, a, t: np.minimum(1, T(d) / a) * np.exp(-np.maximum(0, T(d) - a) / t)
sweep = lambda f: np.sin(2 * np.pi * np.cumsum(f) / SR)
def drop(f0, f1, d, c, tau): t = T(d); return sweep(f1 + (f0 - f1) * np.exp(-t * c)) * dec(d, .0015, tau)
def plate(f, d, n, tau, bright):
    t = T(d); y = np.zeros(len(t)); r = (1, 1.59, 2.14, 2.76, 3.42, 4.18, 5.40, 6.77, 8.93, 10.7, 13.1)[:n]
    for i, k in enumerate(r): y += np.sin(2 * np.pi * f * k * t + rng.random() * 6.28) * np.exp(-t / (tau / (1 + i * .42))) * bright ** i
    return y / np.abs(y).max()
def put(y, x, at, g=1): a = int(at * SR); n = min(len(x), len(y) - a); y[a:a + n] += x[:n] * g
def fin(x, pk, fade=.02): n = int(fade * SR); x = filt(x, 26, "high"); x[-n:] *= np.linspace(1, 0, n) ** 2; return x / np.abs(x).max() * pk
S = {}
# 澜：两把枪音高略有差别，左右交替时听得出是两把
for name, k in (("w_lan", 1.0), ("w_lan_b", .86)):
    d = .26; t = T(d); f = 340 * k + 2700 * k * np.exp(-t * 46)
    S[name] = fin(sat(sweep(f + 420 * np.sin(2 * np.pi * 1370 * k * t) * np.exp(-t * 40)) * dec(d, .0006, .032) * 1.2 + sweep(f * 2.01) * dec(d, .0006, .018) * .5 + drop(210, 74, d, 34, .035) * .9 + filt(noise(d), (3200, 12000), "band") * dec(d, .0004, .010) * .9 + filt(noise(d), (900, 3000), "band") * dec(d, .002, .045) * .22, 1.7), .86)
d = .2; t = T(d); S["w_lan_hit"] = fin(filt(noise(d), (2400, 11000), "band") * dec(d, .0005, .03) * (.5 + .5 * np.sign(np.sin(2 * np.pi * 96 * t))) + sweep(1500 + 1900 * np.exp(-t * 60)) * dec(d, .0005, .02) * .7 + drop(260, 120, d, 40, .03) * .6, .62)
# 燧：先是炸开的一声，再是低频推过来，最后炮闩咔嗒一下
def cannon(d):
    y = sat(drop(118, 30, d, 9, .26) * 1.9 + drop(230, 58, d, 26, .07) * 1.2 + filt(noise(d), (700, 9000), "band") * dec(d, .0004, .022) * 2.0 + filt(noise(d), (70, 620), "band") * dec(d, .001, .19) * 3.0 + filt(noise(d), 160) * dec(d, .004, .36) * 4.2, 2.6)
    return y
d = 1.35; y = cannon(d); put(y, plate(212, .4, 9, .10, .86), .27, .20); put(y, filt(noise(.05), (1500, 7000), "band") * dec(.05, .0005, .008), .27, .34); put(y, plate(158, .4, 9, .12, .84), .41, .22); put(y, filt(noise(.05), (1200, 6000), "band") * dec(.05, .0005, .009), .41, .36); S["w_sui"] = fin(y, .97, .2)
d = 1.5; y = sat(drop(96, 27, d, 7, .34) * 2.0 + filt(noise(d), (500, 6500), "band") * dec(d, .001, .045) * 1.6 + filt(noise(d), 340) * dec(d, .003, .42) * 4.4, 2.4)
for i in range(9): put(y, plate(rng.uniform(700, 2300), .18, 5, .03, .8), .12 + .9 * rng.random() ** 1.3, .10 * rng.uniform(.4, 1))
S["w_sui_hit"] = fin(y, .92, .25)
# 霆：每发都是「砰 + 啪」，一秒二十二发连成一片；叠电机的啸声
def round_(v):
    d = .15; return sat(drop(172 * v, 54, d, 36, .032) * 1.7 + filt(noise(d), (900, 8200), "band") * dec(d, .0003, .0075) * 1.7 + filt(noise(d), (130, 900), "band") * dec(d, .0006, .024) * 2.0 + plate(430 * v, d, 7, .018, .8) * .35, 2.6)
STEP = .0455; n = 6; body = n * STEP; d = body + .17; y = np.zeros(int(d * SR)); one = [round_(v) for v in (1, .94, 1.05)]
for i in range(n): put(y, one[i % 3], i * STEP, rng.uniform(.9, 1))
t = T(d); y += (sweep(np.full(len(t), 372.)) + .6 * sweep(np.full(len(t), 746.)) + .3 * sweep(np.full(len(t), 1490.))) * .075 * np.minimum(1, t / .02) * np.minimum(1, np.maximum(0, d - t) / .15); y += filt(noise(d), 130) * np.minimum(1, t / .03) * np.exp(-np.maximum(0, t - body) / .05) * 1.6; S["w_ting"] = fin(y, .95, .08)
d = .4; y = np.zeros(int(d * SR)); put(y, round_(.82), 0, 1.0); y += filt(noise(d), 240) * dec(d, .001, .09) * 1.4; S["w_ting_one"] = fin(y, .92, .08)
def motor(d, a, b, up):
    t = T(d); u = t / d; f = a + (b - a) * (1 - (1 - u) ** 2 if up else u ** .6); w = sweep(f) + .6 * sweep(f * 2.003) + .35 * sweep(f * 4.01) + .2 * sweep(f * 7.98); return filt(w, 5200) * (.35 + .65 * (u if up else 1 - u) ** 1.2)
d = .34; S["w_ting_up"] = fin(motor(d, 90, 372, True) + filt(noise(d), (600, 3200), "band") * (T(d) / d) * .14 + 0, .5, .05)
d = 1.15; y = motor(d, 372, 62, False) * .5 + filt(noise(d), 190) * dec(d, .002, .22) * 2.6
for i in range(12): put(y, plate(rng.uniform(2100, 4300), .16, 5, .035, .8), .05 + .8 * (i + rng.random()) / 12, .16 * rng.uniform(.4, 1))
S["w_ting_end"] = fin(y, .6, .2)
d = .13; S["w_ting_hit"] = fin(plate(rng.uniform(1500, 1700), d, 8, .022, .85) * .8 + filt(noise(d), (2200, 9500), "band") * dec(d, .0003, .009) + drop(240, 110, d, 50, .02) * .7, .6)
gap = np.zeros(int(.08 * SR)); parts, M, at = [gap], {}, len(gap)
for k, x in S.items(): M[k] = [round(at / SR, 4), round(len(x) / SR, 4)]; parts += [x, gap]; at += len(x) + len(gap)
pcm = (np.concatenate(parts) * 32767).astype("<i2").tobytes(); os.makedirs(OUT, exist_ok=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "112k", os.path.join(OUT, "gun.mp3")], input=pcm, check=True)
json.dump(M, open(os.path.join(OUT, "gun.json"), "w")); print({k: v[1] for k, v in M.items()}, round(at / SR, 1), "s", os.path.getsize(os.path.join(OUT, "gun.mp3")) // 1024, "KB")
