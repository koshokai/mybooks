#!/usr/bin/env python3
# 太空关配乐：纯 numpy 合成（原创）。六首共用一个上行动机「0-2-4 | 3-4-6-7」和 3+3+2 节奏。
#   python audio_space.py            -> out/s_deck.mp3 s_cruise.mp3 s_battle.mp3 s_ace.mp3 s_final.mp3 s_dawn.mp3
#   python audio_space.py battle ace -> 只渲染指定的几首；--wav 同时输出 out/<name>.wav（分析用）；--out DIR 改输出目录
# 循环方式与 js/audio.js 一致：文件 = 循环末尾 0.1 s + 整段循环 + 循环开头 0.1 s，播放器在 [0.125, 时长-0.075] 之间循环。
# 所有音符尾音、混响、延迟、限幅器都按「环形」处理（尾巴折回开头），所以接缝处波形本身就是连续的。
import numpy as np, os, sys, subprocess, re, time
from scipy.signal import butter, sosfilt
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.fft import rfft, irfft

SR = 44100
rng = np.random.default_rng(2187)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
MIN = (0, 2, 3, 5, 7, 8, 10); MAJ = (0, 2, 4, 5, 7, 9, 11)

# ---------------------------------------------------------------- 基础
def ar(d): return np.arange(int(round(d * SR))) / SR
def nz(d): return rng.standard_normal(int(round(d * SR)))
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def sos(f, k="low", o=2): return butter(o, np.clip(np.asarray(f, float) / (SR / 2), 1e-4, 0.98), k, output="sos")
def filt(x, f, k="low", o=2): return sosfilt(sos(f, k, o), x, axis=-1)
def sat(x, g=2.0): return np.tanh(x * g) / np.tanh(g)
def fade(x, ms=5):
    n = min(x.shape[-1], int(ms * SR / 1000)); x = x.copy(); x[..., -n:] *= np.linspace(1, 0, n); return x
def pit(root, sc, d):  # 音阶级数 -> midi；x.5 表示升半音
    i = int(np.floor(d)); return root + sc[i % 7] + 12 * (i // 7) + (1 if d != i else 0)
def saw(f, n, ph0=0.0):  # polyBLEP 锯齿，f 可为标量或逐样本数组
    if np.ndim(f) == 0: dt = np.full(n, f / SR); ph = (ph0 + dt * np.arange(n)) % 1.0
    else: dt = np.asarray(f, float)[:n] / SR; ph = (ph0 + np.cumsum(dt) - dt) % 1.0
    y = 2 * ph - 1
    m = ph < dt; t = ph[m] / dt[m]; y[m] -= t + t - t * t - 1
    m = ph > 1 - dt; t = (ph[m] - 1) / dt[m]; y[m] -= t * t + t + t + 1
    return y
def pulse(f, n, pw=0.5): p = rng.random(); return (saw(f, n, p) - saw(f, n, p + pw)) * 0.7
def ssaw(f, n, voices=5, det=14.0, width=0.8):  # 超级锯齿（立体声）
    out = np.zeros((2, n))
    for i in range(voices):
        u = 2 * i / (voices - 1) - 1 if voices > 1 else 0.0
        y = saw(f * 2 ** (det * u / 1200), n, rng.random()); a = (u * width * (1 if i % 2 else -1) + 1) * np.pi / 4
        out[0] += y * np.cos(a); out[1] += y * np.sin(a)
    return out / np.sqrt(voices) * 1.2
def adsr(n, a=0.005, d=0.1, s=0.6, r=0.03):
    t = np.arange(n) / SR; e = np.minimum(1, t / a) * (s + (1 - s) * np.exp(-np.maximum(0, t - a) / d))
    k = min(n, max(1, int(r * SR))); e[-k:] *= np.linspace(1, 0, k); return e
def sw(f0, f1, tau, d): t = ar(d); return 2 * np.pi * (f1 * t + (f0 - f1) * tau * (1 - np.exp(-t / tau)))

_C = {}
def cached(fn):
    def w(*a):
        k = (fn.__name__,) + a
        if k not in _C: _C[k] = fn(*a)
        return _C[k]
    return w

# ---------------------------------------------------------------- 乐器（midi, 秒）
@cached
def bass(m, d):  # 失真贝斯：基频 + 100–400 Hz 的泛音层，手机喇叭也听得到
    f = hz(m); n = int(d * SR); x = saw(f, n, 0.1) + 0.7 * pulse(f, n, 0.35) + 0.5 * saw(f * 2.005, n, 0.3)
    lo = filt(x, 420); e = np.exp(-np.arange(n) / SR / 0.09); y = lo + (filt(x, 2600) - lo) * (0.35 + 0.65 * e)
    y = sat(y * 1.2, 3.0) + 0.9 * np.sin(2 * np.pi * f * np.arange(n) / SR)
    y += filt(sat(saw(f * 2, n, 0.6) * 3, 2), (140, 520), "band") * 0.55
    return y * adsr(n, 0.003, 0.12, 0.75, 0.012)
@cached
def subb(m, d):
    f = hz(m); n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) + 0.35 * sat(np.sin(2 * np.pi * f * t) * 3, 1) + 0.2 * np.sin(4 * np.pi * f * t)) * adsr(n, 0.01, 0.3, 0.8, 0.03)
@cached
def pbass(m, d):  # 低音脉冲（甲板 / 巡航）
    f = hz(m); n = int(d * SR); x = saw(f, n, 0.2) + pulse(f * 2, n, 0.3) * 0.6
    lo = filt(x, 300); e = np.exp(-np.arange(n) / SR / 0.06); y = lo + (filt(x, 1800) - lo) * e
    return sat(y * 1.5, 2) * adsr(n, 0.003, 0.09, 0.45, 0.012) + np.sin(2 * np.pi * f * np.arange(n) / SR) * adsr(n, 0.003, 0.1, 0.6, 0.012) * 0.7
@cached
def chug(m, d, mute):  # 强力和弦（根 + 五度 + 八度），重失真，左右各一轨
    n = int(d * SR); out = np.zeros((2, n))
    for c in (0, 1):
        x = sum(saw(hz(m + s) * (1 + (rng.random() - 0.5) * 0.006), n, rng.random()) * g for s, g in ((0, 1), (7, 0.8), (12, 0.6)))
        x = filt(sat(filt(x, 90, "high") * 2.2, 5.0), (110, 4200 if not mute else 1700), "band")
        x += filt(x, (900, 2600), "band") * 0.5
        out[c] = x * (adsr(n, 0.002, 0.045, 0.22, 0.01) if mute else adsr(n, 0.002, 0.2, 0.8, 0.015))
    return out
@cached
def riffv(m, d):  # 咬人的失真主奏（riff 用）
    f = hz(m); n = int(d * SR); x = pulse(f, n, 0.28) + saw(f * 1.004, n, 0.5) + 0.5 * saw(f * 0.5, n, 0.2)
    return filt(sat(x * 2, 4), (180, 5200), "band") * adsr(n, 0.002, 0.07, 0.55, 0.012)
@cached
def lead(m, d):  # 高亢主旋律：超级锯齿 + 延迟颤音
    f = hz(m); n = int(d * SR); t = np.arange(n) / SR
    fr = f * 2 ** (0.22 * np.clip((t - 0.16) / 0.2, 0, 1) * np.sin(2 * np.pi * 5.6 * t) / 12)
    out = np.zeros((2, n))
    for i, c in enumerate((-13, -5, 0, 6, 12)):
        y = saw(fr * 2 ** (c / 1200), n, rng.random()); a = (0.7 * (i - 2) / 2 + 1) * np.pi / 4; out[0] += y * np.cos(a); out[1] += y * np.sin(a)
    out = out / 2 + 0.35 * pulse(f / 2, n, 0.4)
    out = filt(sat(out * 1.1, 1.6), 6200) + filt(out, 2500, "high") * 0.25
    return out * adsr(n, 0.008, 0.25, 0.8, 0.04)
@cached
def soft(m, d):  # 柔一点的方波主奏（巡航 / 黎明）
    f = hz(m); n = int(d * SR); t = np.arange(n) / SR
    fr = f * 2 ** (0.15 * np.clip((t - 0.2) / 0.25, 0, 1) * np.sin(2 * np.pi * 5.2 * t) / 12)
    x = saw(fr, n, 0.1) - saw(fr, n, 0.6) + 0.5 * saw(fr * 1.006, n, 0.3)
    return filt(x, 3400) * adsr(n, 0.012, 0.3, 0.7, 0.06) * 0.8
@cached
def pluck(m, d):
    f = hz(m); n = int(d * SR); x = saw(f, n, rng.random()) + 0.6 * pulse(f * 1.003, n, 0.4)
    lo = filt(x, 900); e = np.exp(-np.arange(n) / SR / 0.045); return (lo + (filt(x, 7000) - lo) * e) * adsr(n, 0.002, 0.11, 0.12, 0.01)
@cached
def stac(m, d):  # 断奏弦乐（固定音型）
    n = int(d * SR); x = ssaw(hz(m), n, 4, 11, 0.6); return filt(filt(x, 4600), 180, "high") * adsr(n, 0.005, 0.07, 0.22, 0.012)
@cached
def pad(m, d):
    n = int(d * SR); x = filt(ssaw(hz(m), n, 7, 20, 1.0), 2300); t = np.arange(n) / SR
    return x * np.minimum(1, np.minimum(t / 0.12, (n / SR - t) / 0.18))
@cached
def choir(m, d):  # 「啊」共振峰合唱垫
    n = int(d * SR); x = ssaw(hz(m), n, 6, 17, 1.0) + ssaw(hz(m) * 1.002, n, 3, 30, 0.6) * 0.5; t = np.arange(n) / SR
    y = sum(filt(x, (f * 0.86, f * 1.16), "band", 1) * g for f, g in ((640, 1.0), (1080, 0.6), (2550, 0.3), (3400, 0.12))) + filt(x, 420) * 0.35
    return y * np.minimum(1, np.minimum(t / 0.22, (n / SR - t) / 0.25)) * (1 + 0.12 * np.sin(2 * np.pi * 4.7 * t))
@cached
def brass(m, d):
    f = hz(m); n = int(d * SR); x = sum(saw(f * 2 ** (c / 1200), n, rng.random()) for c in (-8, 0, 8)) / 1.6 + 0.45 * saw(f / 2, n, 0.3)
    t = np.arange(n) / SR; e = np.minimum(1, t / 0.035) * (0.45 + 0.55 * np.exp(-t / 0.25)); lo = filt(x, 950)
    return sat((lo + (filt(x, 4300) - lo) * e) * 1.2, 1.5) * adsr(n, 0.012, 0.3, 0.75, 0.04)
@cached
def epno(m, d):  # FM 电钢 / 钟
    f = hz(m); n = int(d * SR); t = np.arange(n) / SR
    y = np.sin(2 * np.pi * f * t + 1.6 * np.exp(-t / 0.35) * np.sin(2 * np.pi * f * t)) + 0.25 * np.exp(-t / 0.06) * np.sin(2 * np.pi * f * 14 * t + 0.3)
    return fade(y * np.minimum(1, t / 0.003) * np.exp(-t / max(0.5, d * 0.6)), 30)

# ---------------------------------------------------------------- 鼓
def drums():
    K = {}
    d = 0.34; t = ar(d); body = np.sin(sw(215, 47, 0.034, d)) * np.exp(-t / 0.11); click = filt(nz(d), (2500, 9500), "band") * np.exp(-t / 0.004)
    K["kick"] = fade(sat(body * 1.6 + click * 0.55, 2.2) + filt(sat(body * 4, 3), (110, 380), "band") * np.exp(-t / 0.07) * 0.45)
    d = 0.4; t = ar(d); body = np.sin(sw(150, 44, 0.05, d)) * np.exp(-t / 0.16)
    K["kick2"] = fade(sat(body * 1.3 + filt(nz(d), (1500, 5000), "band") * np.exp(-t / 0.005) * 0.25, 1.6) + filt(sat(body * 3, 2), (100, 300), "band") * np.exp(-t / 0.08) * 0.3)
    d = 0.28; t = ar(d); tone = np.sin(sw(265, 185, 0.02, d)) * np.exp(-t / 0.05) + 0.5 * np.sin(sw(430, 330, 0.02, d)) * np.exp(-t / 0.035)
    K["sn"] = fade(sat(filt(nz(d), (1500, 9500), "band") * np.exp(-t / 0.075) * 0.95 + filt(nz(d), (350, 1800), "band") * np.exp(-t / 0.045) * 0.6 + tone * 0.9, 2.5))
    d = 0.15; t = ar(d); K["snt"] = fade(sat(filt(nz(d), (2000, 10000), "band") * np.exp(-t / 0.034) + np.sin(sw(320, 240, 0.015, d)) * np.exp(-t / 0.03) * 0.7, 2.0))
    d = 0.3; t = ar(d); e = sum(np.exp(-np.maximum(0, t - a) / 0.009) * (t >= a) for a in (0, 0.011, 0.023)) * 0.5 + np.exp(-np.maximum(0, t - 0.03) / 0.07) * (t >= 0.03)
    K["clap"] = fade(sat(filt(nz(d), (900, 5200), "band") * e, 1.5))
    K["rim"] = fade(filt(nz(0.06), (1200, 6000), "band") * np.exp(-ar(0.06) / 0.006) + np.sin(2 * np.pi * 1750 * ar(0.06)) * np.exp(-ar(0.06) / 0.012) * 0.6)
    K["hh"] = [fade(filt(nz(0.075), 7200, "high", 4) * np.exp(-ar(0.075) / 0.02)) for _ in range(4)]
    K["oh"] = fade(filt(nz(0.3), 6500, "high", 4) * np.exp(-ar(0.3) / 0.1))
    K["shk"] = fade(filt(nz(0.07), (5000, 11000), "band") * np.minimum(1, ar(0.07) / 0.012) * np.exp(-ar(0.07) / 0.02))
    d = 0.5; t = ar(d); K["ride"] = fade(sum(np.sign(np.sin(2 * np.pi * f * t + i)) for i, f in enumerate((3243, 4177, 5381, 6427, 7919))) * 0.12 * np.exp(-t / 0.16) + filt(nz(d), 8000, "high") * np.exp(-t / 0.05) * 0.6, 20)
    K["ride"] = filt(K["ride"], 4500, "high")
    d = 2.6; t = ar(d); e = np.exp(-t / 0.5) * 0.7 + np.exp(-t / 1.2) * 0.3
    K["crash"] = fade(np.stack([filt(nz(d), 3200, "high") * e + filt(nz(d), (700, 3200), "band") * np.exp(-t / 0.06) * 0.8 for _ in (0, 1)]), 200)
    def tom(f, dec=0.16, dd=0.5):
        t = ar(dd); return fade(sat(np.sin(sw(f * 1.9, f, 0.04, dd)) * np.exp(-t / dec) * 1.4 + filt(nz(dd), (200, 2500), "band") * np.exp(-t / 0.02) * 0.5, 1.8))
    K["tom"] = [tom(f) for f in (210, 165, 128, 98)]
    K["taiko"] = tom(64, 0.26, 0.8) + filt(tom(64, 0.26, 0.8), (150, 500), "band") * 0.6
    t = ar(1.8); K["boom"] = fade(sat(np.sin(sw(100, 31, 0.13, 1.8)) * np.exp(-t / 0.45) * 1.5 + filt(nz(1.8), 900) * np.exp(-t / 0.22) * 2, 1.6) + filt(nz(1.8), (300, 2000), "band") * np.exp(-t / 0.3) * 0.25, 100)
    return K
def riser(d, f0=350, oct_=4.3):  # 噪声扫频 + 上行锯齿
    n = int(d * SR); u = np.arange(n) / n; ph = 2 * np.pi * np.cumsum(f0 * 2 ** (u * oct_)) / SR
    y = np.stack([filt(nz(d)[:n], 500) * np.sin(ph + c) * 7 for c in (0, 1.3)]) + saw(110 * 2 ** (u * 2), n) * 0.25 * u
    return fade(filt(y, 250, "high") * u ** 2.2, 12)
def revc(d):
    n = int(d * SR); u = np.arange(n) / n; return fade(np.stack([filt(nz(d)[:n], 3500, "high") for _ in (0, 1)]) * u ** 3, 8)

# ---------------------------------------------------------------- 工程
class Song:
    def __init__(s, bpm, bars):
        s.bpm = bpm; s.q = 60 / bpm; s.bars = bars; s.n = int(round(bars * 4 * s.q * SR)); s.b = {}; s.kicks = []; s.cnt = {}
    def add(s, bus, x, beat, g=1.0, pan=0.0):  # 环形叠加：越过结尾的部分折回开头
        s.cnt[bus] = s.cnt.get(bus, 0) + 1; b = s.b.setdefault(bus, np.zeros((2, s.n))); pos = int(round(beat * s.q * SR)) % s.n
        if x.ndim == 1: a = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(a), x * np.sin(a)]) * 1.414
        x = x * g; m = x.shape[1]; off = 0
        while off < m:
            k = min(m - off, s.n - pos); b[:, pos:pos + k] += x[:, off:off + k]; off += k; pos = 0
    def pat(s, bus, smp, bar, p, g=1.0, pan=0.0, softg=0.4, kick=False):  # 'x' 重 'o' 轻 '.' 空
        for i, c in enumerate(p):
            if c in "xo":
                x = smp[rng.integers(len(smp))] if isinstance(smp, list) else smp
                s.add(bus, x, bar * 4 + i * 4 / len(p), g * (1 if c == "x" else softg) * (0.92 + 0.16 * rng.random()), pan)
                if kick and c == "x": s.kicks.append(bar * 4 + i * 4 / len(p))
    def mel(s, bus, fn, notes, bar0, root, sc, g=1.0, pan=0.0, gate=0.97):
        for b, d, l in notes: s.add(bus, fn(pit(root, sc, d), round(l * s.q * gate, 4)), bar0 * 4 + b, g, pan)
    def chord(s, bus, fn, bar, ch, base, g=1.0, beats=4.0, at=0.0, ext=()):  # 三和弦，摆在 base 附近
        r, qual = ch; ns = [r, r + (4 if qual == "M" else 3), r + 7] + [r + e for e in ext]
        for j, o in enumerate(ns):
            m = base + (o % 12); x = fn(m, round(beats * s.q * 1.0, 4)); s.add(bus, x, bar * 4 + at, g, (j - 1) * 0.4)
    def fill(s, K, bar, kind=1, g=1.0):  # kind1：后两拍；kind2：整小节
        steps = range(8, 16) if kind == 1 else range(0, 16)
        for i in steps:
            u = (i - steps[0]) / (len(steps) - 1); b = bar * 4 + i / 4
            if kind == 2 and i < 8: s.add("sn", K["sn"], b, g * (0.5 + 0.3 * u) * (1 if i % 2 == 0 else 0.6)); continue
            if i % 4 in (0, 1) or kind == 1 and i < 12: s.add("sn", K["sn"], b, g * (0.55 + 0.45 * u))
            else: s.add("tom", K["tom"][min(3, (i - 8) // 2)], b, g * (0.7 + 0.3 * u), (i - 12) * 0.12)
        s.add("kick", K["kick"], bar * 4 + (2 if kind == 1 else 0), 1.0); s.kicks.append(bar * 4 + (2 if kind == 1 else 0))
    def build(s, smp, bar0, nb, g=1.0, bus="sn"):  # 军鼓加速滚奏：8 分 -> 16 分 -> 32 分，渐强
        b = bar0 * 4.0; end = (bar0 + nb) * 4.0
        while b < end - 1e-6:
            u = (b - bar0 * 4) / (nb * 4); s.add(bus, smp, b, g * (0.3 + 0.7 * u ** 1.3)); b += 0.5 if u < 0.5 else 0.25 if u < 0.875 else 0.125
    def pump(s, depth=0.5, tau=0.11):  # 侧链：按真实底鼓位置压低
        idx = np.full(s.n, -1, dtype=np.int64); ks = np.unique((np.round(np.array(s.kicks) * s.q * SR).astype(np.int64)) % s.n)
        if not len(ks): return np.ones(s.n)
        idx[ks] = ks; last = np.maximum.accumulate(idx); dist = np.arange(s.n) - last; dist[last < 0] = np.arange(s.n)[last < 0] + s.n - ks[-1]
        return uniform_filter1d(1 - depth * np.exp(-dist / SR / tau), int(0.004 * SR), mode="wrap")

def cfilt(x, f, k="low", o=2, pre=SR // 2):  # 环形滤波：先接上循环末尾再滤，接缝无瞬态
    pre = min(pre, x.shape[-1]); return filt(np.concatenate([x[..., -pre:], x], -1), f, k, o)[..., pre:]
def cverb(x, dec=1.6, seed=3):  # 环形卷积混响（只出湿声）
    n = x.shape[1]; m = min(n, int(dec * 1.6 * SR)); r = np.random.default_rng(seed); t = np.arange(m) / SR
    ir = r.standard_normal((2, m)) * np.exp(-t * 6.9 / dec); ir = filt(filt(ir, 6500), 300, "high"); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
    ir = np.concatenate([np.zeros((2, int(0.018 * SR))), ir], 1)[:, :n]
    return irfft(rfft(x, axis=1) * rfft(ir, n, axis=1), n, axis=1)
def cdelay(x, t, fb=0.45, taps=4):  # 环形乒乓延迟（只出湿声）
    y = np.zeros_like(x); k = int(round(t * SR))
    for i in range(1, taps + 1): z = np.roll(x, k * i, axis=1) * fb ** i; y += z[::-1] if i % 2 else z
    return y
def lvl(x):  # 活跃电平：有声的 100 ms 窗里 RMS 的 90 分位（稀疏的总线不会被放大）
    w = SR // 10; m = x.shape[1] // w; r = np.sqrt((x[:, :m * w].reshape(2, m, w) ** 2).mean((0, 2))); r = r[r > r.max() * 0.03]; return max(1e-9, np.percentile(r, 90))
def mixdown(S, spec, dec=1.6, dly=0.75, verb=1.0):
    """spec: (总线, 目标 dB, 侧链深度, 混响送出, 延迟送出)"""
    y = np.zeros((2, S.n)); send = np.zeros((2, S.n)); P = {}
    if os.environ.get("AS_DEBUG"): print("  hits/bar:", "  ".join(f"{k} {v / S.bars:.1f}" for k, v in S.cnt.items()))
    for name, db, pm, rv, dl in spec:
        if name not in S.b: continue
        x = S.b[name]; x = x * (10 ** (db / 20) / lvl(x))
        if pm: P[pm] = P.get(pm) if pm in P else S.pump(pm); x = x * P[pm]
        if dl: x = x + cdelay(x, dly * S.q, 0.45) * dl
        y += x; send += x * rv
        if os.environ.get("AS_DEBUG"): print(f"  bus {name:6} rms {10 * np.log10((x ** 2).mean() + 1e-12):6.1f} dB  peak {20 * np.log10(np.abs(x).max() + 1e-9):6.1f} dB")
    return y + cverb(cfilt(send, 280, "high"), dec) * verb
def limit(y, ceil):  # 前视限幅（环形）：增益 = 最小值滤波 + 平滑，保证不过冲
    w = int(0.006 * SR) | 1; g = np.minimum(1, ceil / np.maximum(1e-9, np.abs(y).max(0)))
    g = uniform_filter1d(minimum_filter1d(g, w, mode="wrap"), w, mode="wrap"); g = np.minimum(g, uniform_filter1d(minimum_filter1d(g, int(0.08 * SR), mode="wrap"), int(0.08 * SR), mode="wrap") * 0.5 + g * 0.5)
    return y * g
def lufs(y):
    p = (np.clip(y.T, -1, 1) * 32767).astype("<i2").tobytes()
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "ebur128=framelog=quiet", "-f", "null", "-"], input=p, capture_output=True)
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr.decode())[-1])
def master(y, target, drive=1.0, ceil=0.82):
    y = cfilt(y, 30, "high"); y = y - y.mean(1, keepdims=True); g = 0.2 / np.sqrt((y ** 2).mean())
    for _ in range(5):  # 软削波 -> 限幅 -> 量 LUFS -> 调增益
        z = limit(np.tanh(y * g * drive) / drive * 1.0, ceil); L = lufs(z)
        if os.environ.get("AS_DEBUG"): u = y * g * drive; print(f"  master: LUFS {L:.1f}  pre-clip peak {20 * np.log10(np.abs(u).max()):.1f} dB  samples>0.7: {(np.abs(u) > 0.7).mean() * 100:.2f}%  clip+limit loss {10 * np.log10((z ** 2).mean() / ((y * g) ** 2).mean()):.2f} dB")
        if abs(L - target) < 0.15: break
        g *= 10 ** ((target - L) / 20 * 1.05)
    return z, L
def export(y, name, br="112k", wav=False):
    os.makedirs(OUT, exist_ok=True); p = int(0.1 * SR); path = os.path.join(OUT, name + ".mp3"); x = np.concatenate([y[:, -p:], y, y[:, :p]], 1)
    for _ in range(3):  # 编码后解码量峰值，超过 -1 dBFS 就整体压一点再编
        pcm = (np.clip(x.T, -1, 1) * 32767).astype("<i2").tobytes()
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "libmp3lame", "-b:a", br, path], input=pcm, check=True)
        dec = np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-f", "s16le", "-ac", "2", "-"], capture_output=True, check=True).stdout, "<i2") / 32768
        pk = 20 * np.log10(np.abs(dec).max())
        if os.environ.get("AS_DEBUG"): print("  encode peak", round(pk, 2))
        if pk <= -1.0: break
        x = x * 10 ** ((-1.25 - pk) / 20)
    if wav: subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", os.path.join(OUT, name + ".wav")], input=(np.clip(y.T, -1, 1) * 32767).astype("<i2").tobytes(), check=True)
    return path, pk

# ---------------------------------------------------------------- 共用主题（音阶级数；拍, 级, 时值）
MOTIF = [(0, 0, .75), (.75, 2, .75), (1.5, 4, 1), (2.5, 3, .5), (3, 4, .75), (3.75, 6, .75), (4.5, 7, 1.5), (6, 6, .5), (6.5, 4, .5), (7, 6, 1)]
ANSWER = [(0, 7, .75), (.75, 6, .75), (1.5, 4, 1), (2.5, 2, .5), (3, 4, 1), (4, 3, .75), (4.75, 4, .75), (5.5, 6, 1.5), (7, 4, 1)]
ANSWER_MAJ = [(0, 7, .75), (.75, 6, .75), (1.5, 4, 1), (2.5, 2, .5), (3, 4, 1), (4, 3, .75), (4.75, 4, .75), (5.5, 5, 1.5), (7, 4, 1)]
CH_A = [(0, 0, .75), (.75, 2, .75), (1.5, 4, 2.5), (4, 3, .75), (4.75, 4, .75), (5.5, 6, 2.5), (8, 7, 2.5), (10.5, 6, .75), (11.25, 4, .75), (12, 6, 1.5), (13.5, 4, 1), (14.5, 2, 1.5)]
CH_B = [(0, 2, .75), (.75, 4, .75), (1.5, 7, 2.5), (4, 6, .75), (4.75, 7, .75), (5.5, 8, 2.5)]
def riff_semis(ch, key_sc):  # 16 步 riff（相对和弦根音的半音）；不在调内的四度 / 小七度换成五度
    r, qual = ch; T = 4 if qual == "M" else 3; f4 = 5 if (r + 5) % 12 in key_sc else 7; b7 = -2 if (r - 2) % 12 in key_sc else 7
    return [0, None, 0, T, None, 0, f4, None, 0, 7, None, f4, T, None, b7, 0]
def bass_m(lo, r): return lo + (r % 12)
def hats16(S, K, bar, g=1.0, open_=True):
    for i in range(16): S.add("hat", K["hh"][i % 4], bar * 4 + i / 4, g * (1.0 if i % 4 == 0 else 0.75 if i % 2 == 0 else 0.5) * (0.9 + 0.2 * rng.random()), 0.25)
    if open_:
        for i in (2, 6, 10, 14): S.add("hat", K["oh"], bar * 4 + i / 4, g * 0.75, -0.25)
def section_fx(S, K, bar, big=True, rise=2):  # 段首：镲 + 冲击；段前：上行扫频 + 反向镲
    S.add("crash", K["crash"], bar * 4, 1.0)
    if big: S.add("boom", K["boom"], bar * 4, 1.0)
    if rise: S.add("fx", riser(rise * 4 * S.q), (bar - rise) * 4, 1.0); S.add("fx", revc(4 * S.q), (bar - 1) * 4, 0.6)

# ---------------------------------------------------------------- 战斗：E 小调 160 BPM 48 小节
def s_battle():
    S = Song(160, 48); K = drums(); q = S.q; E1, E3, E5 = 28, 52, 76; sc = MIN
    i_, VI, VII, III, V = (0, "m"), (8, "M"), (10, "M"), (3, "M"), (7, "M")
    A = [i_, i_, VI, VII, i_, i_, III, V]; B = [VI, VI, VII, VII, i_, i_, V, V]; C = [VI, VII, i_, i_, VI, VII, V, V]
    prog = A + A + B + C + C + A; kind = "A" * 8 + "A" * 8 + "B" * 8 + "C" * 16 + "A" * 8
    for bar in range(48):
        ch = prog[bar]; sec = bar // 8; k = kind[bar]; last = bar % 8 == 7; r = ch[0]
        # --- 鼓
        if k == "A":
            kp = "x...x...x...x..." if bar % 2 == 0 else "x...x..xx...x.x."; sp = "....x.......x..." if bar % 4 != 3 else "....x.......x.xx"; gh = ".......o.o......"
        elif k == "B":
            kp = "x...x...x...x..."; sp = "................" if bar % 8 < 4 else "....x.......x..."; gh = "................"
        else:
            kp = ("x.....x...x.....", "x..x......x..x..", "x.....x...x.....", "x..x..x...x...x.")[bar % 4]; sp = "....x.......x..."; gh = ".......o.o.....o" if bar % 2 else ".........o......"
        if bar == 47: S.fill(K, bar, 2); kp = sp = gh = "." * 16
        elif last and k != "B": S.fill(K, bar, 1); kp = kp[:8] + "." * 8; sp = sp[:8] + "." * 8; gh = "." * 16
        S.pat("kick", K["kick"], bar, kp, 1.0, kick=True); S.pat("sn", K["sn"], bar, sp, 1.0); S.pat("sn", K["sn"], bar, gh, 1.0, softg=0.28)
        if k != "B" or bar % 8 >= 2: hats16(S, K, bar, 1.0)
        else: S.pat("hat", K["hh"], bar, "x.x.x.x.x.x.x.x.", 0.8, 0.25)
        if k == "C": S.pat("hat", K["ride"], bar, "x...x...x...x...", 1.0, -0.3)
        if k == "B": S.pat("tom", K["taiko"], bar, "x..x..x...x.x...", 1.0); S.pat("tom", K["tom"][2:], bar, "......x......x.x", 0.7, 0.3)
        if bar % 4 == 0 and bar % 8: S.add("crash", K["crash"], bar * 4, 0.55)
        # --- 贝斯：16 分奔马 + 八度
        bm = bass_m(E1, r) + 12; bm = bm - 12 if bm > 46 else bm  # B1..A#2：基频 62–117 Hz
        bp = "x.xxx.xxx.xxx.xx" if k != "C" else "x.xx.xx.x.xx.xxx"
        for i, c in enumerate(bp):
            if c == "x": S.add("bass", bass(bm + (12 if i in (6, 14) and k != "B" else 0), round(q / 4 * (1.9 if i + 1 < 16 and bp[(i + 1)] == "." else 0.95), 4)), bar * 4 + i / 4, 1.0 if i % 4 == 0 else 0.85)
        # --- 强力和弦：3+3+2 重音 + 闷音
        cm = bass_m(40, r); cm = cm - 12 if cm > 47 else cm
        if k == "B":
            for i in range(8): S.add("chug", chug(cm, round(q / 2 * 0.9, 4), True), bar * 4 + i / 2, 0.8 + 0.2 * (i % 2 == 0))
        else:
            for i in range(16):
                acc = i in (0, 3, 6, 10, 12)
                if k == "C" and i in (0, 6, 12): S.add("chug", chug(cm, round(q * (1.4 if i < 12 else 0.95), 4), False), bar * 4 + i / 4, 1.0)
                elif k == "A" and (acc or i % 2 == 0): S.add("chug", chug(cm, round(q / 4 * (1.7 if acc else 0.9), 4), not acc), bar * 4 + i / 4, 1.0 if acc else 0.7)
        # --- riff（A 段）
        if k == "A":
            for i, o in enumerate(riff_semis(ch, sc)):
                if o is not None: S.add("riff", riffv(E3 + 12 + (r if r < 8 else r - 12) + o, round(q / 4 * (1.8 if i in (0, 3, 6, 9, 12) else 0.9), 4)), bar * 4 + i / 4, 1.0, -0.15)
        # --- 垫底 / 琶音
        S.chord("pad", pad, bar, ch, 52, 1.0)
        tones = [r, r + (4 if ch[1] == "M" else 3), r + 7, r + 12]
        if sec in (1, 3, 4, 5):
            for i in range(16): S.add("arp", pluck(64 + tones[(0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 1, 3, 2, 1, 2, 3)[i]] % 24, round(q / 4 * 0.9, 4)), bar * 4 + i / 4, 1.0 if i % 4 == 0 else 0.75, 0.5 if i % 2 else -0.5)
        if k == "B":
            for i in range(16): S.add("ost", stac(64 + tones[(0, 0, 1, 0, 2, 0, 1, 0, 3, 0, 2, 0, 1, 0, 2, 1)[i]] % 24, round(q / 4 * 1.2, 4)), bar * 4 + i / 4, 0.6 + 0.4 * ((bar % 8) / 7) + (0.2 if i % 4 == 0 else 0))
    # --- 主旋律
    hs = [(b, d + (0.5 if d == 6 else 0), l) for b, d, l in [(0, 8, 1.5), (1.5, 6, .75), (2.25, 8, 1.75), (4, 8, 1), (5, 6, 1), (6, 4, 2)]]      # 属和弦上用升七级
    hs2 = [(0, 8, 1.5), (1.5, 10, .75), (2.25, 11, 1.75), (4, 11, 3), (7, 8, 1)]
    for b0 in (8, 40):
        g = 0.8 if b0 == 8 else 1.0
        S.mel("lead", lead, MOTIF, b0, E5, sc, g); S.mel("lead", lead, ANSWER, b0 + 2, E5, sc, g); S.mel("lead", lead, MOTIF, b0 + 4, E5, sc, g)
        S.mel("lead", lead, [(0, 4, .75), (.75, 6, .75), (1.5, 9, 1.5), (3, 8, 1), (4, 8, 1.5), (5.5, 6.5, .75), (6.25, 8, 1.75)], b0 + 6, E5, sc, g)
        if b0 == 40: S.mel("lead", lead, MOTIF, b0, E5 - 12, sc, 0.5); S.mel("lead", lead, MOTIF, b0 + 4, E5 - 12, sc, 0.5)
    for b0, end in ((24, hs), (32, hs2)):
        S.mel("lead", lead, CH_A, b0, E5, sc, 1.0); S.mel("lead", lead, CH_B, b0 + 4, E5, sc, 1.0); S.mel("lead", lead, end, b0 + 6, E5, sc, 1.0)
        if b0 == 32: S.mel("lead", lead, CH_A, b0, E5 - 12, sc, 0.55); S.mel("lead", lead, CH_B, b0 + 4, E5 - 12, sc, 0.55); S.mel("lead", lead, [(b, d - 2, l) for b, d, l in CH_A], b0, E5, sc, 0.4)
    S.build(K["sn"], 22, 2, 1.0)
    for bar in (0, 8, 16, 24, 32, 40): section_fx(S, K, bar, True, 2 if bar in (0, 24, 16) else 1)
    y = mixdown(S, [("kick", -7, 0, .02, 0), ("sn", -10.5, 0, .22, 0), ("hat", -19, 0, .05, 0), ("tom", -11, 0, .2, 0), ("crash", -15, 0, .3, 0), ("boom", -9, 0, .2, 0), ("fx", -13, 0, .3, 0),
                    ("bass", -9.5, .45, 0, 0), ("chug", -12.5, .3, .1, 0), ("riff", -13.5, .2, .15, .12), ("pad", -21, .5, .4, 0), ("arp", -20, .3, .3, .3), ("ost", -17, .3, .3, 0), ("lead", -11.5, .15, .35, .25)], 1.5)
    return master(y, -12.3, 1.1)

# ---------------------------------------------------------------- 终局：E 大调 160 BPM 48 小节（战斗主题转大调）
def s_final():
    S = Song(160, 48); K = drums(); q = S.q; E1, E3, E5 = 28, 52, 76; sc = MAJ
    I, V, vi, IV = (0, "M"), (7, "M"), (9, "m"), (5, "M")
    A = [I, V, vi, IV, I, V, IV, V]; B = [vi, IV, V, V, vi, IV, V, V]; C1 = [IV, V, I, I, IV, V, vi, V]; C2 = [IV, V, I, I, IV, V, I, I]
    prog = A + A + B + C1 + C2 + A; kind = "A" * 16 + "B" * 8 + "C" * 16 + "A" * 8
    for bar in range(48):
        ch = prog[bar]; k = kind[bar]; sec = bar // 8; last = bar % 8 == 7; r = ch[0]
        if k == "B": kp = "x...x...x...x..."; sp = "................" if bar % 8 < 4 else "....x.......x..."; gh = "." * 16
        else: kp = ("x...x...x...x...", "x...x..xx...x.x.", "x...x...x...x...", "x..xx...x..xx.x.")[bar % 4]; sp = "....x.......x..." if bar % 4 != 3 else "....x..x....x.xx"; gh = ".......o.o......" if bar % 2 else "." * 16
        if bar == 47: S.fill(K, bar, 2); kp = sp = gh = "." * 16
        elif last and bar != 23: S.fill(K, bar, 1); kp = kp[:8] + "." * 8; sp = sp[:8] + "." * 8; gh = "." * 16
        S.pat("kick", K["kick"], bar, kp, 1.0, kick=True); S.pat("sn", K["sn"], bar, sp, 1.0); S.pat("sn", K["sn"], bar, gh, 1.0, softg=0.28)
        hats16(S, K, bar, 1.0)
        if k == "C": S.pat("hat", K["ride"], bar, "x...x...x...x...", 1.0, -0.3)
        if k == "B": S.pat("tom", K["taiko"], bar, "x..x..x...x.x...", 1.0)
        if bar % 4 == 0 and bar % 8: S.add("crash", K["crash"], bar * 4, 0.6)
        if k == "C" and bar % 2 == 0 and bar % 4: S.add("crash", K["crash"], bar * 4, 0.4)
        bm = bass_m(E1, r) + 12; bm = bm - 12 if bm > 46 else bm
        for i, c in enumerate("x.xxx.xxx.xxx.xx"):
            if c == "x": S.add("bass", bass(bm + (12 if i in (6, 14) else 0), round(q / 4 * (1.9 if i % 4 == 0 else 0.95), 4)), bar * 4 + i / 4, 1.0 if i % 4 == 0 else 0.85)
        cm = bass_m(40, r); cm = cm - 12 if cm > 47 else cm
        for i in (0, 3, 6, 10, 12): S.add("chug", chug(cm, round(q / 4 * (2.8 if i in (0, 3, 6) else 1.8), 4), False), bar * 4 + i / 4, 1.0)
        tones = [r, r + (4 if ch[1] == "M" else 3), r + 7, r + 12]
        for i in (0, 3, 6, 10, 12):  # 铜管 3+3+2 顿音
            if k != "B":
                for j, o in enumerate(tones[:3]): S.add("brass", brass(52 + o % 12 + (12 if j == 0 else 0), round(q / 4 * (2.5 if i in (0, 6) else 1.5), 4)), bar * 4 + i / 4, 0.9, (j - 1) * 0.3)
        S.chord("pad", pad, bar, ch, 52, 1.0)
        for i in range(16):
            if sec != 0: S.add("ost", stac(64 + tones[(0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 3, 2, 1, 3)[i]] % 24, round(q / 4 * 1.2, 4)), bar * 4 + i / 4, 1.0 if i % 4 == 0 else 0.7, 0.4 if i % 2 else -0.4)
        if k == "B":  # 战斗 riff 的回声（关系小调）
            for i, o in enumerate(riff_semis(ch, sc)):
                if o is not None: S.add("riff", riffv(E3 + 12 + (r if r < 8 else r - 12) + o, round(q / 4 * (1.8 if i in (0, 3, 6, 9, 12) else 0.9), 4)), bar * 4 + i / 4, 1.0, -0.15)
    endA = [(0, 2, .75), (.75, 3, .75), (1.5, 5, 1.5), (3, 4, 1), (4, 4, 1.5), (5.5, 6, .75), (6.25, 8, 1.75)]
    for b0 in (0, 8, 40):
        S.mel("lead", lead, MOTIF, b0, E5, sc, 1.0); S.mel("lead", lead, ANSWER_MAJ, b0 + 2, E5, sc, 1.0); S.mel("lead", lead, MOTIF, b0 + 4, E5, sc, 1.0); S.mel("lead", lead, endA, b0 + 6, E5, sc, 1.0)
        if b0: S.mel("lead", lead, MOTIF, b0, E5 - 12, sc, 0.55); S.mel("lead", lead, MOTIF, b0 + 4, E5 - 12, sc, 0.55); S.mel("brass", brass, MOTIF, b0, E5 - 12, sc, 0.7); S.mel("brass", brass, MOTIF, b0 + 4, E5 - 12, sc, 0.7)
    e1 = [(0, 9, 1.5), (1.5, 8, .75), (2.25, 9, 1.75), (4, 8, 1), (5, 6, 1), (6, 4, 2)]; e2 = [(0, 8, .75), (.75, 9, .75), (1.5, 11, 2.5), (4, 11, 1), (5, 9, 1), (6, 7, 2)]
    for b0, end in ((24, e1), (32, e2)):
        for up, g in ((0, 1.0), (-12, 0.55)): S.mel("lead", lead, CH_A, b0, E5 + up, sc, g); S.mel("lead", lead, CH_B, b0 + 4, E5 + up, sc, g); S.mel("lead", lead, end, b0 + 6, E5 + up, sc, g)
        S.mel("brass", brass, [(b, d - 2, l) for b, d, l in CH_A], b0, E5 - 12, sc, 0.8)
    S.build(K["sn"], 22, 2, 1.0)
    for bar in (0, 8, 16, 24, 32, 40): section_fx(S, K, bar, True, 2 if bar in (0, 24) else 1)
    y = mixdown(S, [("kick", -7, 0, .02, 0), ("sn", -10.5, 0, .25, 0), ("hat", -19, 0, .05, 0), ("tom", -11, 0, .2, 0), ("crash", -14, 0, .3, 0), ("boom", -9, 0, .2, 0), ("fx", -13, 0, .3, 0),
                    ("bass", -9.5, .45, 0, 0), ("chug", -14, .3, .1, 0), ("riff", -14, .2, .15, .12), ("brass", -13, .2, .35, 0), ("pad", -19, .5, .4, 0), ("ost", -18, .3, .3, 0), ("lead", -10.5, .15, .4, .25)], 1.9)
    return master(y, -12.3, 1.1)

# ---------------------------------------------------------------- 王牌决斗：B 小调 172 BPM 48 小节（半速重鼓 <-> 全速）
def s_ace():
    S = Song(172, 48); K = drums(); q = S.q; B1, B2, B4 = 35, 47, 71; sc = MIN
    i_, bII, VI, VII, V = (0, "m"), (1, "M"), (8, "M"), (10, "M"), (7, "M")
    A = [i_, i_, bII, bII, i_, i_, VI, V]; C = [VI, VII, i_, i_, VI, VII, V, V]
    prog = A + A + A + A + C + C; kind = "H" * 16 + "F" * 8 + "T" * 8 + "F" * 16
    for bar in range(48):
        ch = prog[bar]; k = kind[bar]; sec = bar // 8; last = bar % 8 == 7; r = ch[0]
        if k == "H": kp = "x..x..x.......x." if bar % 2 == 0 else "x.....x...xx..x."; sp = "........x......."; hp = "x.x.x.x.x.x.x.x."
        elif k == "F": kp = ("x.........x.....", "x..x......x..x..", "x.....x...x.....", "x.xx......x.xxxx" if sec == 5 else "x..x..x...x...x.")[bar % 4]; sp = "....x.......x..."; hp = None
        else: kp = "x.......x......." if bar < 30 else "x...x...x...x..."; sp = "." * 16; hp = "x.xxx.xxx.xxx.xx"
        if bar == 47: S.fill(K, bar, 2); kp = sp = "." * 16
        elif last and k != "T": S.fill(K, bar, 1); kp = kp[:8] + "." * 8; sp = sp[:8] + "." * 8
        S.pat("kick", K["kick"], bar, kp, 1.0, kick=True)
        S.pat("sn", K["sn"], bar, sp, 1.0)
        if k == "H": S.pat("snv", K["sn"], bar, sp, 1.0); S.pat("tom", K["taiko"], bar, "x.....x.........", 0.8)
        if k == "F": S.pat("sn", K["sn"], bar, ".......o.o.....o" if bar % 2 else ".........o......", 1.0, softg=0.28)
        if hp: S.pat("hat", K["hh"], bar, hp, 1.0, 0.25); S.pat("hat", K["oh"], bar, "......x.......x." if k == "H" else "." * 16, 0.6, -0.25)
        else: hats16(S, K, bar, 1.0); S.pat("hat", K["ride"], bar, "x...x...x...x...", 0.9, -0.3)
        if k == "T": S.pat("tom", K["taiko"], bar, "x..x..x.x..x..x.", 1.0); S.pat("tom", K["tom"][1:], bar, "..x..x.x..x..x.x", 0.6, 0.3)
        if bar % 4 == 0 and bar % 8: S.add("crash", K["crash"], bar * 4, 0.55)
        bm = bass_m(B1, r)  # B1..A#2
        bp = {"H": "x..x..x.x.x...x.", "F": "x.xxx.xxx.xxx.xx", "T": "x.......x......."}[k]
        for i, c in enumerate(bp):
            if c == "x": S.add("bass", bass(bm, round(q / 4 * (1.9 if bp[(i + 1) % 16] == "." else 0.95) * (3 if k == "T" else 1), 4)), bar * 4 + i / 4, 1.0 if i % 4 == 0 else 0.85)
        S.add("sub", subb(bm, round(q * 4 * 0.98, 4)), bar * 4, 1.0)
        cm = bass_m(47, r); cm = cm - 12 if cm > 52 else cm
        if k == "H":
            for i in (0, 3, 6, 14): S.add("chug", chug(cm, round(q / 4 * (2.8 if i < 6 else 7.5 if i == 6 else 1.8), 4), False), bar * 4 + i / 4, 1.0)
        elif k == "F":
            for i in range(16):
                acc = i in (0, 3, 6, 10, 12)
                if acc or i % 2 == 0: S.add("chug", chug(cm, round(q / 4 * (1.7 if acc else 0.9), 4), not acc), bar * 4 + i / 4, 1.0 if acc else 0.7)
        tones = [r, r + (4 if ch[1] == "M" else 3), r + 7, r + 12]
        og = {"H": 1.0, "F": 0.9, "T": 0.75}[k]
        for i in range(16):  # 快速固定音型
            S.add("ost", stac(59 + tones[(0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 3, 2, 1, 0)[i]] % 24, round(q / 4 * 1.15, 4)), bar * 4 + i / 4, og * (1.0 if i % 4 == 0 else 0.7), 0.35 if i % 2 else -0.35)
        S.chord("choir", choir, bar, ch, 59, 1.0 if k != "F" else 0.8); S.chord("choir", choir, bar, ch, 47, 0.7)
    # 低铜管：动机放慢一倍（敌方王牌的「同一个动机」）
    low = [(0, 0, 1.5), (1.5, 2, 1.5), (3, 4, 5), (8, 3, 1.5), (9.5, 4, 1.5), (11, 5, 5), (16, 0, 1.5), (17.5, 2, 1.5), (19, 4, 5), (24, 4, 1.5), (25.5, 6, 1.5), (27, 7, 1), (28, 6.5, 4)]
    for b0, up in ((8, 0), (24, 0)): S.mel("brass", brass, low, b0, B2 + up, sc, 1.0); S.mel("brass", brass, low, b0, B2 + 12, sc, 0.6)
    for b0 in (16,):
        S.mel("lead", riffv, MOTIF, b0, B4, sc, 0.8); S.mel("lead", lead, MOTIF, b0, B4, sc, 0.9); S.mel("lead", lead, [(b, d, l) for b, d, l in ANSWER[:5]] + [(4, 1, .75), (4.75, 3, .75), (5.5, 4, 2.5)], b0 + 2, B4, (0, 1, 3, 5, 7, 8, 10), 0.9)
        S.mel("lead", riffv, MOTIF, b0 + 4, B4, sc, 0.8); S.mel("lead", lead, MOTIF, b0 + 4, B4, sc, 0.9); S.mel("lead", lead, [(0, 4, .75), (.75, 6, .75), (1.5, 9, 1.5), (3, 8, 1), (4, 8, 1.5), (5.5, 6.5, .75), (6.25, 8, 1.75)], b0 + 6, B4, sc, 0.9)
    hs = [(0, 8, 1.5), (1.5, 6.5, .75), (2.25, 8, 1.75), (4, 8, 1), (5, 6.5, 1), (6, 4, 2)]; hs2 = [(0, 8, 1.5), (1.5, 10, .75), (2.25, 11, 1.75), (4, 11, 3), (7, 8, 1)]
    for b0, end in ((32, hs), (40, hs2)):
        for up, g in ((0, 1.0), (-12, 0.6)): S.mel("lead", lead, CH_A, b0, B4 + up, sc, g); S.mel("lead", lead, CH_B, b0 + 4, B4 + up, sc, g); S.mel("lead", lead, end, b0 + 6, B4 + up, sc, g)
    S.build(K["sn"], 30, 2, 1.0); S.build(K["tom"][3], 14, 2, 0.8, "tom")
    for bar in (0, 8, 16, 24, 32, 40): section_fx(S, K, bar, True, 2 if bar in (0, 16, 32) else 1)
    y = mixdown(S, [("kick", -6.5, 0, .03, 0), ("sn", -10, 0, .25, 0), ("snv", -12, 0, 1.0, 0), ("hat", -20, 0, .05, 0), ("tom", -9.5, 0, .3, 0), ("crash", -15, 0, .3, 0), ("boom", -8.5, 0, .25, 0), ("fx", -13, 0, .3, 0),
                    ("bass", -10, .45, 0, 0), ("sub", -15, .5, 0, 0), ("chug", -12, .3, .12, 0), ("ost", -15.5, .25, .3, 0), ("choir", -15, .35, .6, 0), ("brass", -12.5, .2, .4, 0), ("lead", -11.5, .15, .35, .25)], 2.2)
    return master(y, -12.3, 1.15)

# ---------------------------------------------------------------- 甲板：E 小调 116 BPM 32 小节（紧、等、往上顶）
def s_deck():
    S = Song(116, 32); K = drums(); q = S.q; E1, E3 = 28, 52; sc = MIN
    i_, VI, VII, V, iv = (0, "m"), (8, "M"), (10, "M"), (7, "M"), (5, "m")
    prog = [i_, i_, VI, VII, i_, i_, iv, V] * 4
    for bar in range(32):
        ch = prog[bar]; sec = bar // 8; r = ch[0]
        S.pat("kick", K["kick"], bar, "x..x....x..x...." if sec == 0 else "x...x...x...x..x" if bar % 2 else "x...x...x...x...", 1.0, kick=True)
        for i in range(16): S.add("hat", K["hh"][i % 4], bar * 4 + i / 4, (1.0 if i % 4 == 2 else 0.6 if i % 2 == 0 else 0.4), 0.25)
        if sec >= 1: S.pat("hat", K["oh"], bar, "..x...x...x...x.", 0.5, -0.25)
        mp = ["....x.......x.rr" if bar % 2 else "....x..o....x...", "....x..o....x.rr", "x..ox.o.x..ox.rr", "x.oox.ooxo.ox.rr"][sec]  # 军鼓：r = 两个 32 分
        if bar >= 30: mp = None
        if mp:
            for i, c in enumerate(mp):
                b = bar * 4 + i / 4
                if c == "x": S.add("sn", K["snt"], b, 1.0)
                elif c == "o": S.add("sn", K["snt"], b, 0.4)
                elif c == "r": S.add("sn", K["snt"], b, 0.5); S.add("sn", K["snt"], b + 0.125, 0.65)
        if sec >= 1: S.pat("sn2", K["sn"], bar, "....x.......x...", 1.0)
        if sec >= 2: S.pat("tom", K["taiko"], bar, "x.....x...x.....", 1.0)
        # 低音脉冲：8 分（前两段踩主音持续音），后两段 16 分并跟和弦
        bm = bass_m(E1, r if sec >= 2 else 0) + 12
        if sec < 2:
            for i in range(8): S.add("bass", pbass(bm, round(q / 2 * 0.8, 4)), bar * 4 + i / 2, 1.0 if i % 2 == 0 else 0.75)
        else:
            for i, c in enumerate("x.xxx.xxx.xxx.xx"):
                if c == "x": S.add("bass", pbass(bm + (12 if i == 14 else 0), round(q / 4 * 0.9, 4)), bar * 4 + i / 4, 1.0 if i % 4 == 0 else 0.75)
        S.add("sub", subb(bm - 12 if bm - 12 >= 28 else bm, round(q * 4 * 0.98, 4)), bar * 4, 1.0)
        S.chord("pad", choir, bar, ch, 52, 1.0); tones = [r, r + (4 if ch[1] == "M" else 3), r + 7, r + 12]
        if bar >= 4:
            for i in range(8 if sec <= 1 else 16):
                st = 4 / (8 if sec <= 1 else 16); S.add("arp", pluck(64 + tones[(0, 1, 2, 1, 3, 2, 1, 2, 0, 2, 1, 3, 2, 1, 2, 3)[i]] % 24, round(q * st * 0.9, 4)), bar * 4 + i * st, 1.0 if i % 4 == 0 else 0.7, 0.5 if i % 2 else -0.5)
        if sec == 3:
            for i in range(16): S.add("ost", stac(64 + tones[(0, 0, 1, 0, 2, 0, 1, 0, 3, 0, 2, 0, 1, 0, 2, 1)[i]] % 24, round(q / 4 * 1.2, 4)), bar * 4 + i / 4, 0.6 + 0.4 * (bar % 8) / 7)
    cell1 = [(0, 0, 1.5), (1.5, 2, 1.5), (3, 4, 5)]; cell2 = [(0, 3, 1.5), (1.5, 4, 1.5), (3, 6, 5)]
    S.mel("brass", brass, cell1, 2, E3, sc, 0.8); S.mel("brass", brass, cell2, 6, E3, sc, 0.8)                                 # 只给半句，不解决
    S.mel("brass", brass, cell1, 8, E3 + 12, sc, 0.9); S.mel("brass", brass, cell2, 10, E3 + 12, sc, 0.9); S.mel("brass", brass, cell1, 12, E3 + 12, sc, 0.9); S.mel("brass", brass, [(0, 3, 1.5), (1.5, 4, 1.5), (3, 6.5, 5)], 14, E3 + 12, sc, 0.9)
    S.mel("lead", soft, MOTIF, 16, E3 + 24, sc, 1.0); S.mel("lead", soft, ANSWER, 18, E3 + 24, sc, 1.0); S.mel("lead", soft, MOTIF, 20, E3 + 24, sc, 1.0); S.mel("lead", soft, [(0, 3, .75), (.75, 4, .75), (1.5, 5, 2.5), (4, 4, .75), (4.75, 6.5, .75), (5.5, 8, 2.5)], 22, E3 + 24, sc, 1.0)
    for j, (st, hi) in enumerate(((0, 4), (2, 6), (3, 7))):  # 最后一段：动机一级一级往上模进
        S.mel("lead", soft, [(0, st, .75), (.75, st + 2, .75), (1.5, st + 4, 5.5)], 24 + j * 2, E3 + 24, sc, 1.0); S.mel("brass", brass, [(0, st, .75), (.75, st + 2, .75), (1.5, st + 4, 5.5)], 24 + j * 2, E3 + 12, sc, 0.9)
    S.mel("lead", soft, [(0, 4, .75), (.75, 6.5, .75), (1.5, 8, 6.5)], 30, E3 + 24, sc, 1.0); S.mel("brass", brass, [(0, 4, .75), (.75, 6.5, .75), (1.5, 8, 6.5)], 30, E3 + 12, sc, 0.9)
    S.build(K["snt"], 30, 2, 1.0)
    for bar in (8, 16, 24): S.add("crash", K["crash"], bar * 4, 0.7); S.add("fx", revc(4 * q), (bar - 1) * 4, 0.6)
    section_fx(S, K, 0, True, 2)
    y = mixdown(S, [("kick", -8, 0, .03, 0), ("sn", -11, 0, .25, 0), ("sn2", -14, 0, .35, 0), ("hat", -21, 0, .05, 0), ("tom", -11, 0, .35, 0), ("crash", -16, 0, .3, 0), ("boom", -9, 0, .3, 0), ("fx", -14, 0, .3, 0),
                    ("bass", -9, .4, 0, 0), ("sub", -15, .4, 0, 0), ("pad", -17, .3, .6, 0), ("arp", -17, .25, .3, .35), ("ost", -17, .25, .3, 0), ("brass", -12.5, .15, .45, .15), ("lead", -12.5, .15, .4, .3)], 2.2)
    return master(y, -15.5, 1.0)

# ---------------------------------------------------------------- 巡航：E 小调 128 BPM 32 小节（一直往前）
def s_cruise():
    S = Song(128, 32); K = drums(); q = S.q; E1, E4 = 28, 64; sc = MIN
    i_, VI, III, VII, iv = (0, "m"), (8, "M"), (3, "M"), (10, "M"), (5, "m")
    prog = [i_, VI, III, VII] * 4 + [iv, VI, VII, VII, iv, VI, VII, VII] + [i_, VI, III, VII] * 2
    for bar in range(32):
        ch = prog[bar]; sec = bar // 8; r = ch[0]; brk = bar in (22, 23)
        if not brk: S.pat("kick", K["kick"], bar, "x...x...x...x..." if bar % 4 != 3 else "x...x...x...x.x.", 1.0, kick=True)
        if bar >= 4 and not brk: S.pat("sn", K["clap"], bar, "....x.......x...", 1.0)
        S.pat("hat", K["oh"], bar, "..x...x...x...x.", 0.8, -0.25); S.pat("hat", K["shk"], bar, "xxxxxxxxxxxxxxxx", 0.5, 0.3)
        for i in (0, 4, 8, 12): S.add("hat", K["hh"][0], bar * 4 + i / 4, 0.7, 0.25)
        if sec == 3: S.pat("hat", K["ride"], bar, "x...x...x...x...", 0.8, -0.3)
        if bar % 8 == 7 and not brk: S.pat("sn2", K["sn"], bar, "..........x.x.xx", 0.9); S.pat("tom", K["tom"], bar, ".........x.x.x..", 0.8)
        bm = bass_m(E1, r) + 12; bm = bm - 12 if bm > 47 else bm
        for i, c in enumerate(".xxx.xxx.xxx.xxx" if not brk else "xxxxxxxxxxxxxxxx"):  # 滚动贝斯：让开底鼓
            if c == "x": S.add("bass", pbass(bm + (12 if i in (7, 15) else 0), round(q / 4 * 0.92, 4)), bar * 4 + i / 4, 1.0 if i % 4 == 2 else 0.85)
        S.add("sub", subb(bm if bm < 40 else bm - 12, round(q * 4 * 0.98, 4)), bar * 4, 1.0)
        S.chord("pad", pad, bar, ch, 52, 1.0, ext=(14,)); tones = [r, r + (4 if ch[1] == "M" else 3), r + 7, r + 12, r + 14, r + 12 + (4 if ch[1] == "M" else 3)]
        for i in range(16):  # 16 分琶音
            j = (0, 2, 3, 2, 4, 3, 2, 3, 5, 3, 4, 2, 3, 2, 1, 2)[i]; S.add("arp", pluck(64 + tones[j] % 12 + 12 * ((tones[j] - r) // 12) + (12 if sec == 2 else 0), round(q / 4 * 0.9, 4)), bar * 4 + i / 4, 1.0 if i % 4 == 0 else 0.72, 0.5 if i % 2 else -0.5)
        if sec >= 1:
            for i in (0, 3, 6, 10, 12): S.add("stab", stac(52 + tones[0] % 12, round(q / 4 * 1.5, 4)), bar * 4 + i / 4, 1.0); S.add("stab", stac(52 + tones[2] % 12 + 12, round(q / 4 * 1.5, 4)), bar * 4 + i / 4, 0.8)
    for b0 in (8, 12): S.mel("lead", soft, MOTIF, b0, E4 + 12, sc, 1.0); S.mel("lead", soft, ANSWER if b0 == 8 else [(0, 7, .75), (.75, 9, .75), (1.5, 8, 1.75), (3.25, 6, .75), (4, 8, 1.5), (5.5, 6, 1), (6.5, 4, 1.5)], b0 + 2, E4 + 12, sc, 1.0)
    S.mel("lead", soft, [(0, 3, 1.5), (1.5, 5, 1.5), (3, 7, 5), (8, 6, 1.5), (9.5, 8, 1.5), (11, 9, 5)], 16, E4 + 12, sc, 0.8)
    for b0 in (24, 28):
        S.mel("lead", soft, CH_A[:6], b0, E4 + 12, sc, 1.0); S.mel("lead", soft, CH_A[:6], b0, E4, sc, 0.5)
        tail = [(0, 4, 2.5), (2.5, 6, .75), (3.25, 7, .75), (4, 8, 1.5), (5.5, 6, 1), (6.5, 4, 1.5)] if b0 == 24 else [(0, 9, 2.5), (2.5, 8, .75), (3.25, 6, .75), (4, 8, 3), (7, 6, 1)]
        S.mel("lead", soft, tail, b0 + 2, E4 + 12, sc, 1.0); S.mel("lead", soft, tail, b0 + 2, E4, sc, 0.5)
    S.build(K["snt"], 22, 2, 1.0, "sn2")
    for bar in (0, 8, 16, 24): S.add("crash", K["crash"], bar * 4, 0.7); S.add("fx", revc(4 * q), (bar - 1) * 4, 0.6)
    S.add("fx", riser(8 * q), 22 * 4, 1.0); S.add("boom", K["boom"], 24 * 4, 1.0); S.add("boom", K["boom"], 0, 0.8)
    y = mixdown(S, [("kick", -8, 0, .02, 0), ("sn", -11.5, 0, .3, 0), ("sn2", -12, 0, .3, 0), ("hat", -19, 0, .08, 0), ("tom", -12, 0, .3, 0), ("crash", -16, 0, .3, 0), ("boom", -10, 0, .3, 0), ("fx", -14, 0, .3, 0),
                    ("bass", -9, .55, 0, 0), ("sub", -15, .55, 0, 0), ("pad", -18, .5, .45, 0), ("arp", -13, .3, .3, .4), ("stab", -17, .3, .3, .2), ("lead", -12, .2, .4, .3)], 1.9)
    return master(y, -14.5, 1.0)

# ---------------------------------------------------------------- 黎明：E 大调 84 BPM 16 小节（暖，旋律清楚）
def s_dawn():
    S = Song(84, 16); K = drums(); q = S.q; E1, E4 = 28, 64; sc = MAJ
    I, V, vi, IV = (0, "M"), (7, "M"), (9, "m"), (5, "M")
    prog = [I, V, vi, IV, I, IV, V, V, I, V, vi, IV, IV, V, I, I]
    for bar in range(16):
        ch = prog[bar]; r = ch[0]; tones = [r, r + (4 if ch[1] == "M" else 3), r + 7, r + 12, r + 12 + (4 if ch[1] == "M" else 3)]
        S.pat("kick", K["kick2"], bar, "x.....x...x....." if bar % 2 == 0 else "x.....x.x.x.....", 1.0, kick=True); S.pat("sn", K["rim"], bar, "....x.......x...", 1.0, 0.15)
        if bar >= 8: S.pat("sn2", K["clap"], bar, "....x.......x...", 1.0)
        S.pat("hat", K["shk"], bar, "x.xxx.xxx.xxx.xx", 0.7, 0.3); S.pat("hat", K["hh"], bar, "..x...x...x...x.", 0.6, -0.25)
        bm = bass_m(E1, r) + 12; bm = bm - 12 if bm > 45 else bm
        for b, l in ((0, 1.4), (1.5, 0.9), (2.5, 1.4)): S.add("bass", subb(bm, round(q * l, 4)), bar * 4 + b, 1.0); S.add("bass", pbass(bm + 12, round(q * l * 0.6, 4)), bar * 4 + b, 0.35)
        S.chord("pad", pad, bar, ch, 52, 1.0, ext=(14,))
        for i in range(8): S.add("ep", epno(52 + tones[(0, 2, 3, 4, 2, 3, 1, 3)[i]] % 12 + 12 * ((tones[(0, 2, 3, 4, 2, 3, 1, 3)[i]] - r) // 12), 1.4), bar * 4 + i / 2, 1.0 if i % 2 == 0 else 0.7, 0.4 if i % 2 else -0.4)
    P1 = [(0, 0, 1.5), (1.5, 2, 1.5), (3, 4, 3), (6, 3, 1), (7, 4, 1), (8, 7, 3), (11, 6, 1), (12, 5, 2), (14, 4, 1), (15, 2, 1)]
    P2 = [(0, 2, 1.5), (1.5, 4, 1.5), (3, 7, 3), (6, 6, 1), (7, 7, 1), (8, 8, 3), (11, 6, 1), (12, 4, 4)]
    P3 = [(0, 5, 1.5), (1.5, 7, 1.5), (3, 9, 1), (4, 8, 1.5), (5.5, 7, 1.5), (7, 6, 1), (8, 7, 6), (14, 4, 2)]
    for b0, ph in ((0, P1), (4, P2), (8, P1), (12, P3)):
        S.mel("lead", soft, ph, b0, E4 + 12, sc, 1.0); S.mel("bell", epno, [(b, d, 2.2) for b, d, l in ph], b0, E4 + 12, sc, 0.8, 0.2, gate=1)
        if b0 >= 8: S.mel("lead", soft, ph, b0, E4, sc, 0.5); S.mel("str", pad, [(b, d - 2 if d not in (0, 7) else d - 3, l) for b, d, l in ph if l >= 1.5], b0, E4 + 12, sc, 1.0)
    S.add("crash", K["crash"], 0, 0.5); S.add("crash", K["crash"], 32, 0.6); S.add("fx", revc(4 * q), 7 * 4, 0.5); S.add("fx", revc(4 * q), 15 * 4, 0.4)
    y = mixdown(S, [("kick", -11, 0, .05, 0), ("sn", -19, 0, .4, 0), ("sn2", -18, 0, .4, 0), ("hat", -24, 0, .1, 0), ("crash", -20, 0, .4, 0), ("fx", -20, 0, .4, 0),
                    ("bass", -11, .3, 0, 0), ("pad", -14.5, .25, .5, 0), ("ep", -13, .15, .45, .25), ("lead", -10.5, .1, .5, .35), ("bell", -15, 0, .6, .4), ("str", -17, .2, .6, 0)], 2.6)
    return master(y, -16.0, 0.9)

TRACKS = {"deck": s_deck, "cruise": s_cruise, "battle": s_battle, "ace": s_ace, "final": s_final, "dawn": s_dawn}
if __name__ == "__main__":
    av = sys.argv[1:]; wav = "--wav" in av
    if "--out" in av: i = av.index("--out"); OUT = os.path.abspath(av[i + 1]); del av[i:i + 2]
    args = [a for a in av if not a.startswith("--")]
    for name in args or list(TRACKS):
        t0 = time.time(); _C.clear(); (y, L) = TRACKS[name](); path, pk = export(y, "s_" + name, "112k", wav)
        print(f"s_{name}: loop {y.shape[1] / SR:.3f} s ({y.shape[1]} samples)  {L:.1f} LUFS  mp3 peak {pk:.2f} dBFS  {os.path.getsize(path) / 1e6:.2f} MB  [{time.time() - t0:.0f} s]", flush=True)
