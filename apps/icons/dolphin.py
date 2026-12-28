import sys; sys.path.insert(0, __file__.rsplit("/", 1)[0]); from common import *
RES, SPP, OUT = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; s = start(RES, SPP); random.seed(4)
s.world.node_tree.nodes["Background"].inputs[0].default_value = (.35, .7, 1, 1); s.world.node_tree.nodes["Background"].inputs[1].default_value = .55
# —— 海豚：头在 s=0，尾在 s=1；脊线是一条从水面里冲出来的弧
T = np.array([[0,-.021,0,0,0,2],[.005,-.021,.0105,.0115,.014,2.2],[.018,-.02,.016,.0175,.021,2.3],[.04,-.018,.0185,.0205,.0245,2.2],[.062,-.016,.0205,.0225,.028,2.1],[.075,-.012,.029,.0245,.0335,2],[.1,-.003,.0475,.0335,.0445,2],[.15,.002,.063,.048,.0575,2],[.26,0,.078,.067,.07,2],[.37,0,.085,.077,.075,2],[.49,0,.081,.073,.069,2],[.63,.002,.063,.057,.049,2],[.77,.003,.042,.04,.029,2],[.89,.002,.028,.028,.015,2],[1,0,.015,.015,.007,2]])
def smooth_tab(t):
    from math import floor
    x = T[:, 0]; out = []
    for c in range(1, 6):
        y = T[:, c]; m = np.gradient(y, x); i = np.clip(np.searchsorted(x, t) - 1, 0, len(x) - 2); h = x[i + 1] - x[i]; u = (t - x[i]) / h
        out.append((2*u**3-3*u**2+1)*y[i] + (u**3-2*u**2+u)*h*m[i] + (-2*u**3+3*u**2)*y[i+1] + (u**3-u**2)*h*m[i+1])
    return out
L = 5.55; N = 300; START = Vector((-.80, 1.25, -1.85)); D0 = Vector((-.20, -.72, .72)).normalized(); D1 = Vector((.86, -.40, .30)).normalized()
P = [START.copy()]; D = []
for i in range(N + 1):
    f = i / N; f = f * f * (3 - 2 * f); d = D0.slerp(D1, f); D.append(d)
    if i: P.append(P[-1] + d * (L / N))
P = P[::-1]; D = D[::-1]; side = D0.cross(D1).normalized(); side = side if side.y < 0 else -side
def fr(t):  # t: 0 头 1 尾
    k = min(max(t, 0), 1) * N; i = min(int(k), N - 1); u = k - i; p = P[i].lerp(P[i + 1], u); d = D[i].lerp(D[i + 1], u).normalized(); up = side.cross(d).normalized(); up = up if up.dot(Vector((-.3, 0, 1))) > 0 else -up; return p, d, up
def put(x, y, z):  # 鱼坐标：x 向头（.5 是吻尖），y 上，z 侧
    t = (.5 - x) / .93; p, d, up = fr(t); q = math.radians(30); sd = side * math.cos(q) + up * math.sin(q); up = up * math.cos(q) - side * math.sin(q); return p + up * (y * L) + sd * (z * L) + (d * ((-t) * .93 * L) if t < 0 else d * 0)
nu, nv = 420, 160; V = []; C = []; tt = np.linspace(0, 1, nu) ** 1.25
yc, hu, hd, hw, ex = smooth_tab(tt); hu, hd, hw = [np.where(tt < .05, np.interp(tt, [0, .05], [v[0] + .0165 * a, np.interp(.05, tt, v)]) * np.sqrt(np.clip(1 - (1 - np.clip(tt / .034, 0, 1)) ** 2, 0, 1)), v) for v, a in ((hu, 1), (hd, 1), (hw, 1.25))]
lerp = lambda a, b, k: np.array(a) * (1 - k) + np.array(b) * k; ss = lambda a, b, x: float(np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1)))
TOP, MID, BEL = (.01, .09, .26), (.07, .36, .68), (.88, .94, .98)
for i in range(nu):
    for j in range(nv):
        a = j / nv * 2 * math.pi; c, q = math.cos(a), math.sin(a); h = hu[i] if q > 0 else hd[i]; y = yc[i] + q * max(h, 0); z = c * max(hw[i], 0); t = tt[i]
        # 嘴缝
        my = -.0215 + .006 * ss(.03, .135, t); g = math.exp(-((y - my) / .0019) ** 2) * (1 - ss(.122, .136, t)) * (1 if abs(c) > .15 or t < .02 else 0); z *= 1 - .07 * g
        V.append(put(.5 - t * .93, y, z)); v = q + .10 * math.sin(t * 9 + 1) + .04 * noise.noise(Vector((t * 20, q * 3, c * 3))); k = ss(-.42, -.08, v); k2 = ss(.15, .62, v + .25 * ss(.5, .2, abs(t - .42)))
        col = lerp(lerp(BEL, MID, k), TOP, k2); eyeb = ss(.05, .0, abs(y - (-.006 + (t - .13) * .1))) * 0; ed = math.hypot((t - .134) / 1.5, y + .0035); col = lerp(col, (.012, .05, .12), .8 * (1 - ss(.006, .017, ed)) * (1 if abs(c) > .4 else 0)); col = lerp(col, (.02, .06, .12), g * .9); C.append(col)
F = [(i * nv + j, i * nv + (j + 1) % nv, (i + 1) * nv + (j + 1) % nv, (i + 1) * nv + j) for i in range(nu - 1) for j in range(nv)]
skin = mat("skin", (1, 1, 1), .26, coat=.7, vc=True, sss=.04); mesh("body", V, F, skin, cols=np.array(C))
def blade(root, ax, h, prof, th, mirror=False, bow=0):
    pr = np.array(prof); ax = np.array(ax, float); ax /= np.linalg.norm(ax)
    for sg in ((1, -1) if mirror else (1,)):
        V = []; C = []; a, b = 50, 40
        nrm = np.cross(ax, (1, 0, 0)); nrm /= np.linalg.norm(nrm)
        for i in range(a):
            f = i / (a - 1); f = 1 - (1 - f) ** 1.6; le = np.interp(f, pr[:, 0], pr[:, 1]); te = np.interp(f, pr[:, 0], pr[:, 2])
            for j in range(b):
                g = j / b * 2 * math.pi; u = (1 - math.cos(g)) / 2; w = math.sin(g) * th * (1 - f * .8) * math.sqrt(max(u, 0) + .02) * (1 - u * .55); q = np.array(root) + ax * f * h + np.array([le + (te - le) * u, 0, 0]) + nrm * (w + bow * f * f); V.append(put(q[0], q[1], q[2] * sg)); C.append(lerp(TOP, MID, .55))
        F = [(i * b + j, i * b + (j + 1) % b, (i + 1) * b + (j + 1) % b, (i + 1) * b + j) for i in range(a - 1) for j in range(b)] + [tuple(range((a - 1) * b, a * b))]; o = mesh("fin", V, F, skin, cols=np.array(C)); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
falc = lambda c, sw, r: [[0,0,-c],[.12,-sw*.1,-c*.98],[.35,-sw*.34,-c*.9-sw*.05],[.6,-sw*.62,-c*.72-sw*.3],[.82,-sw*.86,-c*.44-sw*.68],[.95,-sw*.98,-c*.2-sw*.95-r],[1,-sw-r,-sw-r*1.5]]
blade((.085, .066, 0), (0, 1, 0), .1, falc(.14, .11, .012), .013)
blade((.275, -.036, .048), (-.1, -.62, .85), .16, [[0,0,-.066],[.2,-.008,-.08],[.5,-.034,-.094],[.8,-.076,-.108],[1,-.118,-.122]], .017, True, .012)
blade((-.385, .002, 0), (0, 0, 1), .13, [[0,.02,-.07],[.3,-.012,-.085],[.55,-.04,-.09],[.8,-.072,-.1],[1,-.105,-.108]], .008, True)
eye = mat("eye", (.004, .004, .006), .03, coat=1)
for sg in (1, -1): t = .134; w = float(np.interp(t, tt, hw)); e = ball(put(.5 - t * .93, -.0035, (w - .0035) * sg), .0072 * L, eye)
# —— 舷窗：白瓷圈 + 铜螺丝，里面是一面立着的水
CX, CZ = 0, 0
E0 = None
for i in range(N, -1, -1):
    if P[i].y < .12: E0 = P[i]; break
n = 900; V = []; C = []; W = 3.4
xs = np.linspace(-W, W, n); X, Z = np.meshgrid(xs, xs, indexing="ij"); dd = np.hypot(X - E0.x, Z - E0.z)
h = .06 * np.sin(dd * 9.5 - .6) * np.exp(-dd * .75) * np.clip(dd / .5, 0, 1); rg = np.random.default_rng(5)
warp = .35 * np.sin(X * 1.3 + 1.7 * np.sin(Z * .9)) + .25 * np.sin(Z * 1.9 + X * .7)
for k in range(46):
    a = rg.normal(.6, .75); f = 1.6 * 1.075 ** k; ph = rg.uniform(0, 6.28); h += .060 / f ** 1.12 * np.sin(f * (X * math.cos(a) + Z * math.sin(a)) + ph + 2.2 * warp * min(1, 2 / f) * 2)
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
k1 = sst(.2, 1.7, dd)[..., None]; k2 = sst(1.2, 3.9, np.hypot(X - E0.x * .5, Z - E0.z * .5 - .6))[..., None]; col = np.array((.05, .72, .80)) * (1 - k1) + np.array((.0, .24, .50)) * k1; col = col * (1 - k2) + np.array((.0, .045, .20)) * k2
crest = sst(.035, .14, h)[..., None]; col = col * (1 - .35 * crest) + np.array((.1, .75, .85)) * .35 * crest
fo = np.zeros_like(X)
for i in range(0, n, 3):
    for j in range(0, n, 3):
        if dd[i, j] < 2.4: q = noise.fractal(Vector((X[i, j] * 2.6, Z[i, j] * 2.6, 8)), .7, 2.1, 6); fo[i:i+3, j:j+3] = max(0, 1 - abs(q) * 5.5) * max(0, 1 - dd[i, j] / 1.9) ** 1.3
for _ in range(4): fo = (fo + np.roll(fo, 1, 0) + np.roll(fo, -1, 0) + np.roll(fo, 1, 1) + np.roll(fo, -1, 1)) / 5
fo = np.clip(fo * 1.5, 0, 1)[..., None] * .85; col = col * (1 - fo) + np.array((.93, .99, 1)) * fo; h += .02 * fo[..., 0]
V = np.stack([X, .12 - h, Z], -1).reshape(-1, 3); idx = np.arange(n * n).reshape(n, n); F = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
mesh("water", V.tolist(), F.tolist(), mat("wat", (1, 1, 1), .07, coat=1, vc=True), cols=col.reshape(-1, 3))
# 水花：一圈水冠 + 飞出来的水珠
dirs = D[N]; u1 = dirs.orthogonal().normalized(); u2 = dirs.cross(u1); wm = mat("drop", (.85, .97, 1), .03, trans=.9, ior=1.33, emit=(.4, .85, 1), es=.10); foam = mat("foam", (.95, .99, 1), .15, coat=1)
V = []; a, b = 180, 26
for i in range(a):
    g = i / a * 2 * math.pi; H = .34 + .30 * max(0, noise.noise(Vector((math.cos(g) * 2.2, math.sin(g) * 2.2, 1)))) + .34 * max(0, math.sin(g * 8.5 + 2 * math.sin(g * 2))) ** 3
    for j in range(b): f = j / (b - 1); r = .36 + .42 * f ** 1.5 + .03 * math.sin(g * 9) * f; y = .15 - H * math.sin(f * 1.75) ; V.append((E0.x + r * math.cos(g), y, E0.z + r * math.sin(g)))
o = mesh("crown", V, [(i * b + j, ((i + 1) % a) * b + j, ((i + 1) % a) * b + j + 1, i * b + j + 1) for i in range(a) for j in range(b - 1)], wm); m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = .035
for i in range(230):
    g = random.random() * 2 * math.pi; q = random.random(); r = .5 + 1.1 * q ** 1.3; y = -.1 - random.random() * (1.1 - .5 * q); rr = .012 + .075 * random.random() ** 3; ball((E0.x + r * math.cos(g), y, E0.z + r * math.sin(g) + .12), rr, wm if i % 7 else foam, 16)
area((-2.6, -6, 5), (0, 0, 0), 1.6, 1000, (1, .97, .9)); area((4.5, -3.5, -1.5), (0, 0, 0), 3, 170, (.4, .8, 1)); area((.5, -7, .5), (0, 0, 0), 5, 130, (1, 1, 1)); area((E0.x, .1, E0.z - .1), (E0.x, -2, E0.z + .6), .8, 25, (.4, .95, 1))
cam((.50, -8.2, .0), (.06, 0, -.06), 67); s.render.filepath = OUT; bpy.ops.render.render(write_still=True)
