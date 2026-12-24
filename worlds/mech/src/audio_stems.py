#!/usr/bin/env python3
# 太空关动态配乐：把 audio_space.py 的战斗曲拆成两层，同时播放、随战况推拉。
#   a 层 = 底鼓 / 镲 / 贝斯 / 垫底 / 琶音（一直在）；b 层 = 军鼓 / 吉他 / 主旋律 / 铜管 / 冲击（打得激烈时推上来）
#   两层相加 = 完整混音；python audio_stems.py [--out DIR] battle|ace|final
import sys, os, numpy as np, audio_space as A
BASE = {"kick", "hat", "bass", "pad", "arp", "ost", "boom"}
if "--out" in sys.argv: i = sys.argv.index("--out"); A.OUT = os.path.abspath(sys.argv[i + 1]); del sys.argv[i:i + 2]
keep, mix0, master0 = {}, A.mixdown, A.master
def mixdown(S, spec, *a, **k):
    # 完整混音里 a 层的部分单独算一遍；b = 全部 - a（混响、延迟都是线性的，相减没有误差）
    full = mix0(S, spec, *a, **k); keep["a"] = mix0(S, [s for s in spec if s[0] in BASE], *a, **k); keep["full"] = full; return full
def master(y, target, drive=1.0, ceil=0.82):
    z, L = master0(y, -14.0, 1.0, 0.8)                       # 比原来松 1.7 LU：给枪炮和爆炸让出空间
    hp = lambda v: (lambda w: w - w.mean(1, keepdims=True))(A.cfilt(v, 30, "high"))
    f = hp(y); a = hp(keep["a"]); g = (z * f).sum() / (f * f).sum()
    r = np.where(np.abs(f) > 1e-3 * np.abs(f).max(), z / np.where(f == 0, 1, f), g); r = np.clip(r, 0, g * 1.6)
    r = r.min(0); r = A.uniform_filter1d(A.minimum_filter1d(r, 129, mode="wrap"), 129, mode="wrap")  # 限幅增益两层共用
    keep["sa"], keep["sb"] = a * r, (f - a) * r; return z, L
A.mixdown, A.master = mixdown, master
for n in sys.argv[1:]:
    z, L = A.TRACKS[n](); a, b = keep["sa"], keep["sb"]
    for t, y in (("a", a), ("b", b)):
        p, pk = A.export(y, f"x_{n}_{t}", "112k"); print(n, t, f"{A.lufs(y):.1f} LUFS 峰值 {np.abs(y).max():.2f} 和峰值 {np.abs(a + b).max():.2f} 和响度 {A.lufs(a + b):.1f}", os.path.getsize(p) // 1024, "KB", flush=True)
