"""短片《灯塔》配乐与音效（全部由程序合成）"""
import numpy as np, wave, sys
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
TOTAL = 116.0
N = int(SR * TOTAL)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)

def T(d): return np.arange(int(SR * d)) / SR
def add(sig, at, g=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N or len(sig) == 0: return
    j = min(N, i + len(sig)); s = sig[: j - i] * g
    L[i:j] += s * np.sqrt(.5 * (1 - pan)); R[i:j] += s * np.sqrt(.5 * (1 + pan))
def filt(x, kind, f, order=2):
    sos = butter(order, f, btype=kind, fs=SR, output='sos'); return sosfilt(sos, x)
def env_adsr(d, a, r):
    t = T(d); e = np.clip(t / max(a, 1e-4), 0, 1) * np.clip((d - t) / max(r, 1e-4), 0, 1); return e
def hz(m): return 440 * 2 ** ((m - 69) / 12)

# ---------- 乐器 ----------
def piano(m, d=2.6, vel=1.0):
    f = hz(m); t = T(d); s = np.zeros_like(t)
    for n in range(1, 9):
        fn = f * n * (1 + 0.0004 * n * n)
        s += np.sin(2 * np.pi * fn * t) * (1 / n ** 1.3) * np.exp(-t * (1.2 + n * 0.7))
    s *= np.clip(t / 0.004, 0, 1) * np.clip((d - t) / 0.3, 0, 1)
    click = filt(rng.standard_normal(len(t)), 'highpass', 2000) * np.exp(-t * 120) * 0.05
    return (s * 0.5 + click) * vel
def strings(ms, d, a=1.2, r=1.4, bright=2200):
    t = T(d); s = np.zeros_like(t)
    for m in ms:
        for det in (-0.12, -0.04, 0.05, 0.11):
            f = hz(m) * 2 ** (det / 12) * (1 + 0.003 * np.sin(2 * np.pi * 5.2 * t + rng.random() * 6))
            ph = np.cumsum(f) / SR; s += (2 * (ph % 1) - 1) * 0.12
    s = filt(s, 'lowpass', bright, 2); return s * env_adsr(d, a, r)
def pad(ms, d, a=2.0, r=2.0):
    t = T(d); s = np.zeros_like(t)
    for m in ms: s += np.sin(2 * np.pi * hz(m) * t) * .5 + np.sin(2 * np.pi * hz(m) * 2.003 * t) * .15
    return s * env_adsr(d, a, r) * 0.25
def timpani(m, g=1.0):
    d = 2.2; t = T(d); f = hz(m) * (1 + 0.15 * np.exp(-t * 30))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.2) + filt(rng.standard_normal(len(t)), 'lowpass', 400) * np.exp(-t * 18) * .4
    return s * g
def bell(m, d=3.0):
    t = T(d); f = hz(m); return sum(np.sin(2 * np.pi * f * k * t) * a * np.exp(-t * (1.5 + k)) for k, a in [(1, 1), (2.76, .4), (5.4, .2)]) * 0.35

# ---------- 环境音 ----------
def noise(d): return rng.standard_normal(int(SR * d))
def waves(t0, t1, g, rough=0.0):
    d = t1 - t0; n = filt(noise(d), 'lowpass', 500 + 700 * rough, 2); t = T(d)
    swell = 0.55 + 0.45 * np.sin(2 * np.pi * (0.11 + rough * 0.08) * t + 1) * np.sin(2 * np.pi * 0.047 * t)
    e = np.clip(t / 1.5, 0, 1) * np.clip((d - t) / 1.5, 0, 1)
    add(n * swell * e * 0.5, t0, g, -0.3); add(filt(noise(d), 'lowpass', 600, 2) * swell * e * 0.5, t0, g, 0.3)
def rain(t0, t1, g, ramp=(1.5, 1.5)):
    d = t1 - t0; t = T(d); e = np.clip(t / ramp[0], 0, 1) * np.clip((d - t) / ramp[1], 0, 1)
    for pan in (-0.6, 0.6): add(filt(noise(d), 'bandpass', [1800, 9000], 2) * e * 0.35, t0, g, pan)
def wind(t0, t1, g):
    d = t1 - t0; t = T(d); m = 0.5 + 0.5 * np.sin(2 * np.pi * 0.17 * t) * np.sin(2 * np.pi * 0.05 * t + 2)
    add(filt(noise(d), 'bandpass', [180, 900], 2) * m * np.clip(t / 2, 0, 1) * np.clip((d - t) / 1, 0, 1) * 0.8, t0, g)
def thunder(at, g=1.0, dist=0.0):
    d = 4.5; t = T(d); crack = filt(noise(d), 'highpass', 1500) * np.exp(-t * (18 + dist * 30)) * (1 - dist)
    rumble = filt(noise(d), 'lowpass', 160, 2) * (np.exp(-t * 0.9) * (1 - np.exp(-t * 8))) * 6
    add(crack * 0.8 + rumble, at, g)
def gull(at, g=0.25, pan=0.0):
    for k in range(3):
        d = 0.32; t = T(d); f = np.geomspace(1500, 900, len(t)) * (1 + 0.03 * np.sin(2 * np.pi * 40 * t))
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(4 * np.pi * np.cumsum(f) / SR)
        add(s * env_adsr(d, 0.02, 0.12), at + k * 0.38, g * (1 - k * 0.2), pan)

# ---------- 机械音效 ----------
def ratchet(t0, t1, g=0.3):
    t = t0
    while t < t1:
        d = 0.03; tt = T(d); add(filt(noise(d), 'bandpass', [2500, 6000], 2) * np.exp(-tt * 200), t, g, -0.4); t += 0.11
def lamp_on(at):
    d = 0.25; tt = T(d); add(filt(noise(d), 'lowpass', 800) * np.exp(-tt * 30) * 2, at, 0.5, -0.4)
    d = 6; tt = T(d); add((np.sin(2 * np.pi * 120 * tt) + .4 * np.sin(2 * np.pi * 240 * tt)) * env_adsr(d, .1, 1) * 0.05, at, 1, -0.4)
def buzz(t0, d, g=0.25):
    t = T(d); gate = (np.sin(2 * np.pi * 13 * t) > 0.2).astype(float)
    s = np.sign(np.sin(2 * np.pi * 100 * t)) * 0.4 + filt(noise(d), 'bandpass', [3000, 7000], 1) * 0.4
    add(s * gate * env_adsr(d, .01, .2), t0, g, 0.4)
def beep(at, f=1100, g=0.15, pan=0.3):
    d = 0.12; t = T(d); add(np.sin(2 * np.pi * f * t) * env_adsr(d, .005, .05), at, g, pan)
def power_down(at, g=0.4):
    d = 1.4; t = T(d); f = np.geomspace(900, 60, len(t)); add(np.sin(2 * np.pi * np.cumsum(f) / SR) * env_adsr(d, .01, .6), at, g)
def servo(at, d=0.6, g=0.2):
    t = T(d); f = 300 + 200 * np.sin(np.pi * t / d); ph = np.cumsum(f) / SR
    add(filt((2 * (ph % 1) - 1), 'bandpass', [400, 2500], 1) * env_adsr(d, .05, .1), at, g)
def metal_step(at, g=0.4):
    d = 0.35; t = T(d); s = filt(noise(d), 'bandpass', [300, 1800], 2) * np.exp(-t * 25) + np.sin(2 * np.pi * 70 * t) * np.exp(-t * 18) * .6
    add(s, at, g)
def clunk(at, g=0.7):
    d = 0.6; t = T(d); add(filt(noise(d), 'lowpass', 600) * np.exp(-t * 14) * 2 + np.sin(2 * np.pi * 55 * t) * np.exp(-t * 8), at, g)
def splash(at, g=0.5):
    d = 1.2; t = T(d); add(filt(noise(d), 'bandpass', [500, 6000], 2) * np.exp(-t * 4) * (1 - np.exp(-t * 40)), at, g, -0.5)
def sparks(at, g=0.4):
    for k in range(24): add(filt(noise(0.02), 'highpass', 4000) * 2, at + rng.random() * 0.9, g * rng.random(), rng.uniform(-.6, .1))
def power_up(at, d=2.3, g=0.6):
    t = T(d); f = np.geomspace(45, 420, len(t)); ph = np.cumsum(f) / SR
    s = filt(2 * (ph % 1) - 1, 'lowpass', 1800) * (t / d) ** 2 + filt(noise(d), 'bandpass', [800, 5000], 1) * (t / d) ** 3 * .5
    add(s * np.clip((d - t) / 0.05, 0, 1), at, g)
def boom_hit(at, g=1.0):
    d = 4; t = T(d); add(filt(noise(d), 'lowpass', 120, 2) * np.exp(-t * 1.2) * 6 + np.sin(2 * np.pi * 42 * t) * np.exp(-t * 1.5), at, g)
def beam_hum(t0, t1, g=0.08):
    d = t1 - t0; t = T(d); s = sum(np.sin(2 * np.pi * f * t) * a for f, a in [(110, 1), (220.5, .5), (330.7, .3)]) * (1 + .2 * np.sin(2 * np.pi * .5 * t))
    add(s * env_adsr(d, .5, 2), t0, g)
def solar_charge(at, d=2.0, g=0.15):
    t = T(d); f = np.geomspace(300, 1400, len(t)); add(np.sin(2 * np.pi * np.cumsum(f) / SR) * env_adsr(d, .3, .2) * (0.5 + 0.5 * np.sin(2 * np.pi * 12 * t)), at, g, 0.2)
def boot_chime(at, g=0.35):
    add(piano(84, 1.2, 0.9), at, g, 0.2); add(piano(91, 1.6, 0.9), at + 0.16, g, 0.2)
def flashlight_click(at, g=0.2):
    d = 0.02; add(filt(noise(d), 'highpass', 3000) * 3, at, g, -0.2)

# ---------- 配乐 ----------
B = 60 / 72  # 每拍 0.833 秒
MEL = [69, 72, 76, 74, 72, 71, 72, 67, 69, 72, 76, 79, 77, 76, 74, 72]
CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G
CH_C = [[48, 52, 55], [53, 57, 60], [57, 60, 64], [55, 59, 62]]  # C F Am G
def theme(t0, bars, vel=0.6, density=1, chords=CH, strings_g=0.0, pad_g=0.4, bass_g=0.25, mel=MEL, shift=0):
    for b in range(bars):
        c = chords[b % 4]; bt = t0 + b * 4 * B
        if pad_g: add(pad([m + shift for m in c], 4 * B + 1.5, 1.2, 1.5), bt, pad_g)
        if strings_g: add(strings([m + shift + 12 for m in c], 4 * B + 1.2, .9, 1.2), bt, strings_g)
        if bass_g: add(piano(c[0] - 12 + shift, 3.2, .8), bt, bass_g)
        for k in range(4):
            if density < 1 and (k % int(1 / density)): continue
            m = mel[(b * 4 + k) % len(mel)] + shift
            add(piano(m, 2.4, vel), bt + k * B, 0.55, 0.15)

# 1 开场 0–10：海浪 + 钢琴主题
waves(0, 46, 0.55); theme(1.6, 2, vel=.5, density=.5, pad_g=.35, bass_g=.2)
gull(3.2, .18, -.4); gull(6.4, .14, -.2)
# 2 点灯 10–24
add(pad([45, 52, 57], 14, 2, 2), 10, .35)
ratchet(13.2, 17.9, 0.22); lamp_on(18.0)
for k, m in enumerate([81, 84, 88, 86, 84, 83, 84, 79]): add(bell(m), 18.4 + k * B, .35, -.2)
theme(18.4, 2, vel=.45, density=.5, pad_g=.25, bass_g=.15)
# 3 白天 24–36：轻快
for k in range(14):
    bt = 24.2 + k * B * .5
    add(piano([72, 76, 79, 76][k % 4] + (0 if k < 8 else 2), 1.2, .45), bt, .45, .2)
add(pad([48, 52, 55], 6, .4, 1), 24, .3)
d = .5; add(filt(noise(d), 'bandpass', [1500, 5000], 1) * env_adsr(d, .02, .1) * .5, 26.3, .4)  # 收线
splash(26.6, .25); beep(27.35, 1500, .12); beep(27.5, 1800, .12)
theme(30.0, 2, vel=.55, density=1, chords=CH_C, mel=[72, 74, 76, 79, 76, 74, 72, 74, 76, 77, 79, 84, 83, 79, 76, 74], pad_g=.3, bass_g=.2)
gull(30.8, .3, -.3); gull(33.2, .22, .2)
# 4 微光 36–46
add(pad([45, 48, 52], 10, 2, 2), 36, .4)
buzz(39.0, 1.6, .22); beep(41.3, 700, .12, .4); beep(41.6, 700, .12, .4); beep(41.9, 700, .12, .4); power_down(42.4, .15)
for k, m in enumerate([69, 67, 64]): add(piano(m, 3, .5), 41.5 + k * 1.6, .5, .1)
# 5 风暴 46–60
waves(46, 68, 0.9, rough=1.0); wind(46, 68, 0.6); rain(46, 82, 0.9, (4, 2))
add(strings([33, 40], 10.5, 3, .4, 600), 46, .55)
for k in range(10): add(timpani(33 if k % 2 == 0 else 36, .7 + k * .05), 47 + k * .95)
thunder(49.0, .6, .5); thunder(52.5, .7, .3)
thunder(55.0, 1.2, 0); sparks(55.05, .45); clunk(55.9, .8); splash(56.3, .7)
# 6 海上 60–68
thunder(62.0, .7, .4); thunder(65.2, .6, .5)
for k in range(10): flashlight_click(60.4 + k * 0.63, .25)
for k, m in enumerate([76, 74, 72, 69]): add(piano(m, 3.5, .35), 61 + k * 1.7, .45, -.2)
# 7 抉择 68–82：张力渐强
waves(68, 94, 0.7, rough=.6)
for b in range(3):
    c = CH[b % 4]; add(strings([m + 12 for m in c], 4 * B + 1.2, 1.6, .8, 1400 + b * 500), 72 + b * 4 * B, .16 + b * .08)
servo(73.6, .5, .25); power_down(73.9, .35); add(pad([57, 64], 4, .2, 1), 73.7, .3)
for k in range(5): metal_step(75 + k * .8, .35)
clunk(79.5, .6); servo(79.9, .8, .3)
# 8 灯塔 82–94：高潮
power_up(82.0, 2.2, .7); boom_hit(84.1, 1.0)
add(strings([69, 72, 76, 81], 10, .1, 2.5, 3500), 84.1, .5)
beam_hum(84.1, 96, .06)
theme(84.1, 3, vel=.85, density=1, strings_g=.25, pad_g=.35, bass_g=.35)
for k in range(3): add(timpani(33 + [0, 5, 7][k], .7), 84.1 + k * 4 * B)
for k in range(3): servo(85 + k * 1.2, .9, .2)
# 9 黎明 94–104
waves(94, 116, 0.45); gull(95.5, .25, -.4); gull(99.0, .2, .3); gull(103.5, .22, -.1)
theme(94.5, 2, vel=.5, density=.5, chords=CH_C, mel=[72, 74, 76, 79, 76, 74, 72, 67, 72, 74, 76, 77, 76, 74, 72, 72], pad_g=.4, bass_g=.2)
solar_charge(98.6, 2.0, .16); boot_chime(100.75, .5)
# 10 结尾 104–116
theme(104.2, 3, vel=.6, density=1, chords=CH_C, mel=[76, 79, 84, 83, 79, 77, 76, 74, 72, 74, 76, 79, 77, 76, 74, 72], strings_g=.15, pad_g=.45, bass_g=.25)
add(bell(84, 5), 110.0, .4); add(bell(88, 5), 110.25, .3); add(bell(91, 5), 110.5, .25)

# ---------- 混音：混响 + 压缩 + 淡出 ----------
ir_t = T(2.6); ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 2.4); ir = filt(ir, 'lowpass', 5000); ir /= np.sqrt(np.sum(ir ** 2))
for ch in (L, R):
    wet = fftconvolve(ch, ir)[:N] * 0.32
    ch += wet
fade = np.ones(N); fl = int(SR * 3); fade[-fl:] = np.linspace(1, 0, fl) ** 1.5
fade[: int(SR * 1.2)] = np.linspace(0, 1, int(SR * 1.2))
L *= fade; R *= fade
peak = max(np.max(np.abs(L)), np.max(np.abs(R)))
L = np.tanh(L / peak * 1.6) / np.tanh(1.6) * .9; R = np.tanh(R / peak * 1.6) / np.tanh(1.6) * .9
st = np.stack([L, R], 1)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype(np.int16).tobytes())
print('ok')
