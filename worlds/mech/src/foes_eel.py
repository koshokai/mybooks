"""潜蛟 eel：活过来的旧绞吸式疏浚管线。头 = 绞吸头（绞刀冠 + 上下颚 + 吸口炉心），身 = 12 节装甲管段，尾 = 稳定鳍 + 推进喷口。
全长约 107m，静止姿势沿 +Y 一字排开：head 原点在颈关节 (0,0,0)，seg i 在 y = 8 + 6.8·i，tail 在 y = 89.6。
所有管段骨骼都直接挂在 root 上（不成链），运行时逐帧把每根骨骼摆到头部轨迹上。
管段只建 3 种（seg0 / seg1 / seg2=带冷却罐），其余由导出器按 INST 复制（共用 UV 与烘焙）。"""
from lib import *
L = 'L'
PITCH, NSEG, Y0 = 6.8, 12, 8.0
YT = Y0 + PITCH * NSEG           # 尾骨 y
INST = {}                        # 变体号 -> [(dy, {源骨骼: 目标骨骼}), ...]
D2R = math.pi / 180

def sw(poly, a0, a1, n, yc=0, close=True):
    """截面 poly[(r,y)] 绕身体轴 (Y) 从 a0 扫到 a1（度；0 = 正上 +Z，90 = +X）"""
    rings = []
    for i in range(n + 1):
        a = (a0 + (a1 - a0) * i / n) * D2R; s, c = math.sin(a), math.cos(a)
        rings.append([(r * s, y + yc, r * c) for r, y in poly])
    return loft(rings, close)
def XS(y, w, zt, zb, c, cb=None):
    """y 处的倒角矩形截面（XZ 平面）"""
    cb = c if cb is None else cb
    return [(-w + c, y, zt), (w - c, y, zt), (w, y, zt - c), (w, y, zb + cb), (w - cb, y, zb), (-w + cb, y, zb), (-w, y, zb + cb), (-w, y, zt - c)]
def rad(a, r, y, yc=0):
    a *= D2R; return V((r * math.sin(a), y + yc, r * math.cos(a)))
def band(poly, n, yc=0):
    """整圈回转（不封端面，截面闭合）"""
    return sw(poly, 0, 360, n, yc, close=False)
def flange(y, bone, R=2.5, h=.28, n=20, m='S'):
    put(band([(1.8, y), (R, y), (R, y + h), (1.8, y + h)], n), m, bone, 0)
def ball(y, bone, r=1.75):
    put(band([(r * .55, y - r * .84), (r * .9, y - r * .44), (r, y), (r * .9, y + r * .44), (r * .55, y + r * .84), (r * .3, y)], 12), 'F', bone, 0)
def collar(yc, y0, y1, bone, mats, sc=(1, 1), flank=((42, 88), (92, 138)), lip=.10):
    """一圈后掠的甲片：前窄后宽，后缘压住下一圈。mats = (背, 上侧, 下侧, 腹)"""
    s0, s1 = sc; Ln = y1 - y0
    def P(t, r): return (r * (s0 + (s1 - s0) * t), y0 + Ln * t)
    poly = [P(0, 2.02), P(.8, 2.25), P(.93, 2.26 + lip), P(1, 2.26 + lip), P(1, 2.14), P(0, 1.90)]
    put(sw(poly, -38, 38, 6, yc), mats[0], bone, .06, 2, det=False)
    put(sw(poly, 142, 218, 5, yc), mats[3], bone, 0)
    for i, ((a0, a1), m) in enumerate(zip(flank, mats[1:3])):
        put(sw(poly, a0, a1, max(2, round((a1 - a0) / 11.5)), yc), m, bone, 0 if i else .06, 2, side=L, det=False)
def port(o, n, bone, side=L):
    """侧喷口：底座 + 短炮管 + 发光口"""
    o, n = V(o), V(n).normalized()
    put(lathe([(.80, -.12), (.70, .12), (.48, .22), (0, .22)], 8, o, n), 'B', bone, 0, side=side)
    put(lathe([(.44, .2), (.44, .42), (.29, .46), (.25, .66), (.17, .66), (.17, .5), (0, .5)], 8, o, n), 'S', bone, 0, side=side)
    put(cyl(o + n * .5, o + n * .56, .17, seg=6), 'G', bone, 0, side=side)

def segment(k, var):
    """var: 0/1 = 普通（配色不同），2 = 带冷却罐"""
    yc = Y0 + PITCH * k; B = f'seg{k}'; n0 = len(PARTS); T = f'tank{k}'
    pr = [(1.88, -3.25)]
    for y in (-.45, 2.7): pr += [(1.88, y), (1.72, y + .1), (1.72, y + .4), (1.88, y + .5)]
    pr += [(1.88, 3.25), (1.5, 0)]
    put(band(pr, 12, yc), 'F', B, 0)                                          # 芯管
    for y in (-3.28, 3.0): flange(yc + y, B)                                  # 法兰
    ball(yc + PITCH / 2, B)
    fl = ((42, 64), (118, 138)) if var == 2 else ((42, 88), (92, 138))
    M = [(('A', 'A', 'A2', 'B'), ('A2', 'A', 'B', 'B')), (('A2', 'A', 'A', 'B'), ('A', 'A2', 'B', 'B')), (('A', 'A2', 'B', 'B'), ('A', 'A2', 'B', 'B'))][var]
    collar(yc, -2.95, .28, B, M[0], flank=fl); collar(yc, -.06, 2.98, B, M[1], flank=fl)
    # 背脊梁（鳍座）与腹龙骨
    put(loft([XS(yc - 2.7, .34, 2.42, 2.0, .1), XS(yc - .4, .42, 2.62, 2.1, .12), XS(yc + 2.75, .34, 2.66, 2.2, .1)]), 'B', B, 0)
    put(loft([XS(yc - 2.6, .5, -2.05, -2.42, .12), XS(yc + 2.7, .5, -2.2, -2.62, .12)]), 'F', B, 0)
    # 侧面管线 + 航行灯
    if var != 2:
        put(tube([rad(90, 2.2, -3.05, yc), rad(90, 2.3, -1.5, yc), rad(90, 2.36, 1.2, yc), rad(90, 2.42, 3.02, yc)], .13, 6, 2), 'S', B, 0, side=L)
        put(box(rad(90, 2.42, -1.35, yc), (.16, 1.3, .2)), 'G', B, 0, side=L)
        put(box(rad(90, 2.4, -1.35, yc), (.2, 1.6, .36)), 'F', B, 0, side=L)
    put(tube([rad(140, 2.2, -3.05, yc), rad(140, 2.26, -.5, yc), rad(140, 2.42, 3.02, yc)], .16, 6, 2), 'F', B, 0, side=L)
    # 喷口：每侧两个
    a = 53 if var == 2 else 66
    for y in (-1.55, 1.55): port(rad(a, 2.2 + (.06 if y > 0 else 0), y, yc), rad(a, 1, 0), B)
    if var == 2:
        c = V((3.05, yc + .15, .12)); R = 1.06; h = 1.45
        # 鞍座与供液管（留在管段上）
        put(loft([[(1.7, c.y + y, z) for y, z in ((-1.7, -.8), (1.7, -.8), (1.7, .95), (-1.7, .95))], [(2.5, c.y + y, z) for y, z in ((-1.35, -.55), (1.35, -.55), (1.35, .7), (-1.35, .7))]]), 'F', B, .05, 1, side=L, det=False)
        put(box((2.52, c.y, .08), (.06, 2.3, .9)), 'K', B, 0, side=L)
        for s in (-1, 1):
            put(tube([(1.9, c.y + s * 2.75, 1.25), (2.75, c.y + s * 2.75, 1.0), (3.0, c.y + s * 2.45, .5), c + V((0, s * (h + .75), 0))], .2, 8, 3), 'S', B, 0, side=L)
        # 罐体（单独骨骼，击破后缩没）
        put(lathe([(0, -h - R * .9), (R * .55, -h - R * .72), (R * .92, -h - R * .3), (R, -h), (R, h), (R * .92, h + R * .3), (R * .55, h + R * .72), (0, h + R * .9)], 14, c, (0, 1, 0)), 'G', T, 0, side=L)
        for y in (-h, 0, h): put(xf(band([(R - .05, y - .13), (R + .14, y - .13), (R + .14, y + .13), (R - .05, y + .13)], 12), Matrix.Translation((c.x, c.y, c.z))), 'F', T, 0, side=L)
        for s in (-1, 1): put(lathe([(0, 0), (R * .62, .02), (R * .5, .38), (.22, .5), (0, .5)], 12, c + V((0, s * (h + R * .7), 0)), (0, s, 0)), 'S', T, 0, side=L)
        for an in (35, 145, 250, 325):
            q = c + V((math.sin(an * D2R) * (R + .09), 0, math.cos(an * D2R) * (R + .09)))
            put(xf(box((0, 0, 0), (.3, 2 * h + .5, .1)), Matrix.Translation(q) @ Matrix.Rotation(-an * D2R, 4, 'Y')), 'C' if an in (35, 145) else 'F', T, 0, side=L)
    for o in PARTS[n0:]: o['inst'] = var + 1
    return [(B, 'root', (0, yc, 0))] + ([(T + '.L', B, (3.05, yc + .15, .12))] if var == 2 else [])

def fin(k):
    """背鳍：越往尾巴越小（每节都不一样，不走实例化）"""
    yc = Y0 + PITCH * k; t = k / (NSEG - 1); h = 3.5 - 2.3 * t; l = 1 - .32 * t; z = 2.45
    poly = [(-2.3 * l, z), (-1.0 * l, z + h * .55), (.9 * l, z + h), (2.9 * l, z + h * .93), (2.0 * l, z + h * .45), (2.3 * l, z + .12)]
    put(plate(poly, .26, frame((-.13, yc, 0), (0, 1, 0), (0, 0, 1))), 'C', f'seg{k}', .06, 1, det=False)
    q = [(-.2 * l, z + h * .5), (1.1 * l, z + h * .86), (2.5 * l, z + h * .84), (1.75 * l, z + h * .5)]
    put(plate(q, .34, frame((-.17, yc, 0), (0, 1, 0), (0, 0, 1))), 'A' if k % 3 != 2 else 'A2', f'seg{k}', .04, 1, det=False)

def head():
    H = 'head'
    sk = loft([XS(2.4, 2.15, 2.0, -1.9, .9), XS(.8, 3.0, 2.7, -2.2, 1.1), XS(-1.5, 3.3, 2.9, -2.3, 1.2), XS(-3.6, 2.9, 2.5, -2.1, 1.1), XS(-5.0, 2.3, 1.95, -1.75, .9)])
    armor(sk, [((0, 0, .1), (0, -.10, 1)), ((1.3, 0, 0), (1, 0, .12)), ((-1.3, 0, 0), (1, 0, -.12)), ((0, -.6, 0), (0, 1, .3))], m='A', bone=H, bev=.11, gap=.13, mats=HM)
    # 颈：法兰 + 波纹节 + 球头
    flange(2.36, H, 2.55, .36, 24)
    pr = [(0, 2.6), (1.95, 2.6)]
    for j in range(3): y = 2.72 + j * .5; pr += [(2.0, y), (2.0, y + .22), (1.8, y + .3), (1.8, y + .42)]
    pr += [(1.9, 4.3), (0, 4.3)]; put(lathe(pr, 16, (0, 0, 0), (0, 1, 0)), 'F', H, 0); ball(4.4, H)
    # 眉甲 / 眼缝 / 副眼
    put(hull([(1.15, -5.05, 1.8), (2.75, -4.75, 1.25), (1.55, -1.5, 3.2), (3.75, -1.1, 2.0), (1.15, -5.05, 2.05), (2.75, -4.75, 1.5), (1.55, -1.5, 3.55), (3.75, -1.1, 2.35)]), 'A', H, .07, 1, side=L)
    for o, ln, w, tl in (((2.86, -3.55, .78), 1.15, .13, .34), ((3.36, -1.55, 1.0), .55, .08, .2)):
        f = frame(o, (.30, 1, tl), (0, 0, 1))
        put(plate([(-ln - .2, -w * .25 - .1), (ln * .8, -w - .16), (ln + .2, -w - .1), (ln + .2, w + .16), (ln * .5, w + .18), (-ln - .2, w * .2 + .1)], .08, f), 'K', H, 0, side=L)
        put(plate([(-ln, -w * .25), (ln * .8, -w), (ln, w * .6), (ln * .55, w), (-ln * .9, w * .2)], .15, f), 'G', H, 0, side=L)
    # 腮：发光百叶
    vent((2.72, 1.35, .15), (-.52, 1, 0), (0, 0, 1), 1.5, 1.7, 4, H, L, m='G', slat='B', tilt=.6)
    # 颊甲
    put(hull([(3.05, -2.9, -.2), (3.45, -.6, -.1), (3.2, .4, -1.9), (2.75, -3.3, -1.9), (3.3, -2.9, -.2), (3.72, -.6, -.1), (3.45, .4, -1.9), (3.0, -3.3, -1.9)]), 'A2', H, .07, 1, side=L)
    # 冠鳍 + 两根后掠天线
    put(plate([(-4.2, 2.3), (-1.4, 3.0), (1.0, 3.2), (4.9, 5.3), (5.3, 5.2), (2.6, 2.2)], .3, frame((-.15, 0, 0), (0, 1, 0), (0, 0, 1))), 'C', H, .07, 1, det=False)
    put(plate([(.6, 3.25), (3.7, 4.85), (4.6, 4.78), (2.5, 2.6)], .4, frame((-.2, 0, 0), (0, 1, 0), (0, 0, 1))), 'A', H, .05, 1, det=False)
    put(cyl((2.1, -.9, 2.5), (3.7, 5.2, 4.9), .24, .06, 8), 'S', H, 0, side=L); put(ring((2.06, -1.0, 2.44), (.26, 1, .38), .36, .2, .5, 10, .04), 'B', H, 0, side=L)
    put(cyl((2.9, .2, 1.6), (4.5, 4.4, 2.2), .16, .05, 6), 'S', H, 0, side=L)
    # 须：垂下来的液压软管
    put(tube([(2.0, -4.3, -1.5), (2.7, -3.2, -2.5), (3.0, -.5, -3.3), (2.6, 2.6, -3.0), (2.2, 4.6, -3.4)], .17, 6, 3), 'F', H, 0, side=L)
    put(cyl((2.2, 4.5, -3.38), (2.1, 5.3, -3.6), .24, .1, 8), 'S', H, 0, side=L)
    put(tube([(1.2, -4.6, -1.7), (1.6, -3.0, -2.75), (1.5, .5, -2.9), (1.3, 2.4, -2.3)], .2, 6, 3), 'S', H, 0, side=L)
    # 颚铰
    put(cyl((-2.45, -4.85, 1.2), (2.45, -4.85, 1.2), .46, seg=12, ch=.05), 'S', H, 0); put(cyl((-2.45, -4.85, -1.2), (2.45, -4.85, -1.2), .46, seg=12, ch=.05), 'S', H, 0)
    # 吸口：黑喉 + 发光环 + 炉心
    put(cyl((0, -4.9, 0), (0, -5.06, 0), 1.75, seg=20), 'K', H, 0)
    put(ring((0, -5.05, 0), (0, -1, 0), 1.62, 1.18, .22, 20, .04), 'G', H, 0)
    put(lathe([(0, 0), (1.0, 0), (.9, .4), (.55, .72), (0, .82)], 14, (0, -5.06, 0), (0, -1, 0)), 'G', H, 0)
    for k in range(6):
        a = k * 60 * D2R; put(xf(box((0, 0, 0), (.16, .5, .5)), Matrix.Translation((math.cos(a) * 1.4, -5.2, math.sin(a) * 1.4)) @ Matrix.Rotation(-a, 4, 'Y')), 'F', H, 0)
    # 上下颚
    for nm, sg, ms in (('jawU', 1, {0: 'A', 1: 'A2'}), ('jawD', -1, {0: 'B', 1: 'A2'})):
        if sg > 0: S_ = [XS(-4.95, 2.22, 1.88, .62, .75, .12), XS(-6.2, 2.0, 1.86, .62, .7, .12), XS(-7.45, 1.6, 1.62, .66, .6, .12)]
        else: S_ = [XS(-4.95, 2.22, -.62, -1.7, .12, .7), XS(-6.2, 2.0, -.62, -1.62, .12, .65), XS(-7.3, 1.6, -.66, -1.4, .12, .55)]
        armor(loft(S_), [((0, -6.15, 0), (0, 1, .25 * sg))], m='A', bone=nm, bev=.08, gap=.1, mats=ms)
        for i in range(5):     # 交错的截齿
            y = -5.35 - i * .46 - (.23 if sg < 0 else 0); x = 2.2 - (y + 4.95) / -2.5 * .62 - .16
            put(hull([(x - .13, y - .17, sg * .64), (x + .13, y - .17, sg * .64), (x + .13, y + .17, sg * .64), (x - .13, y + .17, sg * .64), (x + .02, y - .05, -sg * .34)]), 'S', nm, 0, side=L)
        put(xf(box((0, 0, 0), (1.7, 1.5, .1)), Matrix.Translation((0, -6.1, sg * (1.86 if sg > 0 else 1.64)))), 'C', nm, .02, 1, det=False)
    # 绞刀冠（drill 骨骼，绕身体轴自转）
    Dn = 'drill'
    put(cyl((0, -5.3, 0), (0, -7.75, 0), .44, seg=12), 'S', Dn, 0); put(ring((0, -6.3, 0), (0, -1, 0), .62, .4, .5, 12, .04), 'F', Dn, 0)
    put(ring((0, -7.5, 0), (0, -1, 0), 1.9, .4, .3, 20, .05), 'S', Dn, 0)
    put(ring((0, -7.86, 0), (0, -1, 0), 1.74, 1.4, .12, 20, .02), 'G', Dn, 0)
    cone = [(0, 0), (1.62, 0), (1.66, .3), (1.42, 1.1), (.95, 2.3), (.5, 3.2), (.2, 3.72), (0, 3.78)]
    put(lathe(cone, 16, (0, -7.8, 0), (0, -1, 0)), 'F', Dn, 0)
    def cr(t):
        h = .1 + 3.5 * t
        for (r0, h0), (r1, h1) in zip(cone[1:], cone[2:]):
            if h <= h1: return r0 + (r1 - r0) * (h - h0) / max(h1 - h0, 1e-6), h
        return .2, h
    for b in range(5):
        rings = []
        for i in range(11):
            t = i / 10; r, h = cr(t); a = (b * 72 + 125 * t) * D2R; er = V((math.cos(a), 0, math.sin(a))); et = V((-math.sin(a), 0, math.cos(a))); c = V((0, -7.8 - h, 0)); hh = .52 * (1 - .55 * t) + .06; w = .09
            rings.append([c + er * (r - .12) - et * w, c + er * (r - .12) + et * w, c + er * (r + hh) + et * w * .6 + V((0, .1, 0)), c + er * (r + hh) - et * w * .6 + V((0, .1, 0))])
            if i in (1, 3, 5, 7):
                p = c + er * (r + hh - .05)
                put(hull([p - et * .12 + V((0, .14, 0)), p + et * .12 + V((0, .14, 0)), p + et * .12 - V((0, .14, 0)), p - et * .12 - V((0, .14, 0)), p + er * .46 - V((0, .22, 0)) + et * .1]), 'S', Dn, 0)
        put(loft(rings), 'A2' if b % 2 else 'A', Dn, .03, 1, det=False)
    put(lathe([(0, 0), (.22, 0), (.12, .5), (0, .62)], 8, (0, -11.5, 0), (0, -1, 0)), 'S', Dn, 0)
    return [('head', 'root', (0, 0, 0)), ('drill', 'head', (0, -7.6, 0)), ('jawU', 'head', (0, -4.85, 1.2)), ('jawD', 'head', (0, -4.85, -1.2))]
HM = {}

def tail():
    Tn, Fk = 'tail', 'fluke'; y = YT
    flange(y - 3.28, Tn)
    put(band([(1.88, -3.25), (1.7, -1.5), (1.3, 1.2), (1.0, 3.3), (.6, 0)], 12, y), 'F', Tn, 0)
    collar(y, -2.95, -.3, Tn, ('A', 'A', 'A2', 'B'), sc=(1, .86)); collar(y, -.6, 1.6, Tn, ('A2', 'A', 'B', 'B'), sc=(.80, .66)); collar(y, 1.35, 3.1, Tn, ('A', 'A2', 'B', 'B'), sc=(.62, .52), lip=.16)
    nozzle((0, y + 3.1, 0), (0, 1, 0), 1.15, 2.0, Tn, seg=16)
    put(plate([(-2.6, 2.1), (-.4, 2.6), (2.6, 4.4), (3.4, 4.3), (2.4, 1.5)], .26, frame((-.13, y, 0), (0, 1, 0), (0, 0, 1))), 'C', Tn, .05, 1, det=False)   # 上舵
    put(plate([(-1.6, -2.1), (1.8, -3.4), (2.6, -3.3), (2.2, -1.5)], .26, frame((-.13, y, 0), (0, 1, 0), (0, 0, 1))), 'B', Tn, .05, 1, det=False)             # 下舵
    # 尾鳍（fluke 骨骼，可以上下拍）
    f = frame((0, y, -.16), (1, 0, 0), (0, 1, 0))
    put(plate([(.5, .7), (3.0, 1.9), (6.0, 5.6), (6.3, 7.4), (4.3, 5.9), (2.2, 4.9), (.5, 4.2)], .32, f), 'A', Fk, .07, 1, side=L, det=False)
    put(plate([(4.1, 3.6), (6.05, 5.9), (6.25, 7.2), (4.6, 5.7)], .4, frame((0, y, -.2), (1, 0, 0), (0, 1, 0))), 'C', Fk, .04, 1, side=L, det=False)
    put(cyl((0, y + 2.4, 0), (.9, y + 2.4, 0), .5, seg=10, ch=.05), 'S', Fk, 0, side=L)
    put(tube([(1.0, y + .2, .1), (2.4, y + 1.7, .22), (4.8, y + 4.7, .22)], .14, 6, 2), 'F', Fk, 0, side=L)
    return [('tail', 'root', (0, y, 0)), ('fluke', 'tail', (0, y + 2.4, 0))]

def eel():
    INST.clear(); BN = [('root', None, (0, 0, 0))]; BN += head()
    src = {0: 0, 1: 1, 2: 2}; segs = {}
    for k in range(NSEG): segs[k] = 2 if k in (2, 5, 8) else (k // 3 + k) % 2
    for k in range(NSEG):
        v = segs[k]
        if src[v] == k: BN += segment(k, v)
        else:
            s = src[v]; INST.setdefault(v + 1, []).append((PITCH * (k - s), {f'seg{s}': f'seg{k}', f'tank{s}': f'tank{k}'}))
            BN += [(f'seg{k}', 'root', (0, Y0 + PITCH * k, 0))] + ([(f'tank{k}.L', f'seg{k}', (3.05, Y0 + PITCH * k + .15, .12))] if v == 2 else [])
    for k in range(NSEG): fin(k)
    BN += tail()
    return BN
