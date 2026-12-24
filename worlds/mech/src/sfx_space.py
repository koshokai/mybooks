#!/usr/bin/env python3
# 太空关音效：numpy 合成（原创）。每个常用声音 2–3 个变体；*_lp 是无缝循环。输出一张合集 x_sfx.mp3 + x_sfx.json
# 旧合集里仍在用的声音直接从 assets/audio/sfx.mp3 搬过来（同样是自己合成的）。
import numpy as np, sys, os, json, subprocess
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; rng = np.random.default_rng(91); HERE = os.path.dirname(os.path.abspath(__file__)); OLD = os.path.join(HERE, "../assets/audio/"); OUT = sys.argv[1]
T = lambda d: np.arange(int(d * SR)) / SR
nz = lambda d: rng.standard_normal(int(d * SR))
def fl(x, f, k="low", o=2): return sosfilt(butter(o, np.clip(np.array(f, float) / (SR / 2), 1e-4, .98), k, output="sos"), x)
bp = lambda x, a, b, o=2: fl(x, (a, b), "band", o)
def ev(d, a, r): t = T(d); return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / r)
def sw(f0, f1, tau, d): t = T(d); return np.sin(2 * np.pi * (f1 * t + (f0 - f1) * tau * (1 - np.exp(-t / tau))))
sat = lambda x, g: np.tanh(x * g) / np.tanh(g)
rms = lambda x: x / (np.sqrt((x ** 2).mean()) + 1e-9)
u = lambda a, b: rng.uniform(a, b)
S = {}
def P(n, x, pk=.9):
    x = fl(x, 28, "high"); x = x / np.abs(x).max(); X = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); lo = X[f < 150].sum() / X.sum()
    if lo > .42 and n not in ("hum_lp",): # 手机喇叭放不出 200 Hz 以下：把低频的泛音补到 220–2200 Hz，低频本身稍收
        k = min(1., (lo - .3) / .5); h = bp(np.tanh(fl(x, 260) * 7), 220, 2200); e = np.abs(x).max(); x = x - fl(x, 120) * .35 * k + h / (np.abs(h).max() + 1e-9) * e * .8 * k; x = np.tanh(x / np.abs(x).max() * 1.5)
    S[n] = x / np.abs(x).max() * pk
def at(y, x, t, g=1.): i = int(t * SR); m = min(len(x), len(y) - i); y[i:i + m] += x[:m] * g; return y
def modal(d, fs, dec, spread=.4): # 金属体的共振：一组不成比例的模态
    y = 0
    for i, f in enumerate(fs): y = y + np.sin(2 * np.pi * f * T(d) + u(0, 6)) * np.exp(-T(d) / (dec * u(1 - spread, 1 + spread) / (1 + i * .35))) / (1 + i * .3)
    return y
def tail(x, dec=.9, mix=.3, lo=200, hi=4500): n = int(dec * SR); ir = bp(rng.standard_normal(n), lo, hi) * np.exp(-np.arange(n) / SR * 5 / dec); ir /= np.sqrt((ir ** 2).sum()); w = fftconvolve(x, ir)[:len(x)]; return x + w * mix
def crack(d, dens, a, b, r): # 碎片噼啪
    x = np.zeros(int(d * SR)); k = rng.random(len(x)) < dens / SR * np.exp(-T(d) / r); x[k] = rng.standard_normal(k.sum()) * 6; return bp(x, a, b)
def loop(x, f=.25): # 交叉淡化成无缝循环
    n = int(f * SR); k = np.sqrt(np.linspace(0, 1, n)); y = x[n:].copy(); y[-n:] = y[-n:] * k[::-1] + x[:n] * k; return y

# —— 枪 ——
for i in range(3):
    d = .34; q = u(.94, 1.06); P(f"pulse{i}", sat(sw(1500 * q, 210, .018, d) * ev(d, .0006, .045) + sw(230 * q, 58, .03, d) * ev(d, .0008, .075) * 1.6 + bp(nz(d), 1100, 7500) * ev(d, .0004, .018) * 1.1 + bp(nz(d), 260, 1500) * ev(d, .004, .07) * .55 + modal(d, [q * f for f in (640, 1130, 1870)], .04) * .22, 2.2), .8)
for i in range(3):
    d = .2; q = u(.93, 1.07); P(f"vulcan{i}", sat(sw(320 * q, 74, .018, d) * ev(d, .0006, .04) * 1.6 + bp(nz(d), 700, 5200) * ev(d, .0005, .022) * 1.2 + modal(d, [q * f for f in (420, 910, 1660)], .025) * .3, 2.4), .75)
for i in range(2):
    d = .7; q = u(.95, 1.05); P(f"scat{i}", tail(sat(sw(210 * q, 42, .04, d) * ev(d, .0008, .13) * 2 + bp(nz(d), 500, 6500) * ev(d, .0006, .045) * 1.5 + bp(nz(d), 150, 900) * ev(d, .003, .11), 2.6), .6, .25), .95)
d = 1.5; P("railgun", tail(sat(sw(3400, 180, .03, d) * ev(d, .0006, .09) + sw(180, 34, .05, d) * ev(d, .001, .28) * 2 + bp(nz(d), 1800, 9500) * ev(d, .0005, .05) * 1.3 + bp(nz(d), 2500, 7000) * ev(d, .02, .32) * .35 + modal(d, (523, 1187, 1996, 3110), .3) * .2, 2.4), 1.2, .35), 1)
d = 1.1; P("bigshot", tail(sat(sw(150, 32, .06, d) * ev(d, .001, .26) * 2.2 + bp(nz(d), 200, 3200) * ev(d, .001, .07) * 1.5 + fl(nz(d), 420) * ev(d, .006, .24), 2.4), 1., .35), 1)
def burst(n, gap, f, lo, hi): d = n * gap + .3; y = np.zeros(int(d * SR)); [at(y, sat(sw(f * u(.95, 1.05), 60, .02, .22) * ev(.22, .0007, .04) * 1.4 + bp(nz(.22), lo, hi) * ev(.22, .0006, .025), 2), k * gap, u(.75, 1)) for k in range(n)]; return y
P("ciws0", tail(burst(9, .036, 260, 600, 4200), .5, .3), .8); P("ciws1", tail(burst(7, .038, 240, 600, 4200), .5, .3), .8)
P("allyb0", burst(3, .07, 380, 900, 5000), .75); P("allyb1", burst(4, .066, 350, 900, 5000), .75)
# —— 敌方：音色偏电、偏低，听得出不是自己人 ——
for i in range(2):
    d = .45; q = u(.94, 1.06); t = T(d); P(f"foe{i}", sat((sw(920 * q, 150, .05, d) + .6 * sw(938 * q, 157, .05, d)) * ev(d, .002, .11) + np.sign(np.sin(2 * np.pi * 88 * q * t)) * ev(d, .002, .07) * .4 + bp(nz(d), 1500, 5000) * ev(d, .001, .025) * .6, 1.8), .75)
d = 1.8; P("foebeam", tail(sat(sw(2600, 300, .05, d) * ev(d, .001, .12) + sum(np.sin(2 * np.pi * f * T(d) + 3 * np.sin(2 * np.pi * 47 * T(d))) for f in (92, 139, 277)) * ev(d, .004, .4) * .5 + bp(nz(d), 1200, 8000) * ev(d, .002, .2) * .8 + sw(120, 30, .06, d) * ev(d, .001, .3) * 1.6, 2), 1.2, .35), 1)
# —— 命中 ——
for i in range(3):
    d = .24; q = u(.86, 1.16); P(f"hitm{i}", sat(modal(d, [q * f for f in (870, 1490, 2380, 3420)], .045) * .7 + bp(nz(d), 1500, 8000) * ev(d, .0004, .014) * 1.2 + sw(300, 90, .015, d) * ev(d, .0006, .03), 1.8), .7)
d = .4; P("hitc", sat(modal(d, (1320, 2210, 3630, 5170), .1) + bp(nz(d), 2500, 9500) * ev(d, .0004, .03) * 1.3 + sw(420, 70, .02, d) * ev(d, .0006, .07) * 1.4, 2), .8)
for i in range(2): d = .16; P(f"hitw{i}", bp(nz(d), 900, 3600) * ev(d, .0005, .018) + modal(d, (1910 * u(.9, 1.1), 2870), .015) * .4, .5)
for i in range(2):
    d = .5; P(f"shieldhit{i}", modal(d, [f * u(.95, 1.05) for f in (392, 588, 1010, 1730)], .15) * .6 * (1 + .5 * np.sin(2 * np.pi * 38 * T(d))) + bp(nz(d), 1800, 7000) * ev(d, .001, .04), .7)
d = .8; P("hurtx", tail(sat(sw(170, 38, .05, d) * ev(d, .001, .16) * 2 + bp(nz(d), 250, 2600) * ev(d, .001, .07) * 1.5 + modal(d, (233, 411, 697, 1180), .16) * .5 + crack(d, 260, 1500, 7000, .15) * .5, 2.6), .5, .2, 100, 1500), .95)
# —— 爆炸：冲击 + 低频 + 火球 + 碎片，大小两档，另有闷闷的远处爆炸 ——
def boom(d, low, sub, body, deb):
    t = T(d); lf = .5 + .5 * np.clip(fl(nz(d), 11) * 9, -1, 1); y = sat(sw(low * 4, sub, .045, d) * ev(d, .001, body) * 2.1 + fl(nz(d), 5200) * ev(d, .0008, .05) * 1.3, 2.4)
    y = y + rms(fl(nz(d), low * 9) * ev(d, .012, body * 1.25) * lf) * .34 + crack(d, deb, 900, 7500, body) * .3; return tail(y, min(1.6, d * .7), .35, 90, 2400)
for i in range(3): P(f"boomS{i}", boom(1.25, u(60, 74), u(36, 42), .2, 220), .9)
for i in range(2): P(f"boomL{i}", boom(3.0, u(42, 50), u(26, 29), .55, 420), 1)
for i in range(2): d = 1.8; P(f"boomF{i}", fl(boom(d, 48, 32, .4, 0), 520), .8)
d = 1.9; P("wreck", tail(sat(modal(d, (148, 263, 431, 690, 1093, 1770), .4) + bp(nz(d), 700, 6000) * ev(d, .001, .09) * 1.4 + sw(140, 30, .06, d) * ev(d, .001, .3) * 1.8 + crack(d, 500, 1200, 8000, .4) * .5, 2.2), 1.2, .3), 1)
# —— 机动 ——
for i in range(2):
    d = .6; q = u(.94, 1.06); P(f"dodge{i}", sat(bp(nz(d), 350 * q, 4200) * ev(d, .006, .11) * 1.3 + fl(nz(d), 240) * ev(d, .004, .16) * 2.2 + sw(70, 190 * q, .12, d) * ev(d, .006, .12) * 1., 1.8), .95)
d = .95; t = T(d); m = np.exp(-((t - .3) / .17) ** 2); lfo = 1 + .6 * np.sin(2 * np.pi * (3 + 5 * t) * t); P("rollx", bp(nz(d), 260, 3600) * m * lfo + fl(nz(d), 200) * ev(d, .02, .25) * 2.4 + sw(110, 60, .2, d) * m, .95)
d = 1.1; P("ignite", sat(fl(nz(d), 300) * ev(d, .01, .3) * 2.6 + bp(nz(d), 500, 3800) * ev(d, .02, .2) + sw(46, 120, .2, d) * ev(d, .01, .3) * 1.3, 1.7), .9)
# 变形：解锁 – 伺服 – 三声合拢 – 主锁扣 – 点火
def servo(d, a, b): t = T(d); f = a + (b - a) * t / d; ph = np.cumsum(f) / SR; return (2 * (ph % 1) - 1) * .4 * np.sin(np.pi * t / d) ** .5 + bp(nz(d), 1200, 3400) * .12 * np.sin(np.pi * t / d)
def clank(f, k=1.): d = .3; return sat(modal(d, (f, f * 1.72, f * 2.61, f * 4.1), .05) * .8 + bp(nz(d), 900, 6000) * ev(d, .0005, .02) * 1.2 + sw(170, 60, .02, d) * ev(d, .001, .05) * 1.5, 2) * k
for nm, up in (("toJet", 1), ("toMech", 0)):
    y = np.zeros(int(1.25 * SR)); at(y, clank(520, .6), 0); at(y, servo(.4, 170, 420) if up else servo(.4, 420, 170), .04, .9)
    for k, tt in enumerate((.17, .28, .38)): at(y, clank((410, 470, 540)[k if up else 2 - k], .75), tt)
    at(y, clank(230, 1.3), .5); at(y, fl(nz(.7), 420 if up else 260) * ev(.7, .01, .2), .52, 2.6 if up else 1.5); P(nm, tail(y, .6, .22), .95)
# —— 导弹 / 近战 ——
for i in range(2):
    d = 1.0; P(f"mlaunch{i}", sat(clank(300, .5)[:int(.3 * SR)].tolist() and at(np.zeros(int(d * SR)), clank(u(280, 340), .5), 0) + bp(nz(d), 400, 5200) * ev(d, .035, .24) * 1.1 + fl(nz(d), 260) * ev(d, .02, .2) * 2 + sw(320, 700, .3, d) * ev(d, .03, .2) * .15, 1.7), .8)
y = np.zeros(int(1.5 * SR)); [at(y, S[f"mlaunch{k % 2}"], k * .075, u(.6, 1)) for k in range(6)]; P("volley", sat(y, 1.2), 1)
for i in range(2):
    d = .55; t = T(d); m = np.exp(-((t - .12) / .06) ** 2); q = u(.95, 1.05); hum = np.sin(2 * np.pi * (92 * q * t + 1.6 * np.exp(-((t - .13) / .07) ** 2))); P(f"blade{i}", bp(nz(d), 600, 5200) * m * 1.2 + sat(hum * (1 + .5 * np.sin(2 * np.pi * 184 * t)), 3) * ev(d, .03, .14) * .7 + fl(nz(d), 6500, "high") * np.exp(-((t - .13) / .035) ** 2) * .5, .85)
for i in range(2): d = 1.0; P(f"bladehit{i}", tail(sat(bp(nz(d), 1600, 9000) * ev(d, .0006, .09) * 1.3 + modal(d, [f * u(.95, 1.05) for f in (610, 1370, 2290, 3710)], .18) * .7 + sw(210, 34, .04, d) * ev(d, .001, .17) * 2, 2.4), .7, .3), 1)
d = 1.3; P("hammerx", tail(sat(sw(120, 28, .06, d) * ev(d, .001, .3) * 2.6 + modal(d, (171, 316, 540, 905), .35) + bp(nz(d), 300, 3500) * ev(d, .001, .06) * 1.6, 2.4), 1, .35), 1)
d = 1.1; P("parryx", tail(modal(d, (1046, 1568, 2489, 3729, 5274), .34) * .9 + bp(nz(d), 3000, 11000) * ev(d, .0004, .03) * 1.4 + sw(260, 60, .03, d) * ev(d, .0008, .1) * 1.6, 1, .35, 800, 8000), .95)
# —— 散热 / 裂口 / 舰 ——
d = 1.7; t = T(d); P("ventx", bp(nz(d), 1500, 7500) * ev(d, .012, .4) + bp(nz(d), 300, 1200) * ev(d, .01, .22) * .8 + at(np.zeros(len(t)), clank(360, .8), 0) + sw(900, 180, .5, d) * ev(d, .02, .3) * .1, .7)
d = 2.6; t = T(d); k = np.minimum(1, t / 1.1) ** 2 * np.exp(-np.maximum(0, t - 1.15) / .45); P("riftx", sat((sw(34, 62, 1., d) * 1.6 + sum(np.sin(2 * np.pi * f * t + 2.5 * np.sin(2 * np.pi * 5.3 * t)) for f in (73, 77.5, 110, 116)) * .35) * k + bp(nz(d), 250, 2600) * k * (.5 + .5 * np.sin(2 * np.pi * 13 * t)) * .8 + at(np.zeros(len(t)), boom(1.4, 46, 30, .3, 200), 1.12, .9), 1.8), 1)
d = 2.2; P("salvo", tail(at(at(at(np.zeros(int(d * SR)), S["bigshot"], 0), S["bigshot"], .16, .85), S["bigshot"], .31, .95), 1.6, .4, 80, 1800), 1)
# —— 通讯 / 提示：短、干净，和音乐同调（E 小调）——
def tone(f, d, r): return (np.sin(2 * np.pi * f * T(d)) + .25 * np.sin(4 * np.pi * f * T(d))) * ev(d, .002, r)
P("radioIn", at(bp(nz(.16), 1200, 3200) * ev(.16, .004, .05) * .5, tone(988, .1, .03), .03, .6), .45); P("radioOut", bp(nz(.12), 1200, 3200) * ev(.12, .003, .035), .35)
y = np.zeros(int(.4 * SR)); at(y, tone(1318.5, .2, .05), 0); at(y, tone(1975.5, .3, .07), .07); P("lockx", y, .5)
y = np.zeros(int(.5 * SR)); [at(y, tone(1480, .09, .04), k * .11) for k in range(4)]; P("inbound", sat(y, 1.6), .6)
y = np.zeros(int(1.0 * SR)); [at(y, tone(f, .8, .22), k * .06) for k, f in enumerate((659.3, 987.8, 1318.5))]; P("good", tail(y, .8, .3, 400, 6000), .6)
# —— 循环 ——
d = 2.5; t = T(d); P("eng_lp", loop(fl(nz(d), 190) * 2.4 + bp(nz(d), 300, 1300) * .35 + np.sin(2 * np.pi * 48 * t) * .25 + np.sin(2 * np.pi * 96 * t) * .15), .8)
P("burn_lp", loop(sat(fl(nz(d), 320) * 2.2 * (1 + .35 * np.clip(fl(nz(d), 24) * 6, -1, 1)) + bp(nz(d), 500, 4200) * .55 + np.sin(2 * np.pi * 64 * t) * .3, 1.4)), .85)
P("jet_lp", loop(fl(nz(d), 420) * 1.4 + bp(nz(d), 1700, 2500, 1) * .5 + sum(np.sin(2 * np.pi * f * t) for f in (524, 788, 1052)) * .045 + np.sin(2 * np.pi * 80 * t) * .35), .8)
P("hum_lp", loop(sum(np.sin(2 * np.pi * f * t + u(0, 6)) * a for f, a in ((44, 1), (66, .5), (88.4, .4), (132, .2))) + bp(nz(d), 200, 700) * .16), .6)
d = 1.65; t = T(d); y = np.zeros(len(t)); [at(y, sw(95, 44, .03, .22) * ev(.22, .004, .06), k) for k in (.3, .52, 1.1, 1.32)]; P("heart_lp", y[int(.25 * SR):int(.25 * SR) + int(1.4 * SR)] if 0 else at(at(np.zeros(int(1. * SR)), sw(95, 44, .03, .22) * ev(.22, .004, .06), .05), sw(90, 42, .03, .22) * ev(.22, .004, .06), .29, .8), .9)
# —— 仍在用的旧声音 ——
old = json.load(open(OLD + "sfx.json")); raw = np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", OLD + "sfx.mp3", "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout, "<f4")
KEEP = "chargeup steam alarm reload empty awaken guard servo dodge whoosh launch mission clear burst slam tide horn heal relay card unlock beep blink lock roar land type ui fail tick iai".split()
for n in KEEP: a, l = old[n]; S[n] = raw[int(a * SR):int((a + l) * SR)].astype(float)
PAD = .1; out = [np.zeros(int(.05 * SR))]; pos = len(out[0]); meta = {}
for n, x in S.items():
    if n.endswith("_lp"): p = int(PAD * SR); meta[n] = [round((pos + p) / SR, 5), round(len(x) / SR, 5)]; x = np.concatenate([x[-p:], x, x[:p]]) if len(x) > p else x
    else: x = x.copy(); f = min(len(x), int(.02 * SR)); x[-f:] *= np.linspace(1, 0, f); meta[n] = [round(pos / SR, 5), round(len(x) / SR, 5)]
    out += [x, np.zeros(int(.06 * SR))]; pos += len(x) + int(.06 * SR)
y = np.concatenate(out); assert np.isfinite(y).all(); y = np.clip(y * .92, -1, 1)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "128k", OUT + "/x_sfx.mp3"], input=(y * 32767).astype("<i2").tobytes(), check=True)
json.dump(meta, open(OUT + "/x_sfx.json", "w"), separators=(",", ":")); y.astype("<f4").tofile(OUT + "/x_sfx.f32")
print(len(S), "个声音", round(len(y) / SR, 1), "秒", os.path.getsize(OUT + "/x_sfx.mp3") // 1024, "KB")
for n in S:
    if n in KEEP: continue
    x = S[n]; w = max(1, int(.01 * SR)); e = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, "same")); X = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); c = (X * f).sum() / X.sum()
    print(f"{n:11} {len(x)/SR:4.2f}s 全频 {20*np.log10(e.max()+1e-9):6.1f}dB 手机(>300Hz) {20*np.log10(np.sqrt(np.convolve(fl(x,300,"high",4)**2,np.ones(w)/w,"same")).max()+1e-9):6.1f}dB 重心 {c:5.0f}Hz <150Hz {X[f<150].sum()/X.sum()*100:3.0f}%")
