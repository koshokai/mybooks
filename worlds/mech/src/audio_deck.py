#!/usr/bin/env python3
# 机库、待命、航行的配乐：不再是舒缓的氛围曲，一进来就是「马上要出击」的紧张感。纯 numpy 合成（原创），乐器沿用 audio_space.py / audio_metal.py。
#   python3 src/audio_deck.py [--out DIR] [hangar calm s_deck s_cruise]
# hangar / s_deck：150 BPM 电子金属；calm：132 BPM 心跳脉冲（台词、结算时垫底，不抢话）；s_cruise：160 BPM 全速航行
import sys, os, time
AV = sys.argv[1:]; sys.argv = sys.argv[:1]
import numpy as np, audio_metal as M, audio_space as A
from audio_space import SR, Song, sat, filt, pbass, pluck, stac, lead, brass, choir, pad, hats16, riser, revc, mixdown, master, export, MIN, MOTIF, ANSWER
A.OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../assets/audio")
if "--out" in AV: i = AV.index("--out"); A.OUT = os.path.abspath(AV[i + 1]); del AV[i:i + 2]
PHR = M.PHR
SPEC = lambda **k: [(n, *{**dict(kick=(-9.6, 0, .02, 0), sn=(-11, 0, .22, 0), hat=(-22, 0, .06, 0), crash=(-18, 0, .25, 0), tom=(-12.5, 0, .3, 0), clank=(-18, 0, .4, .15), boom=(-11, 0, .28, 0), fx=(-17, 0, .3, 0), bass=(-10, .35, 0, 0), gtr=(-10.5, .2, .05, 0), pad=(-20, .35, .55, 0), choir=(-18, .2, .6, 0), brass=(-14, .15, .4, .1), solo=(-12.5, .1, .28, .26), ost=(-16.5, .25, .25, .2), arp=(-18, .25, .25, .28)), **k}[n]) for n in ("kick", "sn", "hat", "crash", "tom", "clank", "boom", "fx", "bass", "gtr", "pad", "choir", "brass", "solo", "ost", "arp")]

def run16(S, bar, root, p, g=1.0):  # 贝斯跑 16 分：重音按 3+3+2
    q = S.q
    for i, c in enumerate(p):
        if c == ".": continue
        S.add("bass", pbass(root + M.DEG[c], round(q / 4 * .95, 4)), bar * 4 + i / 4, g * (1 if i in (0, 3, 6, 8, 11, 14) else .74))

# ---------------------------------------------------------------- 机库：警报在响，人在跑，机体在点火
def deck(D=38, seed=0):
    S = Song(150, 40); K = M.kit(); q = S.q; L = D + 24
    BS = ("0000000000330011", "0000000000550011", "0000000000330011", "3333111100007755"); R = ("000.00.300.00.1.", "000.00.300.0O---", "000.00.300.00.1.", "R--.P--.0.0.O---")
    OS = (0, 7, 1, 0, 8, 7, 0, 3, 0, 7, 1, 0, 10, 8, 7, 3); CH = [0, 8, 10, 0, 0, 8, 3, 7]
    for bar in range(40):
        s, i = bar // 8, bar % 8; last = i == 7
        run16(S, bar, D if s != 2 else D + ((CH[i] - 12) if CH[i] > 7 else CH[i]), BS[bar % 4] if s != 2 else "0000000000000000", 1)
        for k, o in enumerate(OS): S.add("ost", stac(L + (o if s != 2 else (CH[i] + (0, 7, 12, 7)[k % 4]) % 24), round(q / 4 * 1.15, 4)), bar * 4 + k / 4, (.6 if s == 0 and i < 4 else .85) * (1.15 if k in (0, 3, 6, 8, 11, 14) else .8), .5 if k % 2 else -.5)
        if s == 0:                                                                                       # 点火：大鼓一下一下砸，警报从远处推近
            S.pat("kick", K["kick"], bar, "x...x...x...x..." if i < 4 else "x...x...x..xx...", 1, kick=True); S.pat("tom", K["taiko"], bar, "x.....x...x....." if not last else "x.x.x.x.xxxxxxxx", 1)
            S.pat("hat", K["hh"], bar, "..x...x...x...x." if i < 4 else "x.xxx.xxx.xxx.xx", 1, .25)
            if i >= 4: last or S.add("sn", K["snr"], bar * 4 + 2, .9)
            if bar % 2 == 0: S.add("brass", brass(L - 12 + (0, 1, 3, 1)[i // 2], round(q * 6.5, 4)), bar * 4, 1)
            if i >= 4: M.riff(S, bar, "0.....0.....0..." if not last else "O---P---R---P---", D, .8, bs=False)
        elif s in (1, 4):                                                                                # 全员就位：闷音吉他咬着贝斯走
            M.riff(S, bar, R[bar % 4], D, 1, bs=False); S.pat("kick", K["bd"], bar, "x..x..x.x..x..x." if not last else "x..x..x.........", 1, kick=True)
            for b in (1, 3): last and b == 3 or S.add("sn", K["snr"], bar * 4 + b, 1)
            S.pat("sn", K["sn"], bar, ".......o.o......", .8, softg=.25); M.cym(S, K, bar, "x.x.x.x.x.x.x.x.", "oh", .8); hats16(S, K, bar, .7)
            if last: M.tomfill(S, K, bar)
            S.add("clank", K["clank"], bar * 4 + (3.5 if bar % 2 else 1.5), .7, -.4)
            if s == 4: S.add("brass", brass(L - 12 + (0, 1, 3, 1, 0, 1, 5, 7)[i], round(q * 3.7, 4)), bar * 4, 1)
        elif s == 2:                                                                                     # 主题：吉他唱动机
            r = CH[i]; r2 = r - 12 if r > 7 else r; M.riff(S, bar, "O--.0000O--.0000" if not last else "O--.0000V-V-V-V-", D + r2, .95, bs=False)
            S.pat("kick", K["bd"], bar, "x.x...x.x.x...x." if not last else "x...x...xxxxxxxx", 1, kick=True)
            for b in (1, 3): last and b == 3 or S.add("sn", K["snr"], bar * 4 + b, 1.05)
            M.cym(S, K, bar, "x...x...x...x...", "ride", 1.3, -.3); hats16(S, K, bar, .8); S.chord("pad", pad, bar, (r, "m" if r in (0, 7) else "M"), D + 12, 1)
            if last: M.tomfill(S, K, bar, 8)
        else:                                                                                            # 倒计时：半速砸，合唱压着，最后两小节往上冲
            M.riff(S, bar, ("O--O--O-0000O---", "P--P--P-1111P---", "R--R--R-3333R---", "P--P--P-1111O---")[bar % 4], D, .95, bs=False); S.pat("kick", K["bd"], bar, "x..x..x.xx......" if i < 6 else "x.x.x.x.x.x.x.x.", 1, kick=True)
            i < 6 and S.add("sn", K["snr"], bar * 4 + 2, 1.1); S.add("clank", K["clank"], bar * 4 + 2, 1, .2); S.add("boom", K["zap"], bar * 4, .8); S.pat("tom", K["taiko"], bar, "x..x..x...x.x...", .9)
            for o in (0, 7, 12): S.add("choir", choir(D + 12 + (0, 1, 3, 1)[bar % 4] + o, round(q * 3.9, 4)), bar * 4, 1, (o - 6) * .05)
            M.cym(S, K, bar, "x...x...x...x...", "china", .4, .3)
        if i in (0, 4) and s: S.add("crash", K["crash"], bar * 4, 1 if i == 0 else .6)
        if i == 0: S.add("boom", K["boom"], bar * 4, 1)
    T = [(0, 7, .75), (.75, 8, .75), (1.5, 9, 1.5), (3, 8, 1), (4, 7, 1.5), (5.5, 6, 1), (6.5, 4, 1.5)]
    S.mel("solo", M.gtr, MOTIF, 16, L, MIN, 1); S.mel("solo", M.gtr, ANSWER, 18, L, MIN, 1); S.mel("solo", M.gtr, MOTIF, 20, L, MIN, 1); S.mel("solo", M.gtr, T, 22, L, MIN, 1); S.mel("brass", brass, [(k * 4, (0, 5, 6, 7, 7, 5, 9, 8)[k], 3.6) for k in range(8)], 16, L - 12, MIN, .8)
    S.build(K["snr"], 30, 2, .8)
    for b in (7, 15): S.add("fx", riser(4 * q), b * 4, .8); S.add("fx", revc(4 * q), b * 4, .5)
    S.add("fx", riser(8 * q), 30 * 4, 1)
    return master(mixdown(S, SPEC(), 1.5), -14.2, 1.12, .86)

# ---------------------------------------------------------------- 待命：台词和结算垫底。心跳 + 秒针 + 低音脉冲，没有旋律抢话，但一直绷着
def calm():
    S = Song(132, 32); K = M.kit(); q = S.q; D = 38; L = 62; RT = [0, 0, 1, 0, 8, 8, 10, 1]
    for bar in range(32):
        s, i = bar // 8, bar % 8; r = RT[i]; r2 = r - 12 if r > 7 else r
        run16(S, bar, D + r2, "0.000.000.000.00" if s % 2 == 0 else "0000000000000000", .9)
        S.pat("kick", K["kick2"], bar, "x..x......x..x.." if s == 0 else "x..x..x.x..x....", 1, kick=True)
        S.pat("hat", K["hh"], bar, "x...x...x...x..." if s == 0 else "x.x.x.x.x.x.x.xx", 1, .3)
        if s: S.pat("tom", K["taiko"], bar, "......x.....x..." if s == 1 else "x.....x...x.x...", .9); S.add("sn", K["sn"], bar * 4 + 2, .55)
        if s >= 2:
            for k, o in enumerate((0, 7, 12, 7, 1, 7, 12, 8, 0, 7, 12, 7, 3, 7, 1, 7)): S.add("ost", stac(L + (o + r2 if o not in (1, 3) else o + r2), round(q / 4 * 1.1, 4)), bar * 4 + k / 4, .7 + .3 * (k % 4 == 0), .5 if k % 2 else -.5)
        if s == 3: M.riff(S, bar, "0..0..0.0..0..0." if i < 7 else "O---P---R---P---", D + r2, .7, bs=False)
        S.chord("pad", pad, bar, (r, "m" if r in (0, 1) else "M"), 50, 1)
        if i % 2 == 0: S.add("brass", brass(L - 12 + (0, 1, -4, -2)[i // 2], round(q * 7, 4)), bar * 4, .8 if s % 2 else .55)
        if i == 0: S.add("boom", K["boom"], bar * 4, .9); s and S.add("crash", K["crash"], bar * 4, .5)
        if bar % 4 == 3: S.add("clank", K["clank"], bar * 4 + 3, .7, -.4)
    S.add("fx", riser(8 * q), 22 * 4, .8)
    return master(mixdown(S, SPEC(gtr=(-15, .2, .08, 0), ost=(-18, .25, .3, .25), pad=(-17, .3, .5, 0)), 1.7), -16.0, 1.12, .86)

# ---------------------------------------------------------------- 航行：喷口全开往前冲
def cruise():
    S = Song(160, 40); K = M.kit(); q = S.q; E = 40; L = 64; CH = [(0, "m"), (0, "m"), (8, "M"), (10, "M"), (0, "m"), (3, "M"), (5, "m"), (7, "m")]
    for bar in range(40):
        s, i = bar // 8, bar % 8; last = i == 7; r, ql = CH[i]; r2 = r - 12 if r > 7 else r; to = [r, r + (4 if ql == "M" else 3), r + 7, r + 12]
        run16(S, bar, E + r2, "0.000.000.000.00" if s != 2 else "0000000000000000", 1)
        for k in range(16): S.add("arp", pluck(L + to[(0, 2, 3, 1, 2, 3, 0, 2, 3, 1, 2, 3, 0, 2, 1, 3)[k]] % 24, round(q / 4 * .9, 4)), bar * 4 + k / 4, 1 if k % 4 == 0 else .75, .5 if k % 2 else -.5)
        if s == 3: S.pat("kick", K["kick"], bar, "x...x...x...x..." if i < 6 else "x.x.x.x.x.x.x.x.", 1, kick=True); S.pat("tom", K["taiko"], bar, "x..x..x...x.x...", 1); S.pat("hat", K["hh"], bar, "x.x.x.x.x.x.x.x.", .9, .25)
        else:                                                                                            # 碎拍：踩在切分上，往前推
            S.pat("kick", K["bd"], bar, ("x.....x...x.....", "x..x......x..x..")[bar % 2] if s != 2 else "x.x...x.x.x...x.", 1, kick=True)
            for b in (1, 3): last and b == 3 or S.add("sn", K["snr"], bar * 4 + b, 1)
            S.pat("sn", K["sn"], bar, ".......o.o.....o", .8, softg=.28); hats16(S, K, bar, 1)
            if last: M.tomfill(S, K, bar)
        if s in (1, 2, 4): M.riff(S, bar, ("000.00.000.00.0." if s != 2 else "O--.0000O--.0000") if not last else "O--O--O-V-V-V-V-", E + r2, .9, bs=False)
        S.chord("pad", pad, bar, (r, ql), 52, 1); i in (0, 4) and S.add("crash", K["crash"], bar * 4, 1 if i == 0 else .5); i == 0 and S.add("boom", K["boom"], bar * 4, 1)
        if s == 3: [S.add("choir", choir(52 + r2 + o, round(q * 3.9, 4)), bar * 4, 1, (o - 6) * .05) for o in (0, 7, 12)]
    for b0, v in ((16, M.gtr), (32, M.gtr)): S.mel("solo", v, MOTIF, b0, L, MIN, 1); S.mel("solo", v, ANSWER, b0 + 2, L, MIN, 1); S.mel("solo", v, MOTIF, b0 + 4, L, MIN, 1); S.mel("solo", v, [(0, 9, 1.5), (1.5, 8, 1.5), (3, 7, 1), (4, 8, 1.5), (5.5, 7, 2.3)], b0 + 6, L, MIN, 1)
    S.mel("brass", brass, [(k * 4, (0, 0, 5, 6, 7, 2, 3, 4)[k], 3.6) for k in range(8)], 8, L - 12, MIN, .9); S.mel("brass", brass, [(k * 4, (0, 0, 5, 6, 7, 9, 10, 11)[k], 3.6) for k in range(8)], 24, L - 12, MIN, 1)
    S.build(K["snr"], 30, 2, .8); S.add("fx", riser(8 * q), 30 * 4, 1); S.add("fx", riser(4 * q), 15 * 4, .8)
    return master(mixdown(S, SPEC(gtr=(-12, .2, .05, 0), arp=(-16, .25, .28, .3)), 1.5), -14.2, 1.12, .86)

TRACKS = {"hangar": deck, "calm": calm, "s_deck": lambda: deck(40), "s_cruise": cruise}
if __name__ == "__main__":
    for n in [a for a in AV if not a.startswith("--")] or list(TRACKS):
        t0 = time.time(); A._C.clear(); y, l = TRACKS[n](); path, pk = export(y, n, "112k"); print(f"{n}: 循环 {y.shape[1] / SR:.3f} 秒  {l:.1f} LUFS  峰值 {pk:.2f} dBFS  {os.path.getsize(path) / 1e6:.2f} MB  [{time.time() - t0:.0f} 秒]", flush=True)
