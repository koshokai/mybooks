"""长明号：退役四十年的双体航空母舰，如今在太空里飞。
直接按游戏坐标建模：+Y 上，+Z 舰艏，+X 左舷，飞行甲板面 y=0，1 单位约 0.9 米（机甲高 20）。
运行：blend/bv/bin/python carrier.py [贴图边长=2048] [采样=48]    （边长 0 = 不烘焙，只看外形）
产物：OUT/carrier.bin + carrier.json + carrier_mask.png（R=环境遮蔽 G=棱边磨损 B=舱灯照度）
大块面用烘焙贴图，小零件用逐顶点烘焙；飞机 / 炮塔 / 吊车 / 栏杆 / 灯只存一份，运行时实例化。"""
import sys, os, json, math, time, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, bpy, bmesh
from mathutils import Vector as V, Matrix, Quaternion
from lib import loft, box, hull, lathe, cyl, ring, tube, plate, frame, frame_to
T0 = time.time(); RES = int(sys.argv[1]) if len(sys.argv) > 1 else 2048; SPP = int(sys.argv[2]) if len(sys.argv) > 2 else 48
OUT = os.environ.get('OUT', 'out/'); R = random.Random(41); U = R.uniform; UP = V((0, 1, 0))

# ———————————————— 颜色：名 → sRGB, 金属度, 粗糙度, 类别 ————————————————
# 类别 6 = 干净的涂装（飞机、天线罩），0 一般涂装  1 舷侧（旧水线、橙带、流锈）  2 飞行甲板  3 裸金属 / 发动机  4 暗玻璃  5 橙色工程漆
PAL = dict(HUL=(0x5a6167, .14, .62, 1), ISL=(0x676e73, .12, .6, 0), IS2=(0x565d62, .16, .6, 0), DRK=(0x3a3f43, .12, .55, 0), DEK=(0x5a5c5b, .04, .88, 2), ORG=(0xa8591c, .12, .62, 5),
           STL=(0x8d9297, .85, .42, 3), BLK=(0x14171a, .1, .7, 0), WHT=(0xa9aeae, .03, .6, 6), YEL=(0xb98d22, .08, .64, 5), RED=(0x7d2c1d, .06, .7, 0), JET=(0x727a80, .2, .5, 6), TLT=(0x656c6e, .15, .56, 6),
           GLS=(0x0c1318, .1, .10, 4), RST=(0x5b4436, .15, .8, 0), ENG=(0x4a4a4c, .85, .45, 3), FLR=(0x44494b, .1, .75, 0), RAF=(0x9b9e98, .03, .65, 6), TAN=(0x6b6255, .1, .78, 5), FRM=(0x6a5a48, .3, .6, 5))
PN = list(PAL)
# ———————————————— 收集器 ————————————————
class Grp:
    def __init__(s): s.P = []; s.N = []; s.C = []; s.B = []
GR = {k: Grp() for k in ('body', 'turret', 'crane', 'jet', 'tilt', 'radar', 'raft', 'lo')}; CUR = ['body']
def store(P, N, col, big=False, g=None):
    g = GR[g or CUR[0]]; P = np.asarray(P, np.float64).reshape(-1, 3, 3)
    if not len(P): return
    e = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) > 1e-7
    P = P[e]; N = np.asarray(N, np.float64).reshape(-1, 3, 3)[e]; g.P.append(P); g.N.append(N); g.C.append(np.full(len(P), PN.index(col))); g.B.append(np.full(len(P), bool(big)))
def tris(bm, ang=38):
    """bmesh → 三角形 + 角点法线（按面积加权，超过 ang 的棱保持硬边）"""
    c = math.cos(math.radians(ang)); bm.normal_update(); A = {f: f.calc_area() for f in bm.faces}; nn = {}
    for v in bm.verts:
        L = v.link_faces
        for f in L:
            s = V()
            for q in L:
                if f.normal.dot(q.normal) > c: s += q.normal * A[q]
            nn[(f.index, v.index)] = s.normalized() if s.length > 1e-9 else f.normal.copy()
    P = []; N = []
    for t in bm.calc_loop_triangles():
        for l in t: P.append(l.vert.co[:]); N.append(nn[(l.face.index, l.vert.index)][:])
    return P, N
def put(bm, col='ISL', bev=0, big=False, lo=False, ang=38, g=None, M=None):
    if isinstance(bm, list):
        for b in bm: put(b, col, bev, big, lo, ang, g, M)
        return
    if M is not None: bm.transform(M)
    bm.verts.index_update(); bm.faces.index_update()
    if lo: P, N = tris(bm, ang); store(P, N, col, False, 'lo')
    if bev:
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(28)]
        if es: bmesh.ops.bevel(bm, geom=es, offset=bev, offset_type='OFFSET', segments=1, affect='EDGES', clamp_overlap=True)
        bm.verts.index_update(); bm.faces.index_update()
    P, N = tris(bm, ang); store(P, N, col, big, g); bm.free()
BQ = [((0, 1, 3, 2), (-1, 0, 0)), ((4, 6, 7, 5), (1, 0, 0)), ((0, 4, 5, 1), (0, -1, 0)), ((2, 3, 7, 6), (0, 1, 0)), ((0, 2, 6, 4), (0, 0, -1)), ((1, 5, 7, 3), (0, 0, 1))]
def gb(M, c, s, col='IS2', skip=(), g=None, taper=1, big=False, lo=False):
    """小方件：M 局部坐标里的中心 c、尺寸 s；skip 里的面不出（0-5 = -x +x -y +y -z +z）；taper=朝 +z 收小"""
    v = [M @ V((c[0] + a * s[0] / 2 * (taper if k > 0 else 1), c[1] + b * s[1] / 2 * (taper if k > 0 else 1), c[2] + k * s[2] / 2)) for a in (-1, 1) for b in (-1, 1) for k in (-1, 1)]
    P = []; N = []
    for i, (q, _) in enumerate(BQ):
        if i in skip: continue
        a, b, d, e = [v[k] for k in q]; n = (b - a).cross(e - a).normalized(); P += [a, b, d, a, d, e]; N += [n] * 6
    store(P, N, col, big, g)
    if lo: store(P, N, col, False, 'lo')
I4 = Matrix.Identity(4)
def B(c, s, col='IS2', skip=(), **k): gb(I4, c, s, col, skip, **k)
def rod(p0, p1, r, col='IS2', n=5, r1=None, cap=False, g=None, lo=False):
    p0, p1 = V(p0), V(p1); d = p1 - p0
    if d.length < 1e-5: return
    r1 = r if r1 is None else r1; Q = frame_to(d).to_3x3(); w = [Q @ V((math.cos(math.tau * i / n), math.sin(math.tau * i / n), 0)) for i in range(n)]; P = []; N = []
    for i in range(n):
        a, b = w[i], w[(i + 1) % n]; A, B_, C, D = p0 + a * r, p0 + b * r, p1 + b * r1, p1 + a * r1; P += [A, B_, C, A, C, D]; N += [a, b, b, a, b, a]
        if cap: P += [p1, D, C]; N += [d.normalized()] * 3; P += [p0, B_, A]; N += [-d.normalized()] * 3
    store(P, N, col, False, g)
    if lo: store(P, N, col, False, 'lo')
def pipe(pts, r, col='IS2', n=5, g=None):
    for a, b in zip(pts, pts[1:]): rod(a, b, r, col, n, g=g)
def ball(c, r, col='WHT', seg=14, g=None, lo=False): put(lathe([(r * math.cos(t), r * math.sin(t)) for t in [math.radians(-62 + 152 * i / 8) for i in range(8)]] + [(0, r)], seg, c, (0, 1, 0)), col, g=g, ang=60, lo=lo)
def truss(p0, p1, w0, w1, n, r, col, up=(0, 1, 0), r2=None, g=None, side=4):
    """四弦杆桁架，逐节间交替斜撑"""
    p0, p1 = V(p0), V(p1); d = (p1 - p0).normalized(); x = d.cross(V(up)).normalized(); y = x.cross(d); r2 = r2 or r * .6
    c = lambda t, i: p0.lerp(p1, t) + (x * (1 if i in (0, 3) else -1) + y * (1 if i < 2 else -1)) * (w0 + (w1 - w0) * t) / 2
    for i in range(4): rod(c(0, i), c(1, i), r, col, side, g=g)
    for k in range(n):
        for i in range(4):
            j = (i + 1) % 4; a, b = (i, j) if (k + i) % 2 else (j, i); rod(c(k / n, a), c((k + 1) / n, b), r2, col, 3, g=g)
            if k and k % 2 == 0: rod(c(k / n, i), c(k / n, j), r2, col, 3, g=g)
# ———————————————— 灯、栏杆、实例 ————————————————
GC = [(2.3, 1.3, .55), (1.1, .66, .30), (.50, 1.05, .88), (4.0, 1.9, .4), (.55, 2.6, 5.0), (5.5, .35, .15), (.3, 4.2, 1.2), (3.2, 3.4, 3.8), (.010, .013, .017), (2.6, 1.2, .3)]
WARM, DIM, COOL, AMB, CYAN, REDL, GREEN, WHITE, OFF, SODIUM = range(10)
GLOW = []; RAILS = []; INST = {k: [] for k in ('turret', 'crane', 'jet', 'tilt', 'raft')}; LAMPS = []; THR = []; RADAR = []
def mat3q(M): q = M.to_quaternion(); return (q.x, q.y, q.z, q.w)
def glow(M, c, s, col, fx=0, ph=0.):
    """发光小块：fx 0 常亮 1 闪烁 2 弹射轨流光 3 窗（少数偶尔明灭）；alpha 大的排前面，远处先保留"""
    p = M @ V(c); GLOW.append((*p, *mat3q(M), *s, col, fx, ph))
def rail(p0, p1, step=4.2):
    p0, p1 = V(p0), V(p1); d = p1 - p0; L = d.length
    if L < .8: return
    n = max(1, round(L / step)); x = d.normalized(); z = x.cross(UP).normalized(); y = z.cross(x); q = Matrix((x, y, z)).transposed().to_quaternion()
    for i in range(n): p = p0 + d * (i / n); RAILS.append((*p, q.x, q.y, q.z, q.w, L / n))
def ringrail(pts, close=True):
    for a, b in zip(pts, pts[1:] + (pts[:1] if close else [])): rail(a, b)
def inst(kind, at, yaw=0, s=1, pitch=0): INST[kind].append((*at, yaw, s, pitch))
def lamp(p, w, r=.6): LAMPS.append((V(p), w, r))
# ———————————————— 平面图形 ————————————————
def area(p): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2
def crect(x0, x1, z0, z1, c, c2=None):
    c2 = c if c2 is None else c2; return [(x0 + c, z1), (x1 - c, z1), (x1, z1 - c), (x1, z0 + c2), (x1 - c2, z0), (x0 + c2, z0), (x0, z0 + c2), (x0, z1 - c)]
def off(poly, d):
    """顺时针（俯视 +x 右、+z 上）多边形向外推 d"""
    o = []; n = len(poly)
    for i in range(n):
        a, b, c = V(poly[i - 1]), V(poly[i]), V(poly[(i + 1) % n]); u, w = (b - a).normalized(), (c - b).normalized(); n1, n2 = V((-u.y, u.x)), V((-w.y, w.x)); m = (n1 + n2); k = m.dot(n1); o.append(tuple(b + m * (d / max(k, .35))))
    return o
class Face:
    """一面墙：从外面看 a0 左下 b0 右下 b1 右上 a1 左上"""
    def __init__(s, a0, b0, b1, a1): s.a0, s.b0, s.b1, s.a1 = map(V, (a0, b0, b1, a1)); s.w = (s.b0 - s.a0).length; s.h = ((s.a1 + s.b1) - (s.a0 + s.b0)).length / 2; s.n = (s.b0 - s.a0).cross(s.a1 - s.a0).normalized()
    def pt(s, u, v, d=0): return s.a0.lerp(s.b0, u).lerp(s.a1.lerp(s.b1, u), v) + s.n * d
    def M(s, u, v, d=0): x = (s.b0 - s.a0).normalized(); y = s.n.cross(x); return Matrix.Translation(s.pt(u, v, d)) @ Matrix((x, y, s.n)).transposed().to_4x4()
def slab(p0, y0, p1, y1, col='ISL', bev=.25, big=True, lo=True, caps=True):
    """下底 p0(y0) 到上底 p1(y1) 的棱台；返回每面墙"""
    if area(p0) > 0: p0, p1 = p0[::-1], p1[::-1]
    a, b = [(x, y0, z) for x, z in p0], [(x, y1, z) for x, z in p1]; put(loft([a, b]), col, bev, big, lo); n = len(a)
    return [Face(a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]) for i in range(n)]
# ———————————————— 墙上的东西 ————————————————
def win(M, x, y, w=.95, h=.8, col=None, fr='DRK'):
    c = col if col is not None else R.choices((WARM, DIM, COOL, OFF), (30, 22, 6, 42))[0]
    gb(M, (x, y, .05), (w + .36, h + .36, .14), fr, (4,)); glow(M, (x, y, .13), (w, h, .06), c, 3 if c != OFF and R.random() < .12 else 0, R.random())
def winrow(f, v, step=2.4, u0=.08, u1=.92, p=.9, w=.95, h=.8, col=None):
    n = int(f.w * (u1 - u0) / step)
    for i in range(n):
        if R.random() < p: win(f.M(u0 + (u1 - u0) * (i + .5) / n, v), 0, 0, w, h, col)
def door(f, u, v, w=1.7, h=2.6, col='DRK', lit=True):
    M = f.M(u, v); gb(M, (0, h / 2, .06), (w + .5, h + .4, .22), 'IS2', (4,)); gb(M, (0, h / 2, .15), (w, h, .16), col, (4,)); gb(M, (w * .28, h * .5, .26), (.16, .5, .1), 'STL', (4,))
    if lit: gb(M, (0, h + .55, .3), (.9, .22, .6), 'DRK', (4,)); glow(M, (0, h + .42, .45), (.6, .08, .3), WARM)
def vent(f, u, v, w, h, n=5):
    M = f.M(u, v); gb(M, (0, 0, .06), (w, h, .12), 'BLK', (4,))
    for i in range(n): gb(M @ Matrix.Translation((0, -h / 2 + h * (i + .5) / n, .2)) @ Matrix.Rotation(.6, 4, 'X'), (0, 0, 0), (w * .96, h / n * .85, .06), 'IS2')
    for x, y, a, b in ((0, h / 2, w + .3, .16), (0, -h / 2, w + .3, .16), (w / 2, 0, .16, h), (-w / 2, 0, .16, h)): gb(M, (x, y, .16), (a, b, .32), 'IS2', (4,))
def ladder(p0, p1, n, w=.8, col='DRK'):
    p0, p1, n = V(p0), V(p1), V(n).normalized(); d = p1 - p0; x = d.cross(n).normalized() * w / 2
    for s in (1, -1): rod(p0 + x * s + n * .3, p1 + x * s + n * .3, .06, col, 4)
    k = int(d.length / .8)
    for i in range(k): q = p0 + d * ((i + .5) / k) + n * .3; rod(q - x, q + x, .045, col, 3)
def greeble(f, k, smax=2.2, d=.7, cols=('IS2', 'IS2', 'DRK', 'ISL'), v0=.08, v1=.92):
    """按面积撒小设备：接线盒、柜子、管段、线槽"""
    for _ in range(int(f.w * f.h * k + R.random())):
        u, v = U(.06, .94), U(v0, v1); M = f.M(u, v); t = R.random(); c = R.choice(cols)
        if t < .45: w, h, q = U(.5, smax), U(.4, smax * .8), U(.2, d); gb(M, (0, 0, q / 2), (w, h, q), c, (4,), taper=.92); (R.random() < .4) and gb(M, (w * .2, 0, q + .06), (w * .3, h * .5, .12), 'DRK', (4,))
        elif t < .7: L = min(U(1.5, 6), f.w * .3); [rod(f.pt(u, v, .18) + M.to_3x3() @ V((-L / 2, j * .34, 0)), f.pt(u, v, .18) + M.to_3x3() @ V((L / 2, j * .34, 0)), .11, c, 4) for j in range(R.randint(1, 3))]
        elif t < .88: L = min(U(1.5, 5), f.h * .5); [rod(f.pt(u, v, .18) + M.to_3x3() @ V((j * .36, -L / 2, 0)), f.pt(u, v, .18) + M.to_3x3() @ V((j * .36, L / 2, 0)), .11, c, 4) for j in range(R.randint(1, 3))]
        else: rod(f.pt(u, v, 0), f.pt(u, v, U(.3, .8)), U(.3, .7), c, 7, cap=True)
def plates(f, n, t=.16, col='ISL'):
    """贴一层加强板，留出缝"""
    for i in range(n):
        if R.random() < .72: gb(f.M((i + .5) / n, U(.42, .58)), (0, 0, t / 2), (f.w / n * .9, f.h * U(.5, .82), t), col, (4,), taper=.985, big=False)
def crate(M, c, s, col):
    """箱柜：箍带 / 柜门 / 顶盖三种，免得只是一个方块"""
    t = R.random(); x, y, z = c; a, b, d = s; gb(M, c, s, col, (2,))
    if t < .4: [gb(M, (x, y + .04, z + k * d * .28), (a + .14, b + .08, d * .09), 'DRK' if col != 'DRK' else 'IS2', (2,)) for k in (1, -1)]
    elif t < .75:
        for k in (1, -1): gb(M, (x + k * a / 2, y, z), (.12, b * .72, d * .78), 'IS2' if col != 'IS2' else 'ISL', (2, 0 if k > 0 else 1))
        gb(M, (x, y + b / 2 + .1, z), (a * .6, .24, d * .5), 'DRK', (2,))
    else: gb(M, (x, y + b / 2 + .06, z), (a + .16, .2, d + .16), 'IS2' if col != 'IS2' else 'DRK', (2,)); gb(M, (x, y - b * .1, z), (a + .1, b * .3, d * .5), 'DRK' if col != 'DRK' else 'ISL', (2, 3))
# ———————————————— 船体 ————————————————
XS, XP = -49, 41        # 两个舰体的中线
YL = [-3, -6, -9, -13, -18, -23, -28, -32, -35.5, -38]
WL = [19.6, 19.4, 19.2, 18.9, 18.6, 18.1, 17.2, 15.2, 11.6, 6.0]; BL = [13.5, 9.5, 5.8, 2.6, .8, .45, .45, .45, .4, .3]; ZL = [163.4, 162.2, 160, 156.4, 151.6, 147.4, 144, 141.6, 139, 135]; LL = [26, 32, 40, 50, 60, 68, 74, 78, 80, 80]
itp = lambda y, T: float(np.interp(-y, [-q for q in YL], T))
def hw(y, z):
    """舷侧半宽"""
    s = (itp(y, ZL) - z) / itp(y, LL); t = min(1, max(0, s)); k = min(1, max(0, (-y - 3) / 22)); f = (1 - k) * math.sin(t * math.pi / 2) ** .85 + k * (t * t * (3 - 2 * t) * .45 + math.sin(t * math.pi / 2) * .55)
    b = itp(y, BL); return b + (itp(y, WL) - b) * f
def hp(xc, sd, y, z, d=0):
    """舷侧上一点与贴面坐标系（x 沿船长、y 朝上、z 朝外）"""
    p = V((xc + sd * hw(y, z), y, z)); e = .6; tz = V((sd * (hw(y, z + e) - hw(y, z - e)), 0, 2 * e)); ty = V((sd * (hw(min(-3, y + e), z) - hw(max(-38, y - e), z)), min(-3, y + e) - max(-38, y - e), 0)); x = (tz if sd < 0 else -tz).normalized(); n = x.cross(ty).normalized(); y_ = n.cross(x)
    return Matrix.Translation(p + n * d) @ Matrix((x, y_, n)).transposed().to_4x4()
STN = [0, 1.2, 3.2, 6, 10, 15, 21, 28, 36, 46, 58, 70, 84, 100, 140, 190, 240, 292]
def hullmesh(xc, lo=False):
    lv = YL if not lo else [YL[i] for i in (0, 2, 4, 6, 8, 9)]; st = STN if not lo else [0, 6, 15, 28, 46, 70, 100, 190, 292]; bm = bmesh.new(); G = {}
    for sd in (-1, 1):
        for i, y in enumerate(lv):
            for j, s in enumerate(st): z0 = itp(y, ZL); z = z0 - s * (z0 + 150) / 292; G[sd, i, j] = bm.verts.new((xc + sd * hw(y, z), y, z))
    n, m = len(lv), len(st)
    for i in range(n - 1):
        for j in range(m - 1):
            for sd in (-1, 1): q = [G[sd, i, j], G[sd, i + 1, j], G[sd, i + 1, j + 1], G[sd, i, j + 1]]; bm.faces.new(q if sd < 0 else q[::-1])
        bm.faces.new([G[-1, i, 0], G[1, i, 0], G[1, i + 1, 0], G[-1, i + 1, 0]])
    for j in range(m - 1): bm.faces.new([G[-1, n - 1, j], G[1, n - 1, j], G[1, n - 1, j + 1], G[-1, n - 1, j + 1]]); bm.faces.new([G[-1, 0, j], G[-1, 0, j + 1], G[1, 0, j + 1], G[1, 0, j]])
    bm.faces.new([G[-1, i, m - 1] for i in range(n)] + [G[1, i, m - 1] for i in range(n)][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return bm
def strake(xc, sd, y, z0, z1, w=.7, h=.6, col='HUL', step=7):
    """沿舷侧的护舷材"""
    n = max(1, int(abs(z1 - z0) / step)); rs = []
    for i in range(n + 1): z = z0 + (z1 - z0) * i / n; M = hp(xc, sd, y, z); rs.append([M @ V((0, a, b)) for a, b in ((-h, -.1), (-h * .5, w), (h * .5, w), (h, -.1))])
    put(loft(rs), col)
def anchor(xc, sd):
    M = hp(xc, sd, -13.5, 146) @ Matrix.Diagonal((1.0, 1.0, 1, 1)); r = lambda a, b, q, c='DRK', n=6: rod(M @ V(a), M @ V(b), q, c, n, cap=True)
    put(lathe([(1.5, -.4), (2.6, 0), (2.5, .7), (1.7, .9), (1.4, .1), (0, .05)], 16), 'DRK', M=M); gb(M, (0, 2.4, .12), (4.8, 1.2, .24), 'HUL', (4,)); gb(M, (0, -3.2, .12), (5.4, 4.6, .22), 'RST', (4,), taper=.9)
    r((0, .4, .8), (0, -4.6, 1.2), .42); r((-2.3, -4.4, 1.2), (2.3, -4.4, 1.2), .5); r((0, -4.9, .5), (0, -4.3, 1.9), .8, n=8)
    for s in (1, -1): put(hull([(s * 1.4, -5.0, .8), (s * 2.5, -5.0, .8), (s * 1.4, -4.2, 1.7), (s * 2.5, -4.2, 1.7), (s * 1.9, -1.2, 1.6), (s * 2.7, -1.6, 1.4), (s * 2.0, -1.4, 1.15)]), 'DRK', M=M)
def hulls():
    for xc in (XS, XP):
        put(hullmesh(xc), 'HUL', 0, True, ang=42); put(hullmesh(xc, True), 'HUL', g='lo', ang=42); inner = 1 if xc == XS else -1
        for sd in (-1, 1):
            zend = 64 if sd == inner else (-148 if xc == XS else 92)
            strake(xc, sd, -11.4, 154, zend); strake(xc, sd, -29.3, 139, -140 if sd != inner else 64, .45, .5); anchor(xc, sd)
            # 舷窗、舷门、接线、排水口
            z = 138
            while z > zend + 4:
                for y in (-13.9, -17.6, -21.3):
                    if R.random() < (.74 if y > -20 else .34) and not (118 < z < 142 and y < -15):
                        M = hp(xc, sd, y, z + U(-.5, .5)); c = R.choices((WARM, DIM, OFF), (34, 26, 40))[0]; gb(M, (0, 0, .06), (1.15, 1.15, .16), 'IS2', (4,), taper=.86); glow(M, (0, 0, .13), (.66, .66, .06), c, 0, 0)
                t = R.random() if not 116 < z < 144 else 1; M = hp(xc, sd, U(-26, -15), z - 1.8)
                if t < .22: gb(M, (0, 0, .1), (2.4, 3.2, .2), 'HUL', (4,)); gb(M, (0, 0, .24), (2.0, 2.8, .12), 'IS2', (4,)); gb(M, (.7, 0, .36), (.16, .8, .14), 'STL', (4,))
                elif t < .36: rod(M @ V((0, 0, -.1)), M @ V((0, 0, .5)), .5, 'DRK', 10, cap=True); gb(M, (0, -2.4, .04), (.5, 4.2, .08), 'RST', (4,))
                elif t < .5: [rod(M @ V((j * .4, 5, .2)), M @ V((j * .4, -4, .2)), .13, 'HUL', 4) for j in range(R.randint(1, 3))]
                elif t < .6: gb(M, (0, 0, .3), (U(2, 5), U(.8, 1.6), .6), 'HUL', (4,), taper=.9)
                z -= U(3.0, 4.2)
            ladder(hp(xc, sd, -28, 106 - 9 * sd).translation, hp(xc, sd, -9, 106 - 9 * sd).translation, (sd, 0, 0))
            for z in (114, 88): gb(hp(xc, sd, -24.5, z), (0, 0, .5), (3.6, 1.5, 1.0), 'DRK', (4,), taper=.85); [glow(hp(xc, sd, -24.5, z), (x, 0, 1.03), (.55, .55, .1), CYAN if 0 else OFF) for x in (-1.1, 0, 1.1)]      # 姿态喷口
        # 舰艏平台下的撑架、船名灯
        for sd in (-1, 1):
            for z in range(96 if sd == inner else 100, 160, 8): a = hw(-4, z); (23 - a > 1.2) and put(plate([(0, 0), (23 - a - .4, 0), (23 - a - .4, -.9), (0, -5.2)], .5, frame((xc + sd * a, -3, z), (sd, 0, 0), (0, 1, 0))), 'HUL', 0)
        for x in (-9, -5.5, 5.5, 9): put(plate(crect(-.9, .9, -.6, .6, .35), .3, frame((xc + x, -6.2, itp(-6.2, ZL) - abs(x) * .06 - .1), (1, 0, -.12 * x / 9), (0, 1, 0))), 'BLK')
# ———————————————— 飞行甲板 ————————————————
WX0, WX1, WZ0, WZ1 = -25, 17, -6, 52     # 井口
DECK = [(-66, 166), (-32, 166), (-26, 160), (-26, 62), (18, 62), (18, 160), (24, 166), (58, 166), (64, 160), (64, 108), (70, 92), (84, 48), (88, 24), (88, -95), (82, -142), (78, -158), (-72, -158), (-76, -150), (-76, 84), (-72, 95), (-72, 160)]
def deck():
    bm = bmesh.new(); es = []
    for L in (DECK, crect(WX0, WX1, WZ0, WZ1, 2)): vs = [bm.verts.new((x, 0, z)) for x, z in L]; es += [bm.edges.new((a, b)) for a, b in zip(vs, vs[1:] + vs[:1])]
    f = bmesh.ops.triangle_fill(bm, edges=es, use_beauty=True)['geom']; fs = [q for q in f if isinstance(q, bmesh.types.BMFace)]
    for q in fs:
        if q.normal.y < 0: q.normal_flip()
    P, N = tris(bm); store(P, N, 'DEK', True); store(P, N, 'DEK', False, 'lo')
    # 侧边与底面
    for L, hole in ((DECK, 0), (crect(WX0, WX1, WZ0, WZ1, 2), 1)):
        n = len(L)
        for i in range(n):
            (x0, z0), (x1, z1) = L[i], L[(i + 1) % n]; q = [V((x0, 0, z0)), V((x0, -3, z0)), V((x1, -3, z1)), V((x1, 0, z1))]
            if hole: q = q[::-1]
            nn = (q[1] - q[0]).cross(q[2] - q[0]).normalized(); T = [q[0], q[1], q[2], q[0], q[2], q[3]]; store(T, [nn] * 6, 'HUL', True); store(T, [nn] * 6, 'HUL', False, 'lo')
    P = np.array(P).reshape(-1, 3, 3)[:, ::-1].copy(); P[..., 1] = -3; store(P, np.tile((0, -1, 0), (len(P) * 3, 1)), 'HUL'); store(P, np.tile((0, -1, 0), (len(P) * 3, 1)), 'HUL', False, 'lo'); bm.free()
    for (x0, z0), (x1, z1) in zip(DECK, DECK[1:] + DECK[:1]):       # 圆角边梁
        rod((x0, -.66, z0), (x1, -.66, z1), .55, 'IS2', 8)
    # 舰艏：两截粗的卷边圆筒，中间让开坡道
    for xc in (XS, XP):
        for a, b in ((-17, -14.6), (-5.6, 5.6), (14.6, 17)): put(cyl((xc + a, -.75, 166.2), (xc + b, -.75, 166.2), 1.25, seg=14, ch=.15), 'STL', 0)
        for x in (-10, 10):
            put(loft([[(xc + x - w, y0, z), (xc + x + w, y0, z), (xc + x + w, y1, z), (xc + x - w, y1, z)] for z, w, y0, y1 in ((158.5, 3.6, .02, .14), (165.5, 3.6, -1.3, .5), (174.5, 3.2, .5, 1.3))]), 'TAN', .08, True, True)
            for s in (1, -1): rod((xc + x + s * 3.6, .1, 159), (xc + x + s * 3.6, .45, 165.5), .24, 'FRM', 5); rod((xc + x + s * 3.6, .45, 165.5), (xc + x + s * 3.25, 1.3, 174.5), .24, 'FRM', 5); rod((xc + x + s * 2.6, -4.6, 163.6), (xc + x + s * 2.6, .5, 171.5), .3, 'DRK', 6)
            for z in range(160, 174, 1): B((xc + x, .16 + max(0, z - 158.5) * .052 + max(0, z - 165.5) * .034, z), (6.4 - max(0, z - 166) * .06, .12, .16), 'DRK', (2,))
            for k in range(6): B((xc + x - 2.75 + k * 1.1, 1.38, 174.0), (1.0, .14, .8), 'YEL' if k % 2 else 'BLK', (2,))
        for s in (1, -1): M = Matrix.Translation((xc + s * 20.6, .3, 163.6)); gb(M, (0, .2, 0), (.9, .6, .9), 'DRK'); glow(M, (0, .7, 0), (.6, .45, .6), REDL if s < 0 else GREEN, 1, .1 if s < 0 else .6)
def edges():
    """甲板边：下沉走道、封闭廊、救生筏架、撑架、灯。sponson 与井口处跳过"""
    skip = {(-26, 62), (18, 62)}; n = len(DECK)
    for i in range(n):
        a, b = V((DECK[i][0], 0, DECK[i][1])), V((DECK[(i + 1) % n][0], 0, DECK[(i + 1) % n][1])); L = (b - a).length; u = (b - a).normalized(); o = V((-u.z, 0, u.x)); F = Matrix.Translation(a) @ Matrix((u, UP, o)).transposed().to_4x4(); bow = abs(a.z - 166) < .1 and abs(b.z - 166) < .1
        if (a.x, a.z) == (-26, 62): continue
        k = int(L / 6.5)
        for j in range(k): glow(F, ((j + .5) * L / k, .1, -.55), (.5, .16, .3), AMB)
        if bow: continue
        if L < 9: gb(F, (L / 2, -2.6, 1.1), (L + 1.4, .25, 2.2), 'DRK'); rail(F @ V((0, -2.5, 2.1)), F @ V((L, -2.5, 2.1))); continue
        x = .6
        while x < L - 3:
            w = min(U(9, 17), L - x - .4); t = R.random(); m = x + w / 2
            if w < 4: break
            if t < .40:       # 开放走道 + 救生筏
                gb(F, (m, -2.75, 1.35), (w, .22, 2.7), 'DRK'); rail(F @ V((x, -2.65, 2.6)), F @ V((x + w, -2.65, 2.6))); q = int(w / 2.5); lo_ = R.random() < .75
                for j in range(q):
                    if lo_: p = F @ V((x + (j + .5) * w / q, -4.05, 1.75)); inst('raft', p, math.atan2(u.x, u.z), 1); gb(F, (x + (j + .5) * w / q, -3.5, .9), (.3, .9, 1.7), 'IS2')
            elif t < .78:     # 封闭廊：外板向外斜，带小窗
                h = U(3.4, 4.4); put(loft([[F @ V((xx, y, z)) for y, z in ((-1.0, -.1), (-.7, 1.9), (-1.3, 2.9), (-h, 3.0), (-h - 1.6, .6), (-h - 1.6, -.1))] for xx in (x + .15, x + w - .15)]), 'HUL', .1)
                f = Face(F @ V((x + .15, -h, 3.0)), F @ V((x + w - .15, -h, 3.0)), F @ V((x + w - .15, -1.3, 2.9)), F @ V((x + .15, -1.3, 2.9))); (R.random() < .6) and winrow(f, .52, 2.2, .08, .92, .8, .8, .62); greeble(f, .035, 1.4, .4)
                for j in range(int(w / 3)): (R.random() < .6) and gb(F, (x + U(1, w - 1), -.55, U(.9, 1.6)), (U(.8, 1.9), U(.5, 1.0), U(.7, 1.2)), R.choice(('RAF', 'DRK', 'IS2')))
            else:             # 设备平台
                gb(F, (m, -3.4, 1.8), (w, .3, 3.6), 'DRK'); rail(F @ V((x, -3.25, 3.5)), F @ V((x + w, -3.25, 3.5)))
                for j in range(int(w / 2.6)): s = (U(1.2, 2.3), U(1, 2.2), U(1.2, 2.0)); crate(F, (x + 1.5 + j * 2.6, -3.2 + s[1] / 2, 1.6), s, R.choice(('IS2', 'DRK', 'ISL', 'ISL', 'RAF')))
            for xx in (x + w * .18, x + w * .82):     # 斜撑
                put(plate([(0, 0), (2.7, 0), (2.7, -.6), (0, -3.4)], .3, F @ frame((xx, -3.0, 0), (0, 0, 1), (0, 1, 0))), 'IS2')
            x += w
        for j in range(max(1, int(L / 34))): xx = (j + .5) * L / max(1, int(L / 34)); lamp(F @ V((xx, -7, 6)), 260)
    for x, z in ((-79, 60), (-79, -100), (91, 6), (91, -70), (-79, 20)): rod((x, -3, z), (x + (3 if x > 0 else -3), 11, z - 2), .12, 'DRK', 4, .04)
def flare():
    """左舷斜角甲板下面的外飘结构"""
    top = [(60, 104), (62.5, 102), (67.5, 90), (81, 46), (85, 22), (85, -94), (79.5, -138), (76, -152), (60, -152)]
    def rg(y, k, dz): return [(59.6 + (x - 59.6) * k, y, z * (1 - dz) - 6 * dz) for x, z in top]
    put(loft([rg(-3, 1, 0), rg(-9.5, 1, 0), rg(-15, .72, .02), rg(-24, .06, .10)]), 'HUL', .2, True, True); T = [V(p) for p in rg(-9.5, 1, 0)]; T2 = [V(p) for p in rg(-3, 1, 0)]; W = [V(p) for p in rg(-15, .72, .02)]
    for i in range(1, len(T) - 2):
        f = Face(T[i], T[i + 1], T2[i + 1], T2[i]); g = Face(W[i], W[i + 1], T[i + 1], T[i])
        if f.w < 5: continue
        winrow(f, .35, 3.1, .05, .95, .7); greeble(f, .02); greeble(g, .022, 3, .9, ('HUL', 'HUL', 'IS2', 'DRK')); n = int(f.w / 9)
        for j in range(n): M = g.M((j + .5) / n, .5); gb(M, (0, 0, .15), (.6, g.h * .96, 1.0), 'HUL', (4,))
        if f.w > 30: door(f, .3, .05); door(f, .74, .05)
def sponsons():
    """舷侧炮位：楔形平台 + 双联炮"""
    def sp(xc, sd, z, y=-10, L=17, W=9, yaw=0, s=1.0):
        x0 = xc + sd * hw(y - 3, z) - sd * .8; p = [(0, -L * .62), (0, L * .62), (W * .55, L * .5), (W, L * .22), (W, -L * .22), (W * .55, -L * .5)]; m = lambda q, y, k=1: [(x0 + sd * a * k, y, z + b * (1 if k == 1 else .82)) for a, b in q]
        put(loft([m(p, y), m(p, y - 2.2), m(p, y - 8.5, .12)]), 'HUL', .15, True, True); pts = [V((x0 + sd * a * .97, y, z + b * .97)) for a, b in p[1:]] + [V((x0, y, z - L * .6))]; ringrail(pts, False)
        a, b, c = [V(q) for q in m(p, y)[2:5]]; B((x0 + sd * W * .5, y - .3, z), (.4, .3, .4), 'ORG'); inst('turret', (x0 + sd * W * .52, y + .02, z), yaw, s); lamp((x0 + sd * W * .4, y + 5, z + L * .45), 120)
        for zz in (z - L * .22, z + L * .22): put(loft([[(x0 + sd * W * 1.01, y + dy, zz + dz) for dy, dz in ((-.3, -1.6), (-.3, 1.6), (-1.7, 1.6), (-1.7, -1.6))], [(x0 + sd * W * 1.03, y + dy, zz + dz) for dy, dz in ((-.3, -1.6), (-.3, 1.6), (-1.7, 1.6), (-1.7, -1.6))]]), 'ORG')
        for i in range(5): glow(Matrix.Translation((x0 + sd * W * .9, y - .4, z + (i - 2) * L * .1)), (0, 0, 0), (.4, .2, .4), SODIUM)
    sp(XS, 1, 82, yaw=.35); sp(XP, 1, 108, yaw=.5); sp(XS, -1, 103, yaw=-.5); sp(XS, -1, -38, yaw=-1.2); sp(XP, -1, 84, yaw=-.25); sp(XS, -1, -122, yaw=-2.3)
    for x, z, yaw in ((88.5, -112, 2.1), (89, -58, 1.5), (88, 34, 1.0)):      # 斜角甲板外的悬挂炮位
        put(lathe([(0, -3.6), (3.0, -3.4), (5.2, -1.6), (5.6, 0), (5.6, .5), (0, .5)], 14, (x + .5, -9.6, z), (0, 1, 0)), 'IS2', 0, lo=True); B((x - 3, -9.8, z), (5, 1.6, 7), 'HUL'); inst('turret', (x + .8, -9.05, z), yaw, .78); q = [V((x + .5 + 5.3 * math.cos(t), -9.1, z + 5.3 * math.sin(t))) for t in np.linspace(-1.5, 1.5, 6)]; ringrail(q, False)
# ———————————————— 机库井 ————————————————
def well():
    y0, y1, zf, zb = -27, -3, 62, -62; xa, xb = WX0, WX1
    floor = [(xa - 4, 62), (xa + 1, 70), (xb - 1, 70), (xb + 4, 62), (xb + 4, -156), (xa - 4, -156)]; slab(floor, -33.5, floor, y0 - .02, 'IS2', .3); put(box(((xa + xb) / 2, y0 - .1, 3), (xb - xa - .1, .5, 128)), 'FLR', 0, True, True)
    for x, s in ((xa, -1), (xb, 1)): put(box((x + s * 2.2, (y0 + y1) / 2, 0), (4.4, y1 - y0 + .4, 123.8)), 'IS2', .1, True, True)
    put(box(((xa + xb) / 2, -15, -63.5), (xb - xa + 9, 24.4, 3)), 'IS2', .1, True, True); put(box(((xa + xb) / 2, -18, -110), (xb - xa + 9, 30, 92)), 'HUL', 0, False, True)
    for x, s in ((xa, 1), (xb, -1)):      # s = 朝井里的方向
        f = Face((x, y0, 62 if s > 0 else -62), (x, y0, -62 if s > 0 else 62), (x, y1, -62 if s > 0 else 62), (x, y1, 62 if s > 0 else -62)); W = 124; uz = lambda z: ((62 - z) if s > 0 else (z + 62)) / W
        for z in range(-58, 62, 8):       # 肋
            put(loft([[(x + s * d, y, z + e) for d, e in ((-.2, -.9), (2.0 * k, -.55), (2.0 * k, .55), (-.2, .9))] for y, k in ((y0, 1.5), (y0 + 5, 1), (y1 - 4, 1), (y1, 1.7))]), 'IS2', 0)
            if z % 16 == 6: M = f.M(uz(z), .45); gb(M, (0, 0, 2.1), (.9, 7, .3), 'DRK', (4,)); glow(M, (0, 0, 2.3), (.32, 6.2, .12), SODIUM); lamp((x + s * 4, -14, z), 420, .8)
        # 半腰走廊
        B((x + s * 2.2, -13, 2), (4.4, .35, 112), 'DRK', lo=False); rail((x + s * 4.2, -12.8, 57), (x + s * 4.2, -12.8, -54)); [B((x + s * 1.6, -14.2, z), (3.0, 2.0, .35), 'IS2') for z in range(-54, 60, 8)]
        for z in range(-46, 58, 16): door(f, uz(z + 4), .59, 1.9, 2.8, 'DRK', True)
        for z in range(-54, 58, 8):
            g = Face(f.pt(uz(z) - .024, .02), f.pt(uz(z) + .024, .02), f.pt(uz(z) + .024, .55), f.pt(uz(z) - .024, .55)); t = R.random()
            if t < .3: vent(g, .5, .55, 4, 6, 7)
            elif t < .55: door(g, .5, .02, 4.6, 6.4, 'ORG' if R.random() < .35 else 'DRK')
            greeble(g, .16, 2.4, 1.3, ('IS2', 'DRK', 'ISL', 'YEL')); h = Face(f.pt(uz(z) - .024, .62), f.pt(uz(z) + .024, .62), f.pt(uz(z) + .024, .97), f.pt(uz(z) - .024, .97)); greeble(h, .10, 2, .8); (R.random() < .5) and winrow(h, .6, 1.8, .05, .95, 1)
        for y in (-4.4, -5.3, -20): rod((x + s * .9, y, 58), (x + s * .9, y, -60), .32, R.choice(('STL', 'RED', 'IS2')), 6)
        for k in range(12): w = (U(1.4, 3), U(1, 3.6), U(2, 4)); crate(I4, (x + s * 2.0, y0 + w[1] / 2, -50 + k * 9 + U(-2, 2)), w, R.choice(('DRK', 'IS2', 'ORG', 'ISL', 'YEL')))
        # 井口立柱：大门导轨
        put(loft([[(x + s * d, y, z) for d, z in ((-3.5, 57.5), (1.6, 57.5), (2.6, 59.5), (2.6, 63), (1.2, 65.5), (-3.5, 65.5))] for y in (-31, -3)]), 'DRK', .2, lo=True)
        for y in range(-25, -5, 4): M = Matrix.Translation((x + s * 2.62, y, 61.3)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Y'); gb(M, (0, 0, .12), (2.4, 1.6, .24), 'YEL' if (y // 4) % 2 else 'BLK', (4,)); glow(M, (1.55, 0, .12), (.25, 2.0, .2), AMB if (y // 4) % 2 else SODIUM)
        for y in range(-24, -4, 5): glow(Matrix.Translation((x - s * .2, y, 65.6)), (0, 0, 0), (.9, .5, .2), WARM)
    # 井口围板、井口门：右舷三扇立起，左舷两扇半开
    for (a, b) in zip(crect(WX0, WX1, WZ0, WZ1, 2), crect(WX0, WX1, WZ0, WZ1, 2)[1:] + crect(WX0, WX1, WZ0, WZ1, 2)[:1]): a, b = V((a[0], 0, a[1])), V((b[0], 0, b[1])); u = (b - a).normalized(); M = Matrix.Translation((a + b) / 2) @ Matrix((u, UP, u.cross(UP))).transposed().to_4x4(); gb(M, (0, .3, 0), ((b - a).length + .5, .9, .7), 'YEL' if 0 else 'IS2')
    def hatch(x, s, z, L, W, ang):
        M = Matrix.Translation((x, .7, z)) @ Matrix.Rotation(s * ang, 4, 'Z') @ (Matrix.Identity(4) if s > 0 else Matrix.Rotation(math.pi, 4, 'Y'))      # 局部 +x = 门板伸出方向，+y = 外表面
        put(loft([[(d, y, zz) for d, y in ((0, -.7), (W - 1.4, -.7), (W, 0), (W, .5), (W - .8, .9), (.6, .9), (0, .3))] for zz in (-L / 2 + .25, L / 2 - .25)]), 'IS2', .15, True, True, M=M.copy())
        for k in range(4): gb(M, (W * (k + .5) / 4, -1.05, 0), (.7, .9, L * .9), 'DRK', (3,))
        for zz in (-L * .32, 0, L * .32): gb(M, (W * .48, -1.3, zz), (W * .92, 1.2, .55), 'IS2', (3,)); gb(M, (W * .48, 1.0, zz), (W * .7, .3, 1.6), 'ISL', (2,))
        for zz in (-L * .4, L * .4): gb(M, (.2, .1, zz), (2.2, 2.4, 1.5), 'DRK'); rod(M @ V((W * .55, -1.6, zz * .9)), V((x + s * 4.6, -4.5, (M @ V((0, 0, zz * .9))).z)), .42, 'STL', 8); rod(M @ V((W * .32, -1.6, zz * .9)), V((x + s * 4.6, -4.5, (M @ V((0, 0, zz * .9))).z)), .62, 'DRK', 8)
        gb(M, (W - .5, .72, 0), (.8, .3, L * .86), 'YEL', (2,)); [glow(M, (W + .05, .2, zz), (.12, .35, .5), AMB, 1, .3) for zz in (-L * .45, L * .45)]
    for i in range(3): hatch(WX0, 1, 42.4 - i * 18.6, 17.6, 19, math.radians(118 + (i == 2) * -4))
    for i in range(3): hatch(WX1, -1, 42.4 - i * 18.6, 17.6, 14, math.radians(138 - i * 3))
    # 跨桥
    x0, x1 = -26.5, 18.5; B((-4, -.35, 57), (x1 - x0, .7, 8.4), 'DRK', big=True, lo=True); B((-4, .03, 57), (x1 - x0 - 3, .12, 6.4), 'FLR', big=True)
    for z in (53.1, 60.9): B((-4, -1.6, z), (x1 - x0, 2.6, .6), 'IS2', big=True, lo=True); rail((x0 + 2, .1, z), (x1 - 2, .1, z)); [B((x, -1.6, z + (.35 if z > 57 else -.35)), (.5, 2.4, .3), 'IS2') for x in range(-24, 18, 5)]; [glow(Matrix.Translation((x + 2.5, -1.6, z + (.4 if z > 57 else -.4))), (0, 0, 0), (.8, .25, .16), AMB) for x in range(-24, 16, 5)]
    for x in range(-24, 17, 5): rod((x, -2.8, 53.2), (x + 5, -2.8, 60.8), .22, 'DRK', 4); B((x, -2.4, 57), (.5, .8, 7.6), 'DRK')
    for x in range(-22, 16, 4): glow(Matrix.Translation((x, -28.2, 70.05)), (0, 0, 0), (2.2, .22, .16), AMB, 0)
    B((-4, -30.6, 70.1), (36, 1.4, .5), 'YEL', (4,)); [B((x, -30.6, 70.36), (1.6, 1.42, .1), 'BLK', (4,)) for x in range(-20, 14, 4)]
    # 井底：行车、检修架、导向线
    B((-4, -5.0, 14), (41.6, 1.8, 2.2), 'YEL', lo=True, big=True); B((-4, -5.0, 9.5), (41.6, 1.8, 1.2), 'YEL'); B((4, -5.4, 11.8), (5, 2.6, 6.4), 'DRK'); rod((4, -6, 11.8), (4, -13, 11.8), .12, 'BLK', 4); B((4, -13.4, 11.8), (1.2, 1.2, .8), 'YEL')
    for z in range(-50, 64, 6):
        for x in (-15, 7): B((x, y0 + .12, z), (.45, .1, 3.4), 'YEL', (2,))
        for x in (-18.5, 10.5): glow(Matrix.Translation((x, y0 + .22, z)), (0, 0, 0), (.4, .16, .9), CYAN if z % 12 else WHITE, 2, (z + 60) / 130)
    for z in (-24, -44):
        for x, s in ((-19, 1), (11, -1)): bay(x, z, s)
    bf = Face((-25, y0, -62), (17, y0, -62), (17, y1, -62), (-25, y1, -62)); bf.n = V((0, 0, 1)); M = Matrix.Translation((-4, -16, -61.8)); gb(M, (0, 0, .2), (30, 20, .6), 'DRK', (4,))
    for i in range(6): gb(M, (-12.5 + i * 5, 0, .7), (4.4, 19, .6), 'IS2', (4,), taper=.97); gb(M, (-12.5 + i * 5, -7.6, 1.05), (4.2, 2, .2), 'YEL' if i % 2 else 'BLK', (4,))
    for x in (-19, 11): glow(M, (x + 4, 2, .5), (.5, 14, .3), WARM)
    for z in (-14, -30, -46): B((-4, -3.6, z), (40, 1.2, 1.2), 'DRK'); [glow(Matrix.Translation((x, -4.3, z)), (0, 0, 0), (4.5, .2, .7), WHITE) for x in (-16, -4, 8)]; [lamp((x, -6, z), 900, 1.2) for x in (-14, 6)]
def bay(x, z, s):
    """机甲检修架"""
    for dz in (-5.5, 5.5): B((x - s * 2, -16, z + dz), (1.6, 21, 1.6), 'IS2'); [B((x + s * 1, y, z + dz * .82), (5, .8, 1.0), 'ORG') for y in (-10, -18)]
    B((x - s * 2, -5.8, z), (1.8, 1.4, 13), 'DRK'); B((x - s * 1.6, -12, z), (3, .3, 12), 'DRK'); rail((x - s * .2, -11.8, z - 6), (x - s * .2, -11.8, z + 6)); B((x - s * 2.4, -25.8, z), (4.4, 1.6, 9), 'DRK', (2,))
    for y in (-8, -15): B((x - s * 2.6, y, z), (1.4, 1.2, 9.5), 'DRK')
# ———————————————— 舰岛 ————————————————
def island():
    ix, iz = 5, -44; r = lambda x0, x1, z0, z1, c, c2=None: crect(ix + x0, ix + x1, iz + z0, iz + z1, c, c2)
    # 底座：上收的锥台，锈色底边
    f0 = slab(r(-16, 16, -29, 26, 7, 5), 0, r(-14.6, 14.6, -28, 23.5, 6.5, 4.6), 8.4, 'ISL', .3)
    for f in f0:
        f.w > 6 and (plates(f, max(1, int(f.w / 8)), .18), door(f, .5, .02, 1.9, 3) if f.w < 30 else [door(f, u, .02, 1.9, 3) for u in (.18, .5, .8)], winrow(f, .72, 2.6, .1, .9, .7), greeble(f, .05, 2.2, .7)); gb(f.M(.5, .03), (0, 0, .1), (f.w * .98, .8, .3), 'RST', (4,))
    f1 = slab(r(-13.6, 13.6, -27, 19, 6, 4), 8.4, r(-12.4, 12.4, -26, 17, 5.6, 4), 16.2, 'ISL', .28)
    for f in f1: f.w > 5 and (winrow(f, .30, 2.5, .06, .94, .85), winrow(f, .74, 2.5, .06, .94, .85), greeble(f, .06, 2, .8)); f.w > 20 and (vent(f, .3, .52, 5, 2, 4), ladder(f.pt(.62, 0), f.pt(.62, 1), f.n), door(f, .8, .02))
    deckp(r(-15.6, 15.6, -29, 22, 6.5, 5), 16.2, .5, 1.0)
    f2 = slab(r(-11.6, 11.6, -20, 15.5, 5, 4), 16.7, r(-11, 11, -19.4, 14.6, 5, 4), 21.4, 'ISL', .22)
    for f in f2: f.w > 5 and (winrow(f, .55, 2.3, .06, .94, .9), greeble(f, .07, 1.8, .7), door(f, .12 if f.w > 12 else .5, .02, 1.6, 2.5) if f.w > 7 else 0)
    def annex(f, u, v, w, h, d, rows=1):
        M = f.M(u, v); put(loft([[(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [(-w / 2 + .3, -h / 2 + d * .45, d), (w / 2 - .3, -h / 2 + d * .45, d), (w / 2 - .3, h / 2 - .2, d), (-w / 2 + .3, h / 2 - .2, d)]]), R.choice(('ISL', 'IS2')), .14, M=M.copy()); k = Face(M @ V((-w / 2 + .3, -h / 2 + d * .45, d)), M @ V((w / 2 - .3, -h / 2 + d * .45, d)), M @ V((w / 2 - .3, h / 2 - .2, d)), M @ V((-w / 2 + .3, h / 2 - .2, d))); winrow(k, .62, 1.9, .05, .95, .85, .85, .7); greeble(k, .08, 1.2, .4, v1=.4); rail(M @ V((-w / 2, h / 2, d - .2)), M @ V((w / 2, h / 2, d - .2)), 3)
    for i in (2, 6): annex(f1[i], .36, .62, 11, 4.4, 2.2); annex(f1[i], .80, .45, 5, 3.4, 1.7); annex(f2[i], .55, .45, 9, 3.0, 1.5); annex(f0[i], .30, .62, 7, 3.4, 1.8)
    annex(f1[0], .5, .55, 8, 4, 1.6); annex(f0[1], .5, .6, 4.6, 3, 1.2); annex(f0[7], .5, .6, 4.6, 3, 1.2)
    for f in f0 + f1:      # 竖管束、线槽
        for _ in range(int(f.w / 6)): u = U(.08, .92); n = R.randint(2, 4); c = R.choice(('IS2', 'DRK', 'ISL', 'RED')); [rod(f.pt(u, 0, .22) + f.M(u, 0).to_3x3() @ V((j * .42, 0, 0)), f.pt(u, 1, .22) + f.M(u, 1).to_3x3() @ V((j * .42, 0, 0)), .13, c, 4) for j in range(n)]; gb(f.M(u, U(.2, .8)), (n * .21 - .2, 0, .25), (n * .42 + .3, .3, .5), 'DRK', (4,))
    for i in (2, 6):
        for j in range(7): inst('raft', f1[i].pt(.10 + j * .055, .97, 1.0), 0, 1)
    for x, z in ((-15, 10), (15, 10), (-14.6, -16), (14.6, -16)): rod((ix + x, 16.7, iz + z), (ix + x, 18.6, iz + z), .18, 'DRK', 5); rod((ix + x, 19, iz + z - .7), (ix + x, 19, iz + z + .8), .75, 'IS2', 9, cap=True); glow(Matrix.Translation((ix + x, 19, iz + z + .85)), (0, 0, 0), (.8, .8, .1), WHITE if x * z > 0 else OFF)
    # 舰桥两层：外飘的窗带 + 两翼
    def band(p, y0, y1, ov, col, yb, wing=True, n0=1.35):
        q = off(p, ov); slab(off(p, -.2), y0 - 1.5, off(q, .5), y0, 'IS2', .18); slab(off(q, .5), y0, off(q, .5), y0 + 1.1, 'ISL', .16)
        w = off(p, ov * .4 - .1); g = slab(w, y0 + 1.1, off(q, .3), y1, 'GLS', 0, False, True); slab(off(q, 1.1), y1, off(q, .9), y1 + .75, 'ISL', .18)
        for f in g:
            k = max(1, round(f.w / n0))
            for i in range(k + 1): gb(f.M(i / k, .5), (0, 0, .1), (.2, f.h * 1.02, .3), 'ISL', (4,))
            for i in range(k): c = R.choices((COOL, DIM, OFF), (58, 6, 36))[0]; glow(f.M((i + .5) / k, .47), (0, 0, .04), (f.w / k * .74, f.h * .62, .06), c, 3 if R.random() < .08 else 0, R.random())
        return q
    b1 = r(-13.5, 13.5, -9, 17.5, 8, 3); band(b1, 22.6, 25.8, 1.4, COOL, 0); q = band([(x * 1.0, z) for x, z in r(-12.6, 12.6, -7, 16.8, 7.6, 3)], 28.0, 31.0, 1.5, COOL, 0); deckp(off(q, 1.6), 31.7, .35, .8)
    for s in (1, -1):       # 舷翼瞭望台
        w = crect(ix + s * 17 - 5, ix + s * 17 + 5, iz - 2, iz + 9, 2.2); slab(off(w, -2.6), 25.6, w, 27.4, 'IS2', .16); ringrail([V((x, 27.45, z)) for x, z in w]); B((ix + s * 20.6, 27.4 + .9, iz + 3.5), (1.1, 1.8, 1.1), 'DRK', (2,)); rod((ix + s * 20.6, 29.2, iz + 3.5), (ix + s * 21.4, 29.9, iz + 5), .38, 'IS2', 8, cap=True); B((ix + s * 17, 26.8, iz + 8.95), (4, .3, .2), 'ORG'); glow(Matrix.Translation((ix + s * 21.6, 27, iz + 3.5)), (0, 0, 0), (.4, .6, .8), REDL if s > 0 else GREEN, 0)
    # 顶上：指挥塔 + 烟囱样的塔桅
    f3 = slab(r(-8.8, 8.8, -8, 11.5, 4, 3), 32.0, r(-6.6, 6.6, -7, 8.6, 3.4, 2.6), 37.6, 'ISL', .22)
    for f in f3: f.w > 4 and (greeble(f, .05, 1.5, .5), winrow(f, .3, 2.4, .1, .9, .55, .8, .6))
    M = f3[0].M(.5, .55); put(plate(crect(-2.1, 2.1, -1.9, 1.9, .8), .35, M.copy()), 'DRK', .06); put(plate(crect(-1.8, 1.8, -1.6, 1.6, .7), .42, M.copy()), 'GLS'); [glow(M, (x, 1.95 * s, .4), (1.0, .1, .1), CYAN) for x in (-.8, .8) for s in (1, -1)]
    for i in (1, 7): M = f3[i].M(.5, .55); put(plate(crect(-1.6, 1.6, -1.6, 1.6, .6), .3, M.copy()), 'WHT', .06)
    deckp(r(-7.4, 7.4, -8, 9.4, 3.6, 2.6), 37.6, .3, .6)
    # 后半截：退台、烟道、副桅
    f4 = slab(r(-9.5, 9.5, -25.5, -8, 3, 3), 16.7, r(-8.6, 8.6, -24, -8, 2.6, 2.6), 27, 'IS2', .22)
    for f in f4: f.w > 5 and (winrow(f, .25, 2.5, .08, .92, .8), winrow(f, .6, 2.5, .08, .92, .6), greeble(f, .07, 2, .9)); f.w > 12 and vent(f, .5, .82, 6, 2.2, 4)
    deckp(r(-10.6, 10.6, -26.4, -8.6, 3, 3), 27, .4, .8)
    f5 = slab(r(-5.4, 5.4, -22, -10, 2.4), 27.4, r(-4.2, 4.2, -21, -11, 1.8), 34, 'ISL', .2); [greeble(f, .10, 1.6, .7) for f in f5 if f.w > 4]; deckp(r(-6, 6, -22.6, -9.6, 2), 34, .3, .6)
    for x in (-2, 2): put(lathe([(1.35, 0), (1.35, 5), (1.6, 5.2), (1.6, 6), (1.2, 6), (1.2, 3), (0, 3)], 12, (ix + x, 34.2, iz - 13), (0, 1, -.22)), 'DRK', 0)
    dome((ix + 9.4, 27.3, iz - 12.5), 3.0, 5.2); dome((ix - 6.2, 27.3, iz - 22.6), 1.7, 2.2); dome((ix - 10.4, 32, iz + 2), 1.5, 1.6); dome((ix + 10.6, 32, iz - 2.5), 1.2, 1.2)
    truss((ix, 34.2, iz - 19.5), (ix, 49, iz - 18.4), 3.4, 1.4, 6, .2, 'ISL', (0, 0, 1)); deckp(crect(ix - 2.2, ix + 2.2, iz - 20.6, iz - 16.2, .8), 49, .3, .6); RADAR.append((ix, 50.4, iz - 18.4, .62, 1.7)); rod((ix, 49.2, iz - 18.4), (ix, 50.6, iz - 18.4), .5, 'DRK', 8)
    # 主桅
    mz = iz + 0.5; put(loft([[(ix + a * sx, y, mz + dz + b * sz) for a, b in ((-1, -.55), (-.55, -1), (.55, -1), (1, -.55), (1, .55), (.55, 1), (-.55, 1), (-1, .55))] for y, sx, sz, dz in ((37.8, 3.6, 4.4, 0), (45, 2.5, 3.1, -.5), (54, 1.75, 2.1, -.9), (62, 1.15, 1.35, -1.1), (66, .9, .9, -1.1))]), 'ISL', .1, True, True)
    ladder((ix, 38, mz + 4.4), (ix, 54, mz + 1.2), (0, 0, 1), .7); [glow(Matrix.Translation((ix + s * (2.9 - k * .35), 41.5 + 4 * k, mz - .5)), (0, 0, 0), (.3, .8, .8), WARM if k % 2 else OFF) for s in (1, -1) for k in range(4)]
    def plat(y, rx, rz, z): deckp(crect(ix - rx, ix + rx, z - rz, z + rz, 1.0), y, .28, .5); [rod((ix + a * rx * .8, y, z + b * rz * .8), (ix + a * 1.2, y - 2.6, z + b * 1.2), .16, 'ISL', 4) for a in (1, -1) for b in (1, -1)]
    plat(46, 4.2, 4.6, mz - .4); plat(51.6, 3.0, 3.4, mz - .8); plat(57.6, 2.7, 3.0, mz - 1); plat(63.2, 2.0, 2.2, mz - 1.1)
    RADAR.append((ix, 48.1, mz + 5.6, 1.0, 1.0)); B((ix, 46.3, mz + 5.2), (2.4, .4, 3.6), 'DRK'); rod((ix, 46.3, mz + 5.6), (ix, 48.2, mz + 5.6), .6, 'DRK', 8, .45)
    def yard(y, L, z):      # 横桁：桁架臂 + 走道 + 一排天线
        for s in (1, -1):
            truss((ix + s * 1, y, z), (ix + s * L, y + .5, z), 1.3, .55, 7, .13, 'ISL', r2=.08); rod((ix + s * 1.2, y - 4.2, z), (ix + s * L * .62, y - .2, z), .2, 'ISL', 5); rail((ix + s * 1.6, y + .7, z + .6), (ix + s * L * .96, y + 1.0, z + .6), 3.4)
            for k in range(7): x = ix + s * (L * (.28 + .115 * k)); h = R.choice((1.6, 2.4, 3.4, 1.2)); rod((x, y + .4, z), (x, y + .4 + h, z), .09, 'DRK', 4); (k % 2) and rod((x, y - .3, z), (x, y - 1.5, z), .16, 'WHT', 5, cap=True)
            glow(Matrix.Translation((ix + s * L, y + 1.1, z)), (0, 0, 0), (.45, .45, .45), REDL if s > 0 else GREEN, 1, .2)
    yard(54.4, 13, mz - .9); yard(61.0, 9, mz - 1.1)
    for s in (1, -1):       # 斜拉索与鞭状天线
        for a, b in (((ix + s * 12, 54.6, mz - .9), (ix + s * 9, 32.2, mz - 5)), ((ix + s * 8.4, 61, mz - 1.1), (ix + s * 7, 38, mz + 6))): rod(a, b, .035, 'BLK', 3)
        rod((ix + s * 12, 32, iz + 10), (ix + s * 15, 46, iz + 8), .11, 'DRK', 4, .04); rod((ix + s * 8.6, 27.2, iz - 24), (ix + s * 11, 41, iz - 26), .11, 'DRK', 4, .04)
    ball((ix, 67.2, mz - 1.1), 1.75, 'WHT', 14, lo=True); rod((ix, 68.7, mz - 1.1), (ix, 75.5, mz - 1.1), .16, 'ISL', 5, .06, lo=True); [rod((ix - w, y, mz - 1.1), (ix + w, y, mz - 1.1), .06, 'ISL', 4) for y, w in ((70.6, 1.4), (72.2, 1.0), (73.6, .6))]; glow(Matrix.Translation((ix, 75.7, mz - 1.1)), (0, 0, 0), (.55, .7, .55), REDL, 1, 0)
    # 炮塔：前方高台、两侧叠放
    fp = slab(crect(ix - 7, ix + 7, iz + 22, iz + 37.4 - 1, 3), 0, crect(ix - 5.6, ix + 5.6, iz + 22, iz + 34, 2.4), 6.4, 'ISL', .25); [(greeble(f, .06, 1.6, .5), plates(f, 1, .15)) for f in fp if f.w > 5]; [gb(f.M(.5, .05), (0, 0, .1), (f.w * .98, .8, .3), 'RST', (4,)) for f in fp]; put(cyl((ix, 6.3, iz + 28.5), (ix, 7.1, iz + 28.5), 4.4, seg=18, ch=.1), 'DRK'); inst('turret', (ix, 7.0, iz + 28.5), -.12, .82)
    for x, z, y, s, yaw in ((-22.5, 16, 0, 1.0, -.55), (24.5, 10, 0, 1.12, .95), (23.6, -8, 5.6, 1.12, 1.25), (-22, -12, 0, .95, -1.6)):
        put(lathe([(0, 0), (7.4 * s, 0), (6.6 * s, 1.0), (5.6 * s, 1.2), (5.4 * s, y + 1.4), (0, y + 1.4)], 20, (ix + x, 0, iz + z), (0, 1, 0)), 'IS2', .1, lo=True); inst('turret', (ix + x, y + 1.4, iz + z), yaw, 1.05 * s)
        if y: [gb(Matrix.Translation((ix + x, 3, iz + z)) @ Matrix.Rotation(k * math.tau / 10, 4, 'Y'), (0, 0, 5.4 * s), (1.2, 5, .5), 'DRK') for k in range(10)]
    # 舰岛脚下的货箱
    for _ in range(26): s = R.choice((1, -1)); w = (U(1.2, 3.4), U(1, 2.6), U(1.4, 3.6)); z = iz + U(-27, 4); crate(I4, (ix + s * U(17.2, 18.8), w[1] / 2, z), w, R.choice(('DRK', 'ORG', 'IS2', 'TAN', 'RAF', 'IS2')))
    for s in (1, -1): [lamp((ix + s * 20, 13, iz + z), 900, .8) for z in (-20, 14)]; [(gb(Matrix.Translation((ix + s * 15.8, 15.6, iz + z)), (0, 0, 0), (1.2, .5, 1.6), 'DRK'), glow(Matrix.Translation((ix + s * 15.9, 15.3, iz + z)), (0, 0, 0), (.9, .16, 1.3), WHITE)) for z in (-20, -4, 14)]
    lamp((ix, 13, iz + 40), 700, .8); lamp((ix, 12, iz - 36), 700, .8)
def deckp(p, y, t, rl):
    """露天平台 + 栏杆"""
    slab(p, y, p, y + t, 'IS2', .08); ringrail([V((x, y + t, z)) for x, z in off(p, -.25)]) if rl else 0
def dome(at, r, h):
    x, y, z = at; put(lathe([(r * .75, 0), (r * .62, h * .3), (r * .55, h), (r * .8, h + .3), (0, h + .3)], 14, at, (0, 1, 0)), 'IS2', 0, lo=True); ball((x, y + h + r * .8, z), r, 'WHT', 18, lo=True); rod((x, y + h + r * .55, z), (x, y + h + r * .8, z), r * 1.02, 'ISL', 18)
# ———————————————— 弹射：轨道、机甲夹持架、折流板 ————————————————
CAT = [xc + s * 10 for xc in (XS, XP) for s in (-1, 1)]; CZ0, CZ1 = 68, 157
def catapults():
    for x in CAT:
        L = CZ1 - CZ0; zc = (CZ0 + CZ1) / 2
        for s in (1, -1): B((x + s * 1.25, .1, zc), (.7, .3, L), 'STL', (2,)); B((x + s * 2.0, .05, zc), (.8, .14, L), 'DRK', (2,)); glow(Matrix.Translation((x + s * .72, .22, zc)), (0, 0, 0), (.14, .12, L - 1), CYAN, 4, 0)
        B((x, .04, zc), (1.6, .1, L), 'BLK', (2,)); n = 40
        for i in range(n): z = CZ0 + (i + .5) * L / n; glow(Matrix.Translation((x, .16, z)), (0, 0, 0), (.62, .12, 1.25), CYAN, 2, i / n)
        for i in range(0, 41, 2): z = CZ0 + i * L / 40; [B((x + s * 2.3, .16, z), (.5, .3, .55), 'DRK', (2,)) for s in (1, -1)]
        put(loft([[(x - w, .02, z), (x + w, .02, z), (x + w * .7, h, z), (x - w * .7, h, z)] for z, w, h in ((CZ1 - .5, 2.4, .5), (CZ1 + 2, 1.4, .25))]), 'DRK'); put(loft([[(x - 2.8, .02, z), (x + 2.8, .02, z), (x + 2.4, .75, z), (x - 2.4, .75, z)] for z in (CZ0 - 4.6, CZ0 - .4)]), 'DRK', .12); [glow(Matrix.Translation((x + s * 1.9, .5, CZ0 - .3)), (0, 0, 0), (.9, .3, .3), AMB, 1, .5) for s in (1, -1)]      # 滑块
        for s in (1, -1): B((x + s * 3.2, .3, CZ0 + 3), (1.0, .6, 1.6), 'DRK', (2,)); glow(Matrix.Translation((x + s * 3.2, .65, CZ0 + 3)), (0, 0, 0), (.6, .14, 1.1), SODIUM)
        # 折流板
        M = Matrix.Translation((x, .15, CZ0 - 13)) @ Matrix.Rotation(-math.radians(52), 4, 'X'); 
        for k in (-1, 0, 1): put(plate(crect(-2.75, 2.75, 0, 9.4, .5), .5, M @ Matrix.Translation((k * 5.7, 0, 0))), 'IS2', .1, False, True); [gb(M, (k * 5.7 + a, 4.7, .62), (.25, 8.4, .2), 'DRK', (4,)) for a in (-1.6, 0, 1.6)]; gb(M, (k * 5.7, 9.0, .56), (5.2, .5, .2), 'YEL', (4,)); rod((x + k * 5.7, .1, CZ0 - 18.4), M @ V((k * 5.7, 5.4, -.1)), .32, 'STL', 6)
    for xc in (XS, XP): frame_(xc, 1); frame_(xc, -1); spine(xc)
    for xc in (XS, XP): [lamp((xc + s * 14, 21, CZ0 - 2), 800, .8) for s in (1, -1)]
def frame_(xc, s):
    """夹持塔：底座 + 双节立柱 + 两层夹臂。s = 塔在哪一侧"""
    M = Matrix.Translation((xc + s * 20.2, 0, CZ0 - 3)) @ (I4 if s > 0 else Matrix.Rotation(math.pi, 4, 'Y')); z_ = 1 if s > 0 else -1      # 局部 -x 指向机甲
    pr = lambda pts, z0, z1, c, bev=.12, big=True: put(loft([[(x, y, z) for x, y in pts] for z in (z0, z1)]), c, bev, big, True, M=M.copy())
    pr([(-3.6, 0), (3.0, 0), (3.0, 2.2), (1.6, 4.6), (-1.2, 4.6), (-3.6, 1.6)], -5.2, 5.2, 'DRK'); pr([(-1.6, 4.4), (2.2, 4.4), (2.6, 14), (-1.0, 14)], -3.4, 3.4, 'IS2'); pr([(-1.3, 13.6), (2.9, 13.6), (2.4, 23.4), (-.9, 23.4)], -2.7, 2.7, 'DRK'); pr([(-4.0, 22.8), (2.9, 22.8), (3.3, 23.6), (3.3, 25.2), (2.6, 26.0), (-2.9, 26.0), (-4.4, 24.7), (-4.4, 23.4)], -3.1, 3.1, 'FRM', .16)
    for zz in (-3.15, 3.15): gb(M, (-.4, 24.4, zz), (5.6, 1.7, .5), 'DRK'); gb(M, (-1.8, 24.4, zz * 1.09), (1.5, 1.1, .2), 'FRM'); gb(M, (1.2, 24.4, zz * 1.09), (1.1, 1.1, .2), 'IS2')
    gb(M, (-.2, 26.2, 0), (3.6, .6, 3.8), 'DRK'); gb(M, (1.4, 26.7, 1), (1.4, 1.0, 1.6), 'IS2'); gb(M, (-4.3, 24.1, 0), (.5, 1.5, 5.0), 'DRK'); pr([(-2.2, 20.6), (-.6, 20.6), (-.6, 22.9), (-4.0, 22.9)], -2.2, 2.2, 'DRK', 0)
    for y in (6.2, 11.6): pr([(-1.9, y), (2.7, y), (2.8, y + .9), (-1.8, y + .9)], -3.75, 3.75, 'DRK', 0)
    for y in (15.4, 19.0, 21.4): pr([(-1.5, y), (2.95, y), (2.95, y + .5), (-1.5, y + .5)], -2.95, 2.95, 'FRM', 0)
    for zz in (-1.7, 1.7): gb(M, (-1.45, 12.4, zz), (.5, 14, .7), 'STL')
    pipe([M @ V((1.6, 4.6, 3.6)), M @ V((1.9, 9, 4.1)), M @ V((2.2, 14, 3.4)), M @ V((1.8, 23, 3.3))], .2, 'BLK'); pipe([M @ V((.9, 4.6, 3.7)), M @ V((1.1, 8, 4.3)), M @ V((1.3, 14, 3.3)), M @ V((1.2, 22, 3.2))], .16, 'RED')
    for zz in (-4.3, 4.3): put(loft([[(x, y, zz + d) for x, y in ((.4, 0), (3.2, 0), (2.8, 9), (1.6, 16.5), (.6, 16.5), (1.0, 8))] for d in (-.65, .65)]), 'IS2', .1, M=M.copy()); gb(M, (-3.4, 1.0, zz), (.8, 2.2, 1.2), 'YEL'); rod(M @ V((-2.0, 3.2, zz * .8)), M @ V((-.9, 13.2, zz * .55)), .34, 'STL', 7); rod(M @ V((-2.4, 2.4, zz * .8)), M @ V((-1.6, 7.6, zz * .7)), .56, 'DRK', 7)
    for y, L, w in ((9.4, 5.6, 2.0), (17.6, 4.6, 2.2)):      # 夹臂：肩座、大臂、钳口垫
        gb(M, (-1.2, y, 0), (1.6, 3.0, 5.4), 'DRK')
        for zz in (-2.6, 2.6): put(loft([[(-1.0 - L * t, y + dy + 1.0 * (1 - t) * 0, zz * (1 - .15 * t) + dz) for dy, dz in ((-w * k / 2, -.5), (w * k / 2, -.5), (w * k / 2, .5), (-w * k / 2, .5))] for t, k in ((0, 1.15), (.55, .85), (1, .55))]), 'FRM' if y > 12 else 'IS2', .08, M=M.copy()); gb(M, (-1.2 - L, y, zz * .85), (.7, 2.4, 1.7), 'BLK'); rod(M @ V((-1.2, y, zz * 1.02 - .75)), M @ V((-1.2, y, zz * 1.02 + .75)), 1.0, 'DRK', 9, cap=True); rod(M @ V((-1.2, y, zz * 1.02 - .85)), M @ V((-1.2, y, zz * 1.02 + .85)), .4, 'STL', 7, cap=True); rod(M @ V((-.8, y - 2.4, zz)), M @ V((-1 - L * .6, y - .3, zz * .9)), .26, 'STL', 6)
        glow(M, (-2.05, y, 0), (.12, .5, 2.4), AMB, 1, .4)
    for k in range(5): gb(M, (2.75, 6 + k * 3.4, 0), (.5, 2.2, 3.6), R.choice(('IS2', 'DRK', 'ISL')))
    for zz in (-1.6, 0, 1.6): rod(M @ V((3.1, .4, zz)), M @ V((2.9, 22, zz)), .2, 'RED' if zz == 0 else 'IS2', 5)
    ladder(M @ V((2.6, 4.6, 3.4 * 1)), M @ V((2.6, 22.6, 2.8)), M.to_3x3() @ V((0, 0, 1)), .7); gb(M, (3.4, 13.8, 0), (2.4, .25, 8), 'DRK'); rail(M @ V((4.5, 13.9, -4)), M @ V((4.5, 13.9, 4))); rod(M @ V((0, 26, 0)), M @ V((0, 29.5, 0)), .12, 'DRK', 4); glow(M, (0, 29.6, 0), (.4, .5, .4), REDL, 1, .7)
    for zz in (-2, 0, 2): glow(M, (-4.58, 24.1, zz), (.12, .5, .8), WHITE)
    for zz in (-4.6, 4.6): glow(M, (-3.68, .9, zz), (.14, .8, .5), AMB, 1, 0)
def spine(xc):
    """两台机甲中间的后撑架：矮，只托住背部"""
    M = Matrix.Translation((xc, 0, CZ0 - 9.5)); gb(M, (0, .9, 0), (5, 1.8, 5), 'DRK', (2,)); put(loft([[(a * w, y, b * d + z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, w, d, z in ((1.6, 1.3, 1.9, 0), (10, 1.0, 1.3, .6), (18.6, .8, .9, 1.4))]), 'IS2', .14, True, True, M=M.copy())
    for y in (7.5, 16.4): gb(M, (0, y, 1.6), (13, 1.1, 1.0), 'DRK'); [(gb(M, (s * 6.6, y, 2.4), (1.5, 1.8, 1.4), 'FRM'), gb(M, (s * 6.6, y, 3.3), (1.2, 1.4, .5), 'BLK')) for s in (1, -1)]
    for s in (1, -1): rod(M @ V((s * 1.8, 2, -1.6)), M @ V((s * 1.0, 9.6, -.4)), .34, 'STL', 6); pipe([M @ V((s * 2.2, .4, 1)), M @ V((s * 3.4, 3.5, 1.5)), M @ V((s * 5.4, 7.2, 1.6))], .2, 'BLK')
    glow(M, (0, 18.9, 1.4), (.5, .4, .5), AMB, 1, .2)
# ———————————————— 舰艉：发动机 ————————————————
def stern():
    def bell(x, y, z, r, L, n=28):
        big = r > 5
        put(lathe([(r * .5, -2), (r * .58, 0), (r * .60, L * .08), (r * .74, L * .28), (r * .90, L * .62), (r, L), (r * .955, L), (r * .84, L * .62), (r * .66, L * .28), (r * .46, L * .06), (r * .30, L * .02), (0, L * .02)], n, (x, y, z), (0, 0, -1)), 'ENG', 0, True, ang=50); put(lathe([(r * .55, 0), (r * .9, L * .62), (r, L), (r * .9, L * .9), (r * .4, L * .1), (0, L * .1)], 12, (x, y, z), (0, 0, -1)), 'ENG', g='lo', ang=60)
        for t, k in ((.30, .765), (.62, .92), (.96, 1.01)) if big else (): put(lathe([(r * k - .5, 0), (r * k + .35, .1), (r * k + .35, .6), (r * k - .5, .7), (r * k - .5, 0)], n, (x, y, z - L * t), (0, 0, -1)), 'STL', 0)
        for i in range(n if big else 0): a = math.tau * (i + .5) / n; d = V((math.cos(a), math.sin(a), 0)); rod(V((x, y, z - L * .06)) + d * r * .63, V((x, y, z - L * .60)) + d * r * .925, .2, 'STL', 3)
        for i in range(8 if big else 0): a = math.tau * (i + .5) / 8; d = V((math.cos(a), math.sin(a), 0)); rod(V((x, y, z + 1.5)) + d * r * .98, V((x, y, z - L * .30)) + d * r * .80, .42, 'DRK', 6); rod(V((x, y, z + 1.5)) + d * r * .98, V((x, y, z - L * .12)) + d * r * .9, .7, 'STL', 6)
        THR.append((x, y, z - L * .05, r * .62, r, L)); 
    def block(x, y, hx, hy, r, z0, z1, z2):
        """方舱过渡到圆的推力框"""
        N = 32; sq = lambda t, k: [(abs(math.cos(a)) ** k * (1 if math.cos(a) > 0 else -1), abs(math.sin(a)) ** k * (1 if math.sin(a) > 0 else -1)) for a in [math.tau * (i + .5) / N for i in range(N)]][t]
        put(loft([[(x + sq(i, k)[0] * a, y + sq(i, k)[1] * b, z) for i in range(N)] for z, k, a, b in ((z0, .35, hx, hy), (z1, .35, hx, hy), (z1 - .1, .4, hx - 1.4, hy - 1.4), (z2, .9, r * 1.12, r * 1.12), (z2 + 2.2, 1, r * .7, r * .7))]), 'DRK', 0, True, True, 30)
        for i in range(0, N, 2): p, q = sq(i, .35), sq(i, .9); rod((x + p[0] * (hx - 1), y + p[1] * (hy - 1), z1 + .2), (x + q[0] * r * 1.15, y + q[1] * r * 1.15, z2 + .2), .42, 'IS2', 5)
        for z in np.linspace(z0 - 1.5, z1 + 1.2, 4): put(loft([[(x + sq(i, .35)[0] * (hx + o), y + sq(i, .35)[1] * (hy + o), zz) for i in range(N)] for zz, o in ((z + .55, .02), (z + .4, .4), (z - .4, .4), (z - .55, .02))], False), 'IS2')
    for xc in (XS, XP): block(xc, -20, 18.6, 16.6, 13, -146, -157, -163); bell(xc, -20, -162, 13, 15)
    block(-4, -18, 22, 14, 13, -146, -153, -156.5)
    for x in (-14.5, 6.5): put(cyl((x, -18, -152), (x, -18, -159.5), 9.4, seg=24, ch=.4), 'DRK'); bell(x, -18, -159, 8.6, 10.5, 24)
    for x, y in ((-4, -9.4), (-4, -26.6), (XS + 16.5, -34), (XS - 16.5, -34), (XP + 16.5, -34), (XP - 16.5, -34)): bell(x, y, -157.5, 2.3, 3.4, 12)
    B((3, -6, -154), (146, 6, 8), 'HUL', big=True, lo=True); f = Face((76, -8.6, -158.02), (-70, -8.6, -158.02), (-70, -3.2, -158.02), (76, -3.2, -158.02)); f.n = V((0, 0, -1)); winrow(f, .62, 3.0, .03, .97, .62); greeble(f, .05, 3, .8); [door(f, u, .05) for u in (.1, .32, .55, .8)]
    B((3, -9.3, -160), (146, .35, 4.4), 'DRK'); rail((75, -9.1, -162), (-69, -9.1, -162)); [rod((x, -9.4, -161.8), (x, -13, -158.6), .22, 'IS2', 4) for x in range(-66, 76, 8)]
    for x in (-66, 70): glow(Matrix.Translation((x, -5, -158.4)), (0, 0, 0), (1.4, 1.0, .3), REDL, 1, .5)
    for x in (-30, 24): M = Matrix.Translation((x, -20, -157)); [pipe([M @ V((k * .9 - .9, 8, 4)), M @ V((k * .9 - .9, 8, -1.5 - k * .3)), M @ V((k * .9 - .9, -9, -1.5 - k * .3)), M @ V((k * .9 - .9, -12, 4))], .36, ('STL', 'RED', 'IS2')[k], 6) for k in range(3)]
    for x in range(-60, 70, 24): lamp((x, -9, -170), 300)
# ———————————————— 舰底 ————————————————
def belly():
    for xc in (XS, XP):
        put(loft([[(xc + a, y, z) for a, y in ((-2.2, -37.6), (2.2, -37.6), (1.5, -40), (-1.5, -40))] for z in (120, 112, -138, -144)]), 'HUL', .1, lo=True)      # 龙骨梁
        for z in range(-136, 118, 9): B((xc, -37.9, z), (11.4, .5, .9), 'HUL', (3,))
        for s in (1, -1): put(loft([[(xc + s * a, y, z) for a, y in ((11.8, -35.0), (13.4, -34.2), (13.4 + 2.4 * k, -34.4 - 1.9 * k), (13.0 + 2.4 * k, -34.8 - 1.9 * k))] for z, k in ((66, .05), (54, 1), (-96, 1), (-108, .05))]), 'HUL', 0)      # 舭龙骨
        for z in range(-120, 110, 23): B((xc + 5.4, -37.9, z), (4, .8, 6), R.choice(('IS2', 'DRK', 'RST')), (3,)); rod((xc - 5, -38, z + 6), (xc - 5, -38, z - 6), .45, 'IS2', 6); glow(Matrix.Translation((xc, -40.1, z)), (0, 0, 0), (.6, .2, .6), WHITE if z % 2 else REDL, 1, (z + 130) / 260)
        for z in (-60, 10): put(plate(crect(-4.6, 4.6, -6, 6, 1.2), .5, frame((xc, -40, z), (1, 0, 0), (0, 0, 1))), 'DRK', .1)
    x0, x1 = -28, 20
    for z in range(-140, 60, 14): B((-4, -34.4, z), (x1 - x0, 2.2, 1.1), 'ISL', (3,))
    for x in (-22, -4, 14): B((x, -34.7, -42), (1.6, 2.6, 205), 'ISL', (3,), lo=True)
    for x in (-13, 5):       # 腹部推进剂罐
        for z in (-108, -66, -24): put(lathe([(0, 0), (2.4, .5), (4.2, 2.2), (4.8, 4.6), (4.8, 29), (4.2, 31.6), (2.4, 33.4), (0, 34)], 18, (x, -36.4, z - 17), (0, 0, 1)), R.choice(('WHT', 'RAF', 'ISL')), 0, lo=True, ang=50); [put(ring((x, -36.4, z + d), (0, 0, 1), 5.15, 4.6, 1.2, 18), 'DRK') for d in (-10, 0, 10)]; rod((x + 5.4, -34.6, z - 14), (x + 5.4, -34.6, z + 14), .35, 'STL', 6)
    for k in range(4): put(plate(crect(-6, 6, -5, 5, 1.5), .4, frame((-4 + (k % 2) * 0, -33.5, 30 + k * 8 - 8), (1, 0, 0), (0, 0, 1))), 'IS2' if k % 2 else 'DRK', .1) if k in (0, 2) else None
    for z in range(-133, 58, 14):
        for x in (-17.5, -8.5, .5, 9.5):
            t = R.random()
            if t < .35: B((x, -33.7, z), (6.6, .5, 9.6), R.choice(('ISL', 'IS2', 'DRK')), (3,)); (R.random() < .5) and B((x, -34.1, z), (3, .5, 4), 'DRK', (3,))
            elif t < .55: [rod((x + j * .8 - 1.2, -33.9, z - 6), (x + j * .8 - 1.2, -33.9, z + 6), .26, R.choice(('STL', 'IS2', 'RED')), 5) for j in range(4)]
            elif t < .7: put(lathe([(2.6, 0), (2.6, .5), (2.0, .6), (1.8, .2), (0, .2)], 14, (x, -33.4, z), (0, -1, 0)), 'DRK'); glow(Matrix.Translation((x, -33.75, z)), (0, 0, 0), (1.2, .1, 1.2), DIM)
    for s, xc in ((1, XS), (-1, XP)):      # 两舰体内侧的散热片
        for k in range(9): z = -20 - k * 12.5; put(plate([(0, 0), (9, -2.4), (9, -4.2), (0, -5.6)], .3, frame((xc + s * 17.2, -26.4, z), (s * .52, -.86, 0), (0, 0, 1)) @ Matrix.Rotation(math.pi / 2, 4, 'X')), 'IS2') if 0 else None
    for z in (40, 0, -40, -80): lamp((-4, -46, z), 700, 1); 
# ———————————————— 甲板上的杂物 ————————————————
def clutter():
    def tractor(x, z, yaw, c='YEL'):
        M = Matrix.Translation((x, 0, z)) @ Matrix.Rotation(yaw, 4, 'Y'); gb(M, (0, .85, 0), (2.4, 1.1, 4.4), c); gb(M, (0, 1.7, -.7), (2.1, .9, 1.6), 'DRK'); [rod(M @ V((s * 1.0, .5, zz)), M @ V((s * 1.45, .5, zz)), .5, 'BLK', 8, cap=True) for s in (1, -1) for zz in (-1.4, 1.4)]
    def cart(x, z, yaw):
        M = Matrix.Translation((x, 0, z)) @ Matrix.Rotation(yaw, 4, 'Y'); gb(M, (0, .7, 0), (2.2, .4, 5), 'DRK'); [rod(M @ V((s * .55, 1.25, -2.2)), M @ V((s * .55, 1.25, 2.4)), .34, 'WHT', 6, cap=True) for s in (1, -1)]; [rod(M @ V((s * .8, .35, zz)), M @ V((s * 1.15, .35, zz)), .35, 'BLK', 6, cap=True) for s in (1, -1) for zz in (-1.7, 1.7)]
    for x, z, a in ((-31, 30, .3), (-60, 22, 1.1), (30, 38, .2), (48, -28, 2.2), (70, -16, .4), (-46, -92, 1.9), (30, -118, .7), (62, 66, 1.4)): tractor(x, z, a, R.choice(('YEL', 'YEL', 'WHT')))
    for x, z, a in ((-36, 6, 1.5), (-40, 3, 1.5), (-64, 40, .1), (34, 20, .2), (38, 18, .3), (66, -2, 1.2), (-30, -92, .1), (-27, -94, .1), (40, -92, .4)): cart(x, z, a)
    for cx, cz, n in ((-68, -6, 9), (-34, -28, 7), (70, 8, 6), (-68, -84, 8), (36, -146, 9), (24, 112, 3), (-68, 130, 3), (-30, -140, 8)):
        for _ in range(n): s = (U(1.2, 3.2), U(1, 2.6), U(1.2, 3.4)); crate(Matrix.Translation((cx + U(-3, 3), 0, cz + U(-5, 5))) @ Matrix.Rotation(U(-.15, .15), 4, 'Y'), (0, s[1] / 2, 0), s, R.choice(('DRK', 'IS2', 'ORG', 'TAN', 'RAF')))
    # 甲板设施：消防站、升降机边框、阻拦索滚轮、甲板灯杆
    for x, z in ((-74, 30), (-74, -30), (-74, -70), (86, -20), (86, -80)): B((x, 1, z), (1.6, 2, 2.4), 'RED', (2,)); B((x, 2.3, z), (1.0, .6, 1.0), 'DRK')
    for z in (-118, -104, -90, -76):
        for x in (42 + (z + 118) * .16, 76 + (z + 118) * .12): B((x, .35, z), (1.8, .7, 2.0), 'DRK', (2,)); 
        rod((43 + (z + 118) * .16, .22, z), (75 + (z + 118) * .12, .22, z), .09, 'STL', 4)
    inst('crane', (-60, .02, -2), 2.5, 1.0); inst('crane', (72, .02, -138), 2.2, 1.05); inst('crane', (-67, .02, -106), .9, .95)
    for x, z, a in ((66, 34, .25), (79, -36, -.35), (37, -8, 2.3), (39, -30, 2.35), (74, -78, .9), (-62, -58, 1.2), (-60, -78, 1.3)): inst('jet', (x, .02, z), a, 1)
    for x, z, a in ((-41, -62, .3), (-60, 38, .5), (77, -104, .2), (-20, -112, 2.6), (20, -138, -.4)): inst('tilt', (x, .02, z), a, 1)
# ———————————————— 重复件 ————————————————
def turret():
    CUR[0] = 'turret'; put(lathe([(0, 0), (4.6, 0), (4.6, .7), (4.1, .9), (0, .9)], 20, (0, 0, 0), (0, 1, 0)), 'DRK')
    put(loft([[(-3.6, .9, -4.6), (3.6, .9, -4.6), (4.3, .9, -3), (4.3, .9, 2.2), (3.0, .9, 4.2), (-3.0, .9, 4.2), (-4.3, .9, 2.2), (-4.3, .9, -3)], [(-3.5, 3.6, -4.9), (3.5, 3.6, -4.9), (4.2, 3.6, -3.2), (4.1, 3.6, 1.6), (2.9, 3.4, 3.7), (-2.9, 3.4, 3.7), (-4.1, 3.6, 1.6), (-4.2, 3.6, -3.2)], [(-2.8, 5.1, -4.0), (2.8, 5.1, -4.0), (3.3, 5.1, -2.8), (3.2, 5.0, -.6), (2.4, 4.8, .8), (-2.4, 4.8, .8), (-3.2, 5.0, -.6), (-3.3, 5.1, -2.8)]]), 'ISL', .14)
    for s in (1, -1):
        x = s * 1.25; gb(I4, (x, 2.9, 3.6), (1.7, 1.9, 1.6), 'DRK', taper=.8); a = V((x, 2.95, 3.6)); d = V((0, .10, 1)).normalized(); rod(a, a + d * 3.2, .62, 'IS2', 9, .55, cap=True); rod(a + d * 3, a + d * 11.6, .36, 'DRK', 8, .30); rod(a + d * 11.2, a + d * 12.8, .48, 'IS2', 8, .46, cap=True); rod(a + d * 12.8, a + d * 12.82, .26, 'BLK', 6, cap=True); rod(a + d * 6, a + d * 6.5, .46, 'IS2', 8, cap=True)
        gb(I4, (s * 4.35, 2.6, -1), (.5, 1.5, 3), 'IS2'); rod((s * 3.3, 4.2, -2.2), (s * 4.7, 4.2, -2.2), .5, 'DRK', 8, cap=True); gb(I4, (s * 1.5, 5.15, -2.4), (1.3, .25, 1.5), 'IS2')
    gb(I4, (0, 5.5, -.9), (1.5, 1.0, 1.6), 'DRK'); gb(I4, (0, 5.55, -.05), (1.0, .5, .2), 'GLS'); gb(I4, (0, 2.6, -4.95), (2.6, 2.2, .4), 'IS2'); [rod((s * 3.2, 1, -4.9), (s * 3.2, 3.6, -5.1), .08, 'DRK', 4) for s in (1, -1)]; rod((2.2, 5, -3.2), (2.2, 8.6, -3.8), .06, 'DRK', 3, .03); CUR[0] = 'body'
def crane():
    CUR[0] = 'crane'; put(loft([[(a * 4.2, y, b * 4.2) for a, b in ((-1, -.5), (-.5, -1), (.5, -1), (1, -.5), (1, .5), (.5, 1), (-.5, 1), (-1, .5))] for y in (0, 1.0)]), 'ORG', .12)
    for a in (1, -1):
        for b in (1, -1): gb(I4, (a * 3.3, .9, b * 3.3), (2.0, 1.8, 2.6), 'DRK', taper=.9); rod((a * 3.0, 1.6, b * 3.0), (a * 1.6, 5, b * 1.6), .36, 'ORG', 6)
    put(lathe([(2.4, 1), (1.9, 2), (1.9, 4.6), (2.9, 5.0), (2.9, 5.7), (0, 5.7)], 16, (0, 0, 0), (0, 1, 0)), 'ORG'); gb(I4, (0, 6.1, -.6), (6.2, .8, 9.0), 'ORG'); gb(I4, (0, 8.2, -3.6), (5.6, 3.6, 3.6), 'ORG'); gb(I4, (0, 8.0, -5.8), (5.8, 3.0, 1.2), 'DRK'); [gb(I4, (s * 2.85, 8.2, -3.6), (.12, 1.8, 2.6), 'DRK') for s in (1, -1)]
    put(loft([[(1.3, 6.4, z) for z in (.2, 3.4)] + [(1.3, 9.4, z) for z in (2.6, .2)], [(3.3, 6.4, z) for z in (.2, 3.4)] + [(3.3, 9.4, z) for z in (2.6, .2)]]), 'YEL', .1); gb(Matrix.Translation((2.3, 8.0, 3.2)) @ Matrix.Rotation(-.26, 4, 'X'), (0, 0, 0), (1.6, 2.0, .3), 'GLS'); gb(I4, (3.34, 8.1, 1.6), (.1, 1.6, 1.8), 'GLS')
    foot = V((-.6, 7.2, 2.4)); tip = V((-.6, 26, 27)); m = foot.lerp(tip, .14); truss(m, foot.lerp(tip, .9), 2.3, 1.3, 12, .17, 'ORG', r2=.09); [rod(foot + V((s * 1.1, 0, 0)), m + V((s * 1.15, 0, 0)), .3, 'ORG', 5) for s in (1, -1)]; [rod(foot.lerp(tip, .9) + V((s * .55, 0, 0)), tip + V((s * .3, 0, 0)), .2, 'ORG', 5) for s in (1, -1)]; rod(tip - V((.7, 0, 0)), tip + V((.7, 0, 0)), .8, 'DRK', 10, cap=True)
    top = V((-.6, 17.5, -4.2)); [(rod((-.6 + s * 1.9, 6.4, -1), top + V((s * .5, 0, 0)), .24, 'ORG', 5), rod((-.6 + s * 1.9, 9.8, -5), top + V((s * .5, 0, 0)), .24, 'ORG', 5), rod(top + V((s * .4, 0, 0)), tip + V((s * .3, 0, 0)), .06, 'BLK', 3)) for s in (1, -1)]; rod(top - V((.7, 0, 0)), top + V((.7, 0, 0)), .4, 'DRK', 8, cap=True)
    for dx in (-.18, .18): rod(tip + V((dx, -.6, .5)), (tip.x + dx, 10.8, tip.z + .5), .05, 'BLK', 3)
    gb(Matrix.Translation((tip.x, 10.2, tip.z + .5)), (0, 0, 0), (1.3, 1.6, .8), 'YEL'); pipe([(tip.x, 9.4, tip.z + .5), (tip.x, 8.4, tip.z + .5), (tip.x + .5, 7.9, tip.z + .5), (tip.x + .1, 7.4, tip.z + .5), (tip.x - .5, 7.8, tip.z + .5)], .2, 'STL', 5); [rail_((a * 3, 6.5, -5.2), (a * 3, 6.5, -1)) for a in (1, -1)]; CUR[0] = 'body'
def rail_(a, b): a, b = V(a), V(b); [rod(a.lerp(b, t), a.lerp(b, t) + UP * 1.1, .05, 'YEL', 3) for t in (0, .5, 1)]; [rod(a + UP * h, b + UP * h, .05, 'YEL', 3) for h in (.6, 1.1)]
def jet():
    """舰载机：双垂尾、上反折起的外翼"""
    CUR[0] = 'jet'; sec = lambda z, w, y0, y1, k=.5: [(-w, y0 + (y1 - y0) * .45, z), (-w * .8, y0 + (y1 - y0) * .1, z), (-w * k, y0, z), (w * k, y0, z), (w * .8, y0 + (y1 - y0) * .1, z), (w, y0 + (y1 - y0) * .45, z), (w * .6, y1 - (y1 - y0) * .1, z), (0, y1, z), (-w * .6, y1 - (y1 - y0) * .1, z)]
    put(loft([sec(10.6, .06, 2.45, 2.55), sec(9, .55, 2.1, 2.95), sec(6.5, 1.0, 1.8, 3.35), sec(3.5, 1.45, 1.7, 3.6), sec(0, 2.0, 1.65, 3.55), sec(-4, 2.1, 1.7, 3.4), sec(-7.4, 1.8, 1.9, 3.1)]), 'JET', ang=50)
    put(loft([[(-.5 * k, y + .1, z), (.5 * k, y + .1, z), (.55 * k, y + .45 * k, z), (0, y + .95 * k, z), (-.55 * k, y + .45 * k, z)] for z, y, k in ((7.4, 3.0, .15), (6.2, 3.1, .85), (4.6, 3.3, 1.05), (3, 3.45, .7), (1.8, 3.5, .1))]), 'GLS', ang=60)
    for s in (1, -1):
        w = lambda pts, t, M, c='JET': put(plate(pts, t, M, 0), c, .04); mk = lambda o, u, v: frame(o, u, v)
        put(loft([[(s * 1.5, 1.75, z), (s * 2.5, 1.75, z), (s * 2.5, 2.9, z), (s * 1.5, 3.0, z)] for z in (3.2, -1, -4)]), 'JET', .1); gb(I4, (s * 2.0, 2.33, 3.2), (.8, .95, .12), 'BLK')
        put(loft([[(s * x, 2.75 + d, a), (s * x, 2.75 + d, b), (s * x, 2.75 - d, b), (s * x, 2.75 - d, a)] for x, a, b, d in ((1.6, 2.2, -4.8, .22), (5.4, -.6, -4.6, .12))]), 'JET'); put(loft([[(s * x, y + d, a), (s * x, y + d, b), (s * x, y - d, b), (s * x, y - d, a)] for x, y, a, b, d in ((5.4, 2.8, -.7, -4.5, .12), (6.3, 5.8, -2.2, -4.6, .06))]), 'JET'); put(loft([[(s * x, 2.95, a), (s * x, 2.95, b), (s * x, 2.8, b), (s * x, 2.8, a)] for x, a, b in ((.9, 6.0, 2), (2.0, 2.4, 1.6))]), 'JET')
        put(loft([[(s * x + d, y, a), (s * x + d, y, b), (s * x - d, y, b), (s * x - d, y, a)] for x, y, a, b, d in ((1.5, 3.1, -3.6, -7.4, .12), (2.6, 6.9, -6.6, -8.4, .05))]), 'JET'); put(loft([[(s * x, 2.4 + d, a), (s * x, 2.4 + d, b), (s * x, 2.4 - d, b), (s * x, 2.4 - d, a)] for x, a, b, d in ((1.6, -5.6, -9, .1), (4.3, -8, -9.6, .04))]), 'JET')
        put(lathe([(.8, 0), (.85, 1.0), (.62, 2.0), (.5, 2.0), (.55, .5), (0, .5)], 12, (s * .85, 2.45, -7.2), (0, 0, -1)), 'ENG'); rod((s * 1.7, 1.8, -1.6), (s * 2.0, .5, -1.9), .14, 'STL', 5); rod((s * 1.8, .5, -1.9), (s * 2.25, .5, -1.9), .5, 'BLK', 9, cap=True); rod((s * 3.6, 2.2, .4), (s * 3.6, 2.2, -3.6), .24, 'WHT', 6, .2, cap=True); gb(I4, (s * 3.6, 2.5, -2), (.12, .5, 1.6), 'JET')
    rod((0, 1.9, 5.6), (0, .4, 5.8), .13, 'STL', 5); [rod((s * .1, .38, 5.8), (s * .36, .38, 5.8), .38, 'BLK', 9, cap=True) for s in (1, -1)]; CUR[0] = 'body'
def tilt():
    """倾转旋翼机：旋翼朝上停放"""
    CUR[0] = 'tilt'; sec = lambda z, w, y0, y1: [(w * math.cos(a) * (1 if abs(math.sin(a)) < .9 else 1), (y0 + y1) / 2 + (y1 - y0) / 2 * math.sin(a), z) for a in [math.tau * (i + .5) / 10 for i in range(10)]]
    put(loft([sec(8.6, .35, 1.6, 2.2), sec(7.8, .95, 1.2, 2.8), sec(6.2, 1.5, .95, 3.6), sec(4, 1.75, .9, 4.2), sec(-2.5, 1.75, .9, 4.2), sec(-6, 1.2, 1.7, 4.1), sec(-9, .5, 2.9, 3.9)]), 'TLT', ang=50); put(loft([[(-1.0 * k, y, z), (1.0 * k, y, z), (.75 * k, y + h, z - .5), (-.75 * k, y + h, z - .5)] for z, y, k, h in ((7.5, 2.3, .8, .35), (6.3, 2.7, 1.3, 1.0), (4.9, 3.1, 1.5, .85))]), 'GLS')
    put(loft([[(x, 4.5 + d + abs(x) * .03, a), (x, 4.5 + d + abs(x) * .03, b), (x, 4.5 - d + abs(x) * .03, b), (x, 4.5 - d + abs(x) * .03, a)] for x, a, b, d in ((-8, 1.6, -.9, .28), (0, 1.8, -1.4, .4), (8, 1.6, -.9, .28))]), 'TLT', .06); gb(I4, (0, 4.35, .2), (2.6, .9, 4.4), 'TLT', taper=.8); put(loft([[(x, 4.0 + d, a), (x, 4.0 + d, b), (x, 4.0 - d, b), (x, 4.0 - d, a)] for x, a, b, d in ((-3.6, -8.2, -9.6, .08), (0, -7.8, -9.8, .14), (3.6, -8.2, -9.6, .08))]), 'TLT')
    for s in (1, -1):
        put(loft([[(s * 3.6 + d, y, a), (s * 3.6 + d, y, b), (s * 3.6 - d, y, b), (s * 3.6 - d, y, a)] for y, a, b, d in ((3.0, -8.4, -9.8, .06), (4.2, -7.8, -9.9, .1), (7.0, -9.0, -10.3, .05))]), 'TLT'); x = s * 8.4
        put(loft([[(x + math.cos(a) * r, y, .3 + math.sin(a) * r * 1.35) for a in [math.tau * (i + .5) / 10 for i in range(10)]] for y, r in ((1.9, .55), (2.6, .85), (5.2, .95), (6.6, .8), (7.3, .45))]), 'TLT', ang=50); rod((x, 1.86, .3), (x, 2.0, .3), .5, 'ENG', 10); rod((x, 7.2, .3), (x, 7.9, .3), .3, 'DRK', 8, .16, cap=True)
        for k in range(3): a = math.tau * k / 3 + s * .5; M = Matrix.Translation((x, 7.55, .3)) @ Matrix.Rotation(a, 4, 'Y'); gb(M, (2.9, .05, 0), (5.4, .07, .5), 'DRK'); gb(M, (5.4, .05, 0), (.5, .08, .52), 'YEL')
        gb(I4, (s * 1.9, 1.5, -.6), (.8, 1.1, 4), 'TLT', taper=.8); rod((s * 1.9, .4, -1.4), (s * 2.3, .4, -1.4), .42, 'BLK', 9, cap=True); [glow_(s) for _ in ()]
    rod((0, 1.0, 6), (0, .4, 6), .1, 'STL', 5); [rod((s * .1, .36, 6), (s * .34, .36, 6), .36, 'BLK', 8, cap=True) for s in (1, -1)]; rod((0, 2.0, 8.4), (0, 2.0, 10.4), .06, 'DRK', 4); CUR[0] = 'body'
def radar():
    """对空搜索天线：弯曲的条栅面，绕 y 转"""
    CUR[0] = 'radar'; W = 6.4; N = 12; p = lambda t, y: V((W * t, y, 1.0 * (1 - t * t) * -1 + .6))
    for y in np.linspace(-.2, 3.6, 7): [rod(p(-1 + 2 * i / 6, y), p(-1 + 2 * (i + 1) / 6, y), .09, 'ISL', 4) for i in range(6)]
    for i in range(N + 1): t = -1 + 2 * i / N; rod(p(t, -.2), p(t, 3.6), .06, 'ISL', 3)
    for s in (1, -1): rod((0, .4, .5), p(s * .62, 1.7), .15, 'DRK', 5); rod((0, .2, 0), p(s * .5, -.1), .15, 'DRK', 5)
    rod((0, .5, 0), (0, 1.4, 3.0), .12, 'DRK', 5); gb(Matrix.Translation((0, 1.5, 3.0)), (0, 0, 0), (2.2, .7, .5), 'DRK'); gb(I4, (0, .2, 0), (1.3, .8, 1.3), 'IS2'); CUR[0] = 'body'
def raft(): CUR[0] = 'raft'; put(lathe([(0, -1.15), (.5, -1.1), (.68, -.85), (.68, .85), (.5, 1.1), (0, 1.15)], 7, (0, 0, 0), (0, 0, 1)), 'RAF', ang=56); rod((0, 0, -.1), (0, 0, .1), .73, 'DRK', 7); CUR[0] = 'body'
# ———————————————— 远景用：把重复件换成几笔 ————————————————
def lows():
    for x, y, z, yaw, s, _ in INST['turret']: M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Y') @ Matrix.Scale(s, 4); gb(M, (0, 2.8, -.4), (8, 4.6, 8.4), 'ISL', (2,), g='lo', taper=.96); [gb(M, (k * 1.25, 3.6, 9.5), (.9, .9, 12), 'DRK', (4,), g='lo') for k in (1, -1)]
    for x, y, z, yaw, s, _ in INST['crane']: M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Y') @ Matrix.Scale(s, 4); gb(M, (0, 3, 0), (5, 6, 5), 'ORG', g='lo'); gb(M, (0, 8, -2.6), (6, 4, 7), 'ORG', g='lo'); rod(M @ V((-.6, 7, 2)), M @ V((-.6, 26, 27)), 1.0, 'ORG', 4, .6, g='lo'); rod(M @ V((-.6, 6, -3)), M @ V((-.6, 17.5, -4)), .6, 'ORG', 4, g='lo')
    for x, y, z, yaw, s, _ in INST['jet']: M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Y'); gb(M, (0, 2.5, 0), (3.4, 1.7, 17), 'JET', g='lo'); gb(M, (0, 2.8, -2.6), (11, .3, 4), 'JET', g='lo'); [gb(M, (k * 2, 5, -6.6), (.3, 4, 2.6), 'JET', g='lo') for k in (1, -1)]
    for x, y, z, yaw, s, _ in INST['tilt']: M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Y'); gb(M, (0, 2.5, 0), (3.2, 3.2, 16), 'TLT', g='lo'); gb(M, (0, 4.6, .3), (17, .6, 2.6), 'TLT', g='lo'); [gb(M, (k * 8.4, 4.8, .3), (1.8, 5, 2.4), 'TLT', g='lo') for k in (1, -1)]
    for s in (1, -1):
        for y, L in ((54.4, 13), (61, 9)): rod((5 + s, y, -44.4), (5 + s * L, y + .5, -44.4), .6, 'ISL', 4, g='lo')
    rod((5, 34, -63), (5, 49, -62), 1.4, 'ISL', 4, .8, g='lo'); gb(I4, (5, 49.8, -38), (12, 3.6, .6), 'ISL', g='lo')
    for i in range(len(DECK)):       # 甲板边走道
        a, b = V((DECK[i][0], -3.2, DECK[i][1])), V((DECK[(i + 1) % len(DECK)][0], -3.2, DECK[(i + 1) % len(DECK)][1])); u = (b - a).normalized(); o = V((-u.z, 0, u.x)); (a.z != 166 or b.z != 166) and a.z != 62 and gb(Matrix.Translation((a + b) / 2) @ Matrix((u, UP, o)).transposed().to_4x4(), (0, 0, 1.3), ((b - a).length, 3, 2.6), 'IS2', (4,), g='lo')

hulls(); deck(); flare(); sponsons(); edges(); well(); island(); catapults(); stern(); belly(); clutter(); turret(); crane(); jet(); tilt(); radar(); raft(); lows()
MESH = {}
for k, g in GR.items(): MESH[k] = [np.concatenate(g.P), np.concatenate(g.N), np.concatenate(g.C), np.concatenate(g.B)]; print(k, 'tris', len(MESH[k][0]), 'big', int(MESH[k][3].sum()))
print('glow', len(GLOW), 'rails', len(RAILS), {k: len(v) for k, v in INST.items()}, 'lamps', len(LAMPS), 'thr', len(THR), 't', round(time.time() - T0, 1))

# ———————————————— 烘焙 ————————————————
def mesh_obj(name, P, off=(0, 0, 0)):
    """三角形 → 网格（同位置顶点合并）；返回 (物体, 角点序不变)"""
    q = np.round(P.reshape(-1, 3) * 2000).astype(np.int64); uq, ix, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); me = bpy.data.meshes.new(name)
    v = P.reshape(-1, 3)[ix] + np.array(off); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel()); n = len(P); me.loops.add(n * 3); me.loops.foreach_set('vertex_index', inv.astype(np.int32)); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32)); me.update(calc_edges=True)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); assert len(me.polygons) == n; return o
def place(kind):
    P, N, C, Bg = MESH[kind]; out = []
    for x, y, z, yaw, s, pitch in INST[kind]: M = np.array(Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Y') @ Matrix.Scale(s, 4)); out.append(P @ M[:3, :3].T + M[:3, 3])
    return np.concatenate(out)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; bakes = {}; uvb = None
if RES:
    sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = False; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', '2')); sc.cycles.diffuse_bounces = 1; sc.cycles.max_bounces = 2; sc.render.bake.margin = 6
    P, N, C, Bg = MESH['body']; big = mesh_obj('big', P[Bg]); small = mesh_obj('small', P[~Bg]); occ = [mesh_obj('occ', np.concatenate([place(k) for k in INST]))]; kinds = ['turret', 'crane', 'jet', 'tilt', 'raft', 'radar']; iso = {}
    for i, k in enumerate(kinds): iso[k] = mesh_obj(k, MESH[k][0], ((i + 2) * 2000, 0, 0)); (k in ('turret', 'crane', 'jet', 'tilt')) and mesh_obj('g', np.array([[[-60, 0, -60], [-60, 0, 60], [60, 0, 60]], [[-60, 0, -60], [60, 0, 60], [60, 0, -60]]], float), ((i + 2) * 2000, -.01, 0))
    iso['lo'] = mesh_obj('lo', MESH['lo'][0], (0, 0, 9000)); iso['small'] = small
    def nd(t, **k):
        q = NN.new(t)
        for a, b in k.items(): setattr(q, a, b)
        return q
    m = bpy.data.materials.new('bake'); m.use_nodes = True; NN = m.node_tree.nodes; NN.clear(); LK = m.node_tree.links.new; out = nd('ShaderNodeOutputMaterial')
    ao = nd('ShaderNodeAmbientOcclusion', samples=4); ao.inputs['Distance'].default_value = 26; ao2 = nd('ShaderNodeAmbientOcclusion', samples=4); ao2.inputs['Distance'].default_value = 3
    mu = nd('ShaderNodeMath', operation='MULTIPLY'); sq = nd('ShaderNodeMath', operation='POWER'); sq.inputs[1].default_value = .6; LK(ao2.outputs['AO'], sq.inputs[0]); LK(ao.outputs['AO'], mu.inputs[0]); LK(sq.outputs[0], mu.inputs[1])
    bv = nd('ShaderNodeBevel', samples=4); bv.inputs['Radius'].default_value = .35; ge = nd('ShaderNodeNewGeometry'); dt = nd('ShaderNodeVectorMath', operation='DOT_PRODUCT'); LK(bv.outputs[0], dt.inputs[0]); LK(ge.outputs['True Normal'], dt.inputs[1]); ed = nd('ShaderNodeMapRange'); ed.inputs['From Min'].default_value = .99; ed.inputs['From Max'].default_value = .8; LK(dt.outputs['Value'], ed.inputs['Value'])
    cb = nd('ShaderNodeCombineColor'); LK(mu.outputs[0], cb.inputs[0]); LK(ed.outputs[0], cb.inputs[1]); e = nd('ShaderNodeEmission'); LK(cb.outputs[0], e.inputs[0]); df = nd('ShaderNodeBsdfDiffuse'); df.inputs[0].default_value = (.6, .6, .6, 1); ti = nd('ShaderNodeTexImage'); NN.active = ti
    for o in bpy.data.objects: o.data.materials.append(m)
    for p, w, r in LAMPS: l = bpy.data.lights.new('l', 'POINT'); l.energy = w; l.shadow_soft_size = r; o = bpy.data.objects.new('l', l); o.location = p; sc.collection.objects.link(o)
    def sel(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    sel(big); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.0012, area_weight=.3, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); uvb = np.empty(len(big.data.loops) * 2, np.float32); big.data.uv_layers.active.data.foreach_get('uv', uvb); uvb = uvb.reshape(-1, 2); print('uv', round(time.time() - T0, 1), flush=True)
    img = bpy.data.images.new('mask', RES, RES, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; ti.image = img; res = {}; bk = sc.render.bake
    for o in iso.values(): o.data.color_attributes.new('bk', 'FLOAT_COLOR', 'CORNER')
    for ps in ('AO', 'LT'):
        LK((e if ps == 'AO' else df).outputs[0], out.inputs[0]); kw = dict(type='EMIT') if ps == 'AO' else dict(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
        if ps == 'LT': sc.cycles.samples = SPP
        sel(big); bk.target = 'IMAGE_TEXTURES'; bpy.ops.object.bake(**kw); a = np.empty(RES * RES * 4, np.float32); img.pixels.foreach_get(a); res[ps] = np.nan_to_num(a.reshape(RES, RES, 4)[::-1].copy()); print('bake', ps, round(time.time() - T0, 1), flush=True); bk.target = 'VERTEX_COLORS'
        for k, o in iso.items():
            if ps == 'LT' and k != 'small' and k != 'lo': continue
            sel(o); bpy.ops.object.bake(**kw); c = np.empty(len(o.data.loops) * 4, np.float32); o.data.color_attributes['bk'].data.foreach_get('color', c); bakes[k, ps] = np.nan_to_num(c.reshape(-1, 4)[:, 0]); print('  vtx', k, round(time.time() - T0, 1), flush=True)
    from scipy.ndimage import distance_transform_edt, median_filter, gaussian_filter
    from PIL import Image
    hole = res['AO'][..., 3] < .5; ix = distance_transform_edt(hole, return_distances=False, return_indices=True); f = lambda a: a[ix[0], ix[1]]; r = gaussian_filter(median_filter(f(res['AO'][..., 0]), 3), .6); g = gaussian_filter(f(res['AO'][..., 1]), .5); b = gaussian_filter(median_filter(f(res['LT'][..., 0]), 5), 1.2)
    print('light pct', np.percentile(b, [50, 90, 99, 99.9])); LS = 1.0; Image.fromarray((np.clip(np.stack([r, g, np.sqrt(np.clip(b / LS, 0, 1))], -1), 0, 1) * 255).astype(np.uint8)).save(OUT + 'carrier_mask.png'); np.save(OUT + 'lt.npy', b.astype(np.float16))
# ———————————————— 写出 ————————————————
buf = bytearray(); META = dict(palette=[[PAL[k][0], PAL[k][1], PAL[k][2], PAL[k][3]] for k in PN], glowCol=GC, geo={}, inst={})
def add(b):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(b); return o
def avg(P, N, v):
    """同一位置同一法线的角点取平均，去掉采样噪声也便于合并"""
    k = np.concatenate([np.round(P.reshape(-1, 3) * 200), np.round(N.reshape(-1, 3) * 8)], 1).astype(np.int64); _, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.reshape(-1); return (np.bincount(inv, v) / np.maximum(np.bincount(inv), 1))[inv]
for k in MESH:
    P, N, C, Bg = MESH[k]; n = len(P); uv = np.zeros((n * 3, 2)); A = np.ones(n * 3); L = np.zeros(n * 3); isb = np.repeat(Bg, 3) & (k == 'body')
    if RES and k == 'body': uv[isb] = uvb; A[~isb] = avg(P[~Bg], N[~Bg], bakes['small', 'AO']); L[~isb] = avg(P[~Bg], N[~Bg], bakes['small', 'LT'])
    elif RES: A = avg(P, N, bakes[k, 'AO']); L = avg(P, N, bakes[k, 'LT']) if (k, 'LT') in bakes else L
    A = np.where(isb, A, .30 + .70 * np.clip(A, 0, 1) ** .7)      # 小零件的顶点常埋在别的面里，提亮一点，免得整件发黑
    p = P.reshape(-1, 3); SC = float(np.abs(p).max() * 1.0005); key = np.concatenate([np.round(p / SC * 32767), np.round(np.clip(N.reshape(-1, 3), -1, 1) * 127), np.round(np.clip(uv, 0, 1) * 65535), np.repeat(C, 3)[:, None], np.round(np.clip(A, 0, 1) * 255)[:, None], np.round(np.sqrt(np.clip(L, 0, 1)) * 255)[:, None], (~isb)[:, None]], 1).astype(np.int64)
    uq, inv = np.unique(key[:, ::-1], axis=0, return_inverse=True); uq = uq[:, ::-1]; inv = inv.reshape(-1); nb = int((uq[:, 11] == 0).sum()) if k == 'body' else 0      # 用贴图的顶点排在前面，只有它们存 uv
    used, first = np.unique(inv, return_index=True); T = inv.reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; i32 = len(uq) > 65535
    META['geo'][k] = dict(nv=len(uq), ni=int(T.size), nb=nb, sc=SC, i32=i32, pos=add(uq[:, :3].astype('<i2').tobytes()), nor=add(uq[:, 3:6].astype('i1').tobytes()), uv=add(uq[:nb, 6:8].astype('<u2').tobytes()), dat=add(uq[:, 8:11].astype('u1').tobytes()), idx=add(T.astype('<u4' if i32 else '<u2').tobytes())); print(k, 'verts', len(uq), 'nb', nb, 'tris', len(T), 'bytes', len(buf))
GLOW.sort(key=lambda g: 0 if g[11] in (2, 4) else 1 if g[11] == 1 or g[10] in (CYAN, WHITE, SODIUM) else 2 if g[10] != OFF else 3)
META['inst']['glow'] = [len(GLOW), add(np.array(GLOW, '<f4').tobytes())]; META['inst']['rail'] = [len(RAILS), add(np.array(RAILS, '<f4').tobytes())]
for k in INST: META['inst'][k] = [[round(v, 3) for v in q[:5]] for q in INST[k]] if k != 'raft' else [len(INST[k]), add(np.array([q[:4] for q in INST[k]], '<f4').tobytes())]
r2 = lambda q: [round(float(v), 2) for v in q]
META['thr'] = [r2(t) for t in THR]; META['radar'] = [r2(t) for t in RADAR]; META['cat'] = dict(x=CAT, z=[CZ0, CZ1]); META['well'] = [WX0, WX1, WZ0, WZ1]; META['deck'] = DECK
BX = lambda c, h, e=(0, 0, 0): dict(c=r2(c), h=r2(h), e=[round(v, 4) for v in e])
boxes = [BX((-51, -1.5, 63), (25, 1.7, 103)), BX((-51, -1.5, -99), (25, 1.7, 59)), BX((-4, -1.5, -82), (22, 1.7, 76)), BX((41, -1.5, 64), (23, 1.7, 102)), BX((52.5, -1.5, -98), (34.5, 1.7, 60)), BX((74.5, -1.5, 5), (12.5, 1.7, 43)), BX((-4, -1.4, 57), (22, 1.6, 4.4)),      # 甲板 7
         BX((XS, -20, -20), (18.6, 17.6, 130)), BX((XP, -20, -20), (18.6, 17.6, 130)), BX((XS, -14, 131), (9.5, 11.5, 21)), BX((XP, -14, 131), (9.5, 11.5, 21)), BX((70, -8.5, -26), (13.5, 6, 118)),      # 舰体 5
         BX((-4, -19, -110), (24, 16, 48)), BX((-4, -31.5, 4), (24, 4.2, 66)), BX((XS, -20, -160), (14.5, 14.5, 17)), BX((XP, -20, -160), (14.5, 14.5, 17)), BX((-4, -18, -160), (19.5, 9.5, 9.5)),      # 机库段、发动机 5
         BX((5, 8.2, -45.5), (14.6, 8.4, 27.5)), BX((5, 25, -44), (13, 8.6, 18)), BX((5, 50, -44), (2.6, 17, 3)), BX((5, 5.8, -14), (6, 5.8, 7)), BX((-17.5, 3.8, -28), (5.4, 3.8, 5.4)), BX((29.5, 4, -34), (6, 4, 6)), BX((28.6, 7, -52), (6, 7, 6)),      # 舰岛、炮塔 7
         BX((-29.4, 8.8, 23.8), (1.5, 9.6, 27.6), (0, 0, math.radians(28))), BX((22.2, 5.9, 23.8), (1.5, 7.2, 27.6), (0, 0, -math.radians(45))),      # 立起的井口门 2
         *[BX((xc + s * 20.6, 13, 65), (3.2, 13.2, 4.6)) for xc in (XS, XP) for s in (-1, 1)], *[BX((x, 3.2, 51.4), (18.6, .7, 4.9), (math.radians(38), 0, 0)) for x in (XS, XP)]]      # 夹持塔 4、折流板 2
META['boxes'] = boxes
META['anchors'] = dict(cat=[dict(start=[x, .3, CZ0 + 3], end=[x, 1.4, 173]) for x in CAT], hangar=[-4, -26.8, 30], bridge=[5, 29.5, -26], guns=[r2(q[:3]) for q in INST['turret']], landing=[58, 0, -60])
open(OUT + 'carrier.bin', 'wb').write(buf); json.dump(META, open(OUT + 'carrier.json', 'w'), separators=(',', ':')); print('bin', len(buf), 'json', os.path.getsize(OUT + 'carrier.json'), 't', round(time.time() - T0, 1))
