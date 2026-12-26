#!/usr/bin/env python3
# 地面版配乐：重金属 —— 降调失真吉他、双踩、切分重复乐句。纯 numpy 合成（原创），乐器和环形混音沿用 audio_space.py。
#   python3 src/audio_metal.py [--out DIR] [battle boss final]   → battle.mp3 boss.mp3 final.mp3
# 三首共用太空战场的上行动机「0-2-4 | 3-4-6-7」，只在副歌出现；其余时间让 riff 说话。
import sys, os, time
sys.argv, AV = sys.argv[:1], sys.argv[1:]
import numpy as np, audio_space as A
from audio_space import SR, Song, filt, sat, fade, adsr, saw, pulse, hz, nz, ar, sw, cached, drums, bass, subb, lead, brass, choir, stac, hats16, riser, revc, mixdown, master, export, MIN, MOTIF, ANSWER
A.OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../assets/audio")
if "--out" in AV: i = AV.index("--out"); A.OUT = os.path.abspath(AV[i + 1]); del AV[i:i + 2]
PHR = (0, 1, 3, 5, 7, 8, 10)  # 弗里几亚：♭2 压在主音头上，金属味的来源
rng = np.random.default_rng(909)

# ---------------------------------------------------------------- 音色
def cab(x):  # 箱体：掏一点 400–700，抬 90–160 的「咚」和 1.8–3.4k 的「咬」，5k 以上收干净
    y = filt(filt(x, 72, "high"), 5200, "low", 4); return y + filt(y, (88, 170), "band") * 0.75 - filt(y, (420, 720), "band") * 0.42 + filt(y, (1700, 3500), "band") * 0.55
def amp(x, g): x = filt(x, 85, "high"); return np.tanh(np.tanh(x * g) * 2.1 + 0.16) - np.tanh(0.16)  # 两级削波，带一点偶次谐波
def strings(m, n, oct_=True):  # 五度强力和弦：每根弦都有自己的一点跑音
    return sum((saw(hz(m + s) * (1 + (rng.random() - .5) * .005), n, rng.random()) + .35 * pulse(hz(m + s), n, .3)) * g for s, g in ((0, 1), (7, .85)) + (((12, .5),) if oct_ else ()))
def pick(n): return filt(nz(n / SR)[:n], (1800, 6500), "band") * np.exp(-np.arange(n) / SR / .004)
@cached
def mute(m, d):  # 掌根闷音：短、沉、带拨片声
    n = int(d * SR); out = np.zeros((2, n)); t = np.arange(n) / SR
    for c in (0, 1): x = strings(m, n, False); e = np.exp(-t / .055); x = filt(x, 700) * (1 - .35 * e) + filt(x, 3000) * e + pick(n) * .9; out[c] = cab(amp(x * np.exp(-t / .13), 7)) * adsr(n, .0015, .075, .34, .012)
    return out
@cached
def ring(m, d):  # 放开的强力和弦
    n = int(d * SR); out = np.zeros((2, n))
    for c in (0, 1): out[c] = cab(amp(strings(m, n) + pick(n) * .8, 9)) * adsr(n, .002, .5, .8, .03)
    return out
@cached
def gtr(m, d):  # 单音主奏吉他：失真 + 揉弦
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m) * 2 ** (.32 * np.clip((t - .14) / .18, 0, 1) * np.sin(2 * np.pi * 5.8 * t) / 12); x = saw(f, n, .1) + .5 * saw(f * 1.003, n, .6) + .25 * saw(f * .5, n, .2)
    y = filt(np.tanh(filt(np.tanh(x * 3), 3200) * 3), (260, 5200), "band"); return y * adsr(n, .004, .3, .82, .03)
@cached
def squeal(m, d):  # 泛音尖啸：句尾一声
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m) * 2 ** (np.clip(t / .06, 0, 1) * .5 / 12 + .7 * np.sin(2 * np.pi * 6.4 * t) * np.clip(t / .2, 0, 1) / 12); x = np.sin(2 * np.pi * np.cumsum(f) / SR) + .6 * np.sin(4 * np.pi * np.cumsum(f) / SR + 1)
    return filt(np.tanh(x * 2.6), (700, 6500), "band") * adsr(n, .01, .5, .6, .08)
@cached
def grind(m, d):  # 贝斯：拨片 + 过载，跟吉他咬在一起
    f = hz(m); n = int(d * SR); t = np.arange(n) / SR; x = saw(f, n, .1) + .6 * pulse(f, n, .3); e = np.exp(-t / .07); lo = filt(x, 300)
    y = np.sin(2 * np.pi * f * t) * 1.0 + np.sin(np.pi * f * t) * .42 + sat(lo * 1.2, 2.4) * .8 + filt(np.tanh((x + pick(n) * 1.2) * 5), (500, 2600), "band") * (.22 + .4 * e); return y * adsr(n, .002, .14, .72, .012)
def kit():
    K = drums(); d = .3; t = ar(d)
    b = np.sin(sw(168, 50, .03, d)) * np.exp(-t / .085); K["bd"] = fade(sat(b * 1.7 + filt(nz(d), (2600, 7000), "band") * np.exp(-t / .0032) * 1.15 + np.sin(2 * np.pi * 3100 * t) * np.exp(-t / .004) * .3, 2.3) + filt(sat(b * 4, 3), (110, 340), "band") * np.exp(-t / .05) * .4)  # 双踩要「哒」得清楚
    d = .42; t = ar(d); tone = np.sin(sw(238, 176, .02, d)) * np.exp(-t / .075) + .45 * np.sin(sw(395, 320, .02, d)) * np.exp(-t / .05); room = filt(nz(d), (300, 5200), "band") * np.exp(-t / .13) * .3
    K["snr"] = fade(sat(filt(nz(d), (1400, 9000), "band") * np.exp(-t / .085) + filt(nz(d), (260, 1500), "band") * np.exp(-t / .05) * .8 + tone * 1.25 + room, 2.6), 30)
    d = 1.5; t = ar(d); K["china"] = fade(np.stack([filt(sat(filt(nz(d), 1800, "high") * np.exp(-t / .3) + sum(np.sin(2 * np.pi * f * t + i * c) for i, f in enumerate((1210, 1873, 2650, 3411, 4720))) * .16 * np.exp(-t / .22), 2), 900, "high") for c in (1, 2)]), 120)
    d = 1.0; t = ar(d); K["clank"] = fade(sum(np.sin(2 * np.pi * 410 * k * t + i) * np.exp(-t / (.22 / (1 + i * .4))) * .85 ** i for i, k in enumerate((1, 1.59, 2.14, 2.76, 3.42, 4.18, 5.4, 6.77))) * .4 + filt(nz(d), (1500, 7000), "band") * np.exp(-t / .012), 60)  # 砸钢板
    K["zap"] = fade(np.sin(sw(74, 26, .5, 1.6)) * np.exp(-ar(1.6) / .7), 60)
    return K

# ---------------------------------------------------------------- 乐句：16 步一小节；数字 = 闷音（相对根音的半音），大写 = 放开的和弦（持续到下一个记号），'.' 空，'-' 延续
DEG = {c: i for i, c in enumerate("0123456789ab")} | {c: i for i, c in enumerate("OPQRSTUVWXYZ")}  # 小写数字闷音，O=0 P=1 Q=2 R=3 S=4 T=5 U=6 V=7 W=8 X=9 Y=10 Z=11
def riff(S, bar, p, root, g=1.0, bus="gtr", bs=True, step=None):
    st = 4 / len(p) if step is None else step; i = 0
    while i < len(p):
        c = p[i]
        if c in ".-": i += 1; continue
        j = i + 1
        while j < len(p) and p[j] == "-": j += 1
        k = DEG[c]; op = c.isalpha() and c.isupper(); d = round((j - i) * st * S.q * (.98 if op else .94), 4); b = bar * 4 + i * st; v = g * (1 if i % (len(p) // 4) == 0 else .88)
        S.add(bus, (ring if op else mute)(root + k, max(d, .07)), b, v)
        if bs: S.add("bass", grind(root + k, max(d, .07)), b, v)
        i = j
def dbl(S, K, bar, p, g=1.0):  # 双踩：连续的 16 分里交替左右脚，弱的那只轻一点
    n = 0
    for i, c in enumerate(p):
        if c == ".": n = 0; continue
        S.add("kick", K["bd"], bar * 4 + i * 4 / len(p), g * ((1 if n % 2 == 0 else .86) if c == "x" else .6) * (.95 + .1 * rng.random()), 0)
        if i % (len(p) // 8) == 0: S.kicks.append(bar * 4 + i * 4 / len(p))
        n += 1
def cym(S, K, bar, p, name="oh", g=1.0, pan=-.25):
    for i, c in enumerate(p):
        if c in "xo": S.add("hat" if name in ("oh", "hh") else "crash", K[name][i % 4] if name == "hh" else K[name], bar * 4 + i * 4 / len(p), g * (1 if c == "x" else .55), pan)
def tomfill(S, K, bar, a=8):  # 滚过一圈嗵鼓，最后砸在下一小节
    for i in range(a, 16): u = (i - a) / max(1, 15 - a); (S.add("sn", K["snr"], bar * 4 + i / 4, .7 + .25 * u) if i % 4 == 0 else S.add("tom", K["tom"][min(3, int(u * 4))], bar * 4 + i / 4, .8 + .25 * u, .5 - u)); S.add("kick", K["bd"], bar * 4 + i / 4, .8)
SPEC = lambda **k: [(n, *{**dict(kick=(-9.4, 0, .02, 0), sn=(-9.4, 0, .2, 0), hat=(-22, 0, .05, 0), crash=(-17, 0, .22, 0), tom=(-11, 0, .28, 0), clank=(-17, 0, .35, .12), boom=(-11, 0, .25, 0), fx=(-17, 0, .3, 0), bass=(-10.6, .3, 0, 0), gtr=(-7.6, .14, .04, 0), pad=(-20, .25, .55, 0), choir=(-17, .2, .6, 0), brass=(-14, .12, .4, .1), solo=(-11.6, .1, .28, .26), ost=(-19, .15, .25, .15)), **k}[n]) for n in ("kick", "sn", "hat", "crash", "tom", "clank", "boom", "fx", "bass", "gtr", "pad", "choir", "brass", "solo", "ost")]

# ---------------------------------------------------------------- 战斗：D 调（降到低音 D）168 BPM 40 小节
def battle():
    S = Song(168, 40); K = kit(); q = S.q; D = 38; L = 62; sc = MIN
    A1 = ("000.00.300.00.1.", "000.00.300.0O---", "000.00.300.00.1.", "R--.P--.0.0.O---")            # 切分闷音 + 句尾放开
    A2 = ("000.00.300.00.5.", "000.00.700.0O---", "000.00.300.00.5.", "T--.R--.P--.Y---")
    B = ("O--O--O-0000O---", "R--R--R-3333R---", "P--P--P-1111P---", "T--R--P-0000O---")                  # 半速砸拍
    prog = [0, 8, 10, 0, 0, 8, 3, 7]                                                                     # 副歌和弦（半音）
    for bar in range(40):
        s, i = bar // 8, bar % 8; last = i == 7
        if s in (0, 1, 3):
            P = A1 if (s == 0 or i < 4 and s != 1) else A2; riff(S, bar, P[bar % 4], D)
            kp = "xxx.xx.xxx.xx.x." if bar % 4 != 3 else "x..xx..xx.x.x..."; kp = "xxxxxxxxxxxxxxxx" if s == 3 and i % 2 else kp; dbl(S, K, bar, kp if not last else "x..xx..x........")
            if not last:
                for b in (1, 3): S.add("sn", K["snr"], bar * 4 + b, 1)
                S.pat("sn", K["sn"], bar, ".......o.o......", .8, softg=.25)
            cym(S, K, bar, "x.x.x.x.x.x.x.x." if s else "x...x...x...x...", "oh" if s else "hh", 1 if s else 1.2)
            if s == 0: cym(S, K, bar, "..x...x...x...x.", "hh", .7, .25)
            if s == 3 or s == 1:
                for k, o in enumerate((0, 12, 7, 12, 3, 12, 7, 10) * 2): S.add("ost", stac(L + o + (1 if bar % 4 == 2 and o == 3 else 0), round(q / 4 * 1.1, 4)), bar * 4 + k / 4, .8 if k % 4 else 1, .45 if k % 2 else -.45)
        elif s == 2:                                                                                     # 副歌：双踩铺满，动机在上面唱
            r = prog[i]; r2 = r - 12 if r > 7 else r; riff(S, bar, "O--.0000O--.0000" if not last else "O--.0000V-V-V-V-", D + r2)
            dbl(S, K, bar, "x.xxx.xxx.xxx.xx" if not last else "x...x...xxxxxxxx")
            if not last:
                for b in (1, 3): S.add("sn", K["snr"], bar * 4 + b, 1)
            cym(S, K, bar, "x...x...x...x...", "ride", 1.4, -.3); S.chord("pad", A.pad, bar, (r, "m" if r in (0, 7) else "M"), 50, 1.0)
        else:                                                                                            # 半速：每一拍都像砸桩
            riff(S, bar, B[bar % 4], D); dbl(S, K, bar, ("x..x..x.xxxxx...", "x..x..x.xxxxx.xx")[bar % 2] if not last else "x..x..x.........")
            if not last: S.add("sn", K["snr"], bar * 4 + 2, 1.15); S.add("clank", K["clank"], bar * 4 + 2, 1, .2)
            cym(S, K, bar, "x...x...x...x...", "china" if i >= 4 else "oh", .5 if i >= 4 else 1.1, .3)
            S.add("clank", K["clank"], bar * 4 + (3.5 if bar % 2 else 1.5), .6, -.4)
        if last: tomfill(S, K, bar)
        if i in (0, 4): S.add("crash", K["crash"], bar * 4, 1 if i == 0 else .7)
        if i == 0: S.add("boom", K["boom"], bar * 4, 1)
        if bar % 4 == 3 and s in (0, 3): S.add("solo", squeal(L + 24 + (0 if s == 0 else 3), round(q * .9, 4)), bar * 4 + 3, .55, .3)
    S.mel("solo", gtr, MOTIF, 16, L, sc, 1.0); S.mel("solo", gtr, ANSWER, 18, L, sc, 1.0); S.mel("solo", gtr, MOTIF, 20, L, sc, 1.0); S.mel("solo", gtr, [(0, 7, .75), (.75, 8, .75), (1.5, 9, 1.5), (3, 8, 1), (4, 7, 1.5), (5.5, 6, 1), (6.5, 4, 1.5)], 22, L, sc, 1.0)
    S.mel("brass", brass, [(0, 0, 3.6), (4, 5, 3.6), (8, 6, 3.6), (12, 7, 3.6), (16, 7, 3.6), (20, 5, 3.6), (24, 9, 3.6), (28, 8, 3.6)], 16, L - 12, sc, .8)
    for bar in (16, 32): S.add("fx", riser(4 * q), (bar - 1) * 4, .7); S.add("fx", revc(4 * q), (bar - 1) * 4, .5)
    return master(mixdown(S, SPEC(), 1.4), -13.6, 1.12, .86)

# ---------------------------------------------------------------- 首领：低音 C 调 弗里几亚 144 BPM 32 小节，更慢更沉，三连切分
def boss():
    S = Song(144, 32); K = kit(); q = S.q; C = 36; L = 60; sc = PHR
    R1 = ("0..0..0.00..P---", "0..0..0.00..R-Q-", "0..0..0.00..P---", "U---T---R---P---")                     # 3+3+2，♭5 往下掉
    R2 = ("0000001100000033", "0000001100000066", "0000001100000033", "U-T-R-P-O---0000")
    R3 = ("O-------....0.00", "P-------....1.11", "O-------....0.00", "U-------T---P---")
    for bar in range(32):
        s, i = bar // 8, bar % 8; last = i == 7
        if s == 0 or s == 3 and i < 4:
            riff(S, bar, R1[bar % 4], C); dbl(S, K, bar, ("x..x..x.xx..x...", "x..x..x.xx..x.xx")[bar % 2] if not last else "x...x...")
            for b in ((2,) if s == 0 else (1, 3)): last or S.add("sn", K["snr"], bar * 4 + b, 1.12)
            cym(S, K, bar, "x...x...x...x...", "china", .42, .3); S.add("clank", K["clank"], bar * 4 + 3, .9, -.35)
        elif s == 1 or s == 3:
            riff(S, bar, R2[bar % 4], C); dbl(S, K, bar, "xxxxxxxxxxxxxxxx" if not last else "xxxxxxxx........")
            for b in (1, 3): last and b == 3 or S.add("sn", K["snr"], bar * 4 + b, 1)
            cym(S, K, bar, "x.x.x.x.x.x.x.x.", "oh", .9); cym(S, K, bar, "x...x...", "ride", 1.2, .3)
            for k, o in enumerate((0, 1, 0, 7, 0, 6, 0, 3) * 2): S.add("ost", stac(L + 12 + o, round(q / 4 * 1.1, 4)), bar * 4 + k / 4, .9 if k % 4 else 1.1, .5 if k % 2 else -.5)
        else:                                                                                            # 压下来的半速 + 合唱
            riff(S, bar, R3[bar % 4], C); dbl(S, K, bar, "x.....x.x...xxxx" if i >= 4 else "x.....x.x.....xx") if not last else dbl(S, K, bar, "x.......")
            last or S.add("sn", K["snr"], bar * 4 + 2, 1.2); S.add("clank", K["clank"], bar * 4 + 2, 1, .25); S.add("boom", K["zap"], bar * 4, .9)
            for o in (0, 7, 12): S.add("choir", choir(48 + (0, 1, 0, 6)[bar % 4] + o, round(q * 3.9, 4)), bar * 4, 1, (o - 6) * .05)
            cym(S, K, bar, "x...x...x...x...", "oh", 1)
        if last: tomfill(S, K, bar)
        if i in (0, 4): S.add("crash", K["crash"], bar * 4, 1 if i == 0 else .7); S.add("boom", K["boom"], bar * 4, 1 if i == 0 else .6)
    T1 = [(0, 0, 1.5), (1.5, 1, 1.5), (3, 4, 3), (6, 3, 1), (7, 1, 1), (8, 0, 1.5), (9.5, 1, 1.5), (11, 5, 3), (14, 4, 2)]
    S.mel("brass", brass, T1, 8, L, sc, 1.0); S.mel("brass", brass, T1, 12, L, sc, 1.0); S.mel("brass", brass, [(b, d - 3 if d > 2 else d, l) for b, d, l in T1], 12, L, sc, .6)
    S.mel("solo", gtr, [(0, 7, 3), (3, 8, 1), (4, 11, 2.5), (6.5, 10, 1.5), (8, 8, 3), (11, 7, 1), (12, 8, .5), (12.5, 7, .5), (13, 5, .5), (13.5, 4, 2.5)], 16, L, sc, 1.0); S.mel("solo", gtr, [(0, 7, 3), (3, 8, 1), (4, 12, 2.5), (6.5, 11, 1.5), (8, 10, 1.5), (9.5, 8, 1.5), (11, 7, 1), (12, 4, 3.8)], 20, L, sc, 1.0)
    S.mel("brass", brass, T1, 28, L, sc, 1.0)
    for bar in (8, 24): S.add("fx", riser(4 * q), (bar - 1) * 4, .7); S.add("fx", revc(4 * q), (bar - 1) * 4, .5)
    return master(mixdown(S, SPEC(kick=(-9.0, 0, .02, 0), choir=(-14.5, .2, .6, 0), clank=(-16, 0, .4, .12)), 1.8), -13.4, 1.12, .86)

# ---------------------------------------------------------------- 终局：D 小调 176 BPM 48 小节，全速，副歌拉满
def final():
    S = Song(176, 48); K = kit(); q = S.q; D = 38; L = 62; sc = MIN
    G1 = ("0003000500030001", "000300050007O---", "0003000500030001", "R-P-O-Y-W---V---"); G2 = ("0.00.0T-0.00.0R-", "0.00.0T-0.00V-T-", "0.00.0T-0.00.0R-", "W---Y---O---P---")
    CH = [0, 8, 3, 10, 0, 8, 10, 7]; Q = {0: "m", 7: "m", 5: "m"}
    for bar in range(48):
        s, i = bar // 8, bar % 8; last = i == 7
        if s in (0, 1):
            P = G1 if s == 0 else G2; riff(S, bar, P[bar % 4], D); dbl(S, K, bar, ("x.xxx.xxx.xxx.xx" if s == 0 else "x.xx.xx.x.xx.xx.") if not last else "x.x.x.x.")
            for b in ((1, 3) if s == 0 else (.5, 1.5, 2.5, 3.5)): last and b >= 2 or S.add("sn", K["snr"], bar * 4 + b, 1 if s == 0 else .88)
            cym(S, K, bar, "x.x.x.x.x.x.x.x.", "oh" if s == 0 else "hh", 1); cym(S, K, bar, "x...x...", "ride", 1, .3)
        elif s in (2, 3, 5):                                                                             # 副歌
            r = CH[i]; r2 = r - 12 if r > 7 else r; riff(S, bar, "O--.0.00O--.0.00" if s != 5 else "O--O--O-O--O--0-", D + r2); dbl(S, K, bar, "xxxxxxxxxxxxxxxx" if not last else "x...x...xxxxxxxx")
            for b in (1, 3): last and b == 3 or S.add("sn", K["snr"], bar * 4 + b, 1.05)
            cym(S, K, bar, "x...x...x...x...", "china" if s == 5 else "ride", .4 if s == 5 else 1.4, -.3); S.chord("pad", A.pad, bar, (r, Q.get(r, "M")), 50, 1.0)
            for o in (0, 7, 12): S.add("choir", choir(50 + r2 + o, round(q * 3.9, 4)), bar * 4, 1, (o - 6) * .05)
        else:                                                                                            # 塌下来再起：半速 + 军鼓滚奏
            riff(S, bar, ("O-------0.0.O---", "W-------8.8.W---", "Y-------a.a.Y---", "V-------7.7.7777")[bar % 4] if i < 6 else "V-V-V-V-VVVVVVVV", D if (bar % 4 in (0, 3) or i >= 6) else D - 12); S.add("boom", K["zap"], bar * 4, .9)
            if i < 6: dbl(S, K, bar, "x.....x.x.....xx"); S.add("sn", K["snr"], bar * 4 + 2, 1.15); S.add("clank", K["clank"], bar * 4 + 2, 1, .2)
            else: dbl(S, K, bar, "x.x.x.x.xxxxxxxx")
            cym(S, K, bar, "x...x...x...x...", "oh", 1)
        if last and s != 4: tomfill(S, K, bar)
        if i in (0, 4): S.add("crash", K["crash"], bar * 4, 1 if i == 0 else .75)
        if i == 0: S.add("boom", K["boom"], bar * 4, 1)
    S.build(K["snr"], 38, 2, .8); S.add("fx", riser(8 * q), 38 * 4, 1); S.add("fx", riser(4 * q), 15 * 4, .7); S.add("fx", revc(4 * q), 15 * 4, .5)
    E1 = [(0, 7, .75), (.75, 9, .75), (1.5, 11, 1.5), (3, 10, 1), (4, 9, .75), (4.75, 8, .75), (5.5, 7, 2.5)]; E2 = [(0, 7, .75), (.75, 9, .75), (1.5, 11, 1.5), (3, 12, 1), (4, 13, 1.5), (5.5, 11, 2.5)]
    for b0, g in ((16, 1), (24, 1), (40, 1.05)):
        S.mel("solo", gtr, MOTIF, b0, L, sc, g); S.mel("solo", gtr, ANSWER, b0 + 2, L, sc, g); S.mel("solo", gtr, E1 if b0 == 16 else E2, b0 + 4, L, sc, g); S.mel("solo", gtr, [(0, 9, 1.5), (1.5, 8, 1.5), (3, 6, 1), (4, 8, 1.5), (5.5, 7, 1), (6.5, 4, 1.5)], b0 + 6, L, sc, g)
        if b0 > 16: S.mel("solo", gtr, [(b, d - 2, l) for b, d, l in MOTIF], b0, L, sc, .6, .4); S.mel("solo", gtr, [(b, d - 2, l) for b, d, l in ANSWER], b0 + 2, L, sc, .6, .4)
        S.mel("brass", brass, [(k * 4, (0, 5, 2, 6, 7, 5, 6, 4)[k], 3.7) for k in range(8)], b0, L - 12, sc, .9)
    S.mel("brass", brass, [(0, 0, 1.5), (1.5, 2, 1.5), (3, 4, 5), (8, 3, 1.5), (9.5, 4, 1.5), (11, 6, 5), (16, 7, 6), (22, 6, 2)], 32, L, sc, 1.0)
    for bar in (3, 7, 11): S.add("solo", squeal(L + 24 + (0, 3, 5)[bar // 4], round(q * .9, 4)), bar * 4 + 3, .5, -.3)
    return master(mixdown(S, SPEC(solo=(-11, .1, .28, .26), choir=(-18.5, .2, .6, 0)), 1.7), -13.3, 1.12, .86)

TRACKS = {"battle": battle, "boss": boss, "final": final}
if __name__ == "__main__":
    for n in [a for a in AV if not a.startswith("--")] or list(TRACKS):
        t0 = time.time(); A._C.clear(); y, l = TRACKS[n](); path, pk = export(y, n, "128k"); print(f"{n}: 循环 {y.shape[1] / SR:.3f} 秒  {l:.1f} LUFS  峰值 {pk:.2f} dBFS  {os.path.getsize(path) / 1e6:.2f} MB  [{time.time() - t0:.0f} 秒]", flush=True)
