"""启动大门与灯塔徽章（自制）：python gate.py 输出目录 door|ring|gear|core|lit [宽]
正交相机从 +Z 往下看，XY 就是画面。徽章各层透明底，页面里分层转动。"""
import bpy, sys, math, random
from math import cos, sin, tau, pi
out, what = sys.argv[1], sys.argv[2]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 0
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; random.seed(7)

def mat(name, col, metal=.85, rough=.42, emit=None, es=0, wear=.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Metallic"].default_value = metal
    if emit: b.inputs["Base Color"].default_value = (0, 0, 0, 1); b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = es; return m
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.35, 1.6, 1); L.new(tc.outputs["Object"], mp.inputs[0])
    big = N.new("ShaderNodeTexNoise"); big.inputs["Scale"].default_value = 1.1; big.inputs["Detail"].default_value = 9; big.inputs["Roughness"].default_value = .68; L.new(mp.outputs[0], big.inputs["Vector"])
    fine = N.new("ShaderNodeTexNoise"); fine.inputs["Scale"].default_value = 26; fine.inputs["Detail"].default_value = 5; L.new(tc.outputs["Object"], fine.inputs["Vector"])
    r = N.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = .36; r.color_ramp.elements[1].position = .66; k = 1 - wear * .62; r.color_ramp.elements[0].color = (*[c * k for c in col], 1); r.color_ramp.elements[1].color = (*col, 1); L.new(big.outputs[0], r.inputs[0])
    bev = N.new("ShaderNodeBevel"); bev.samples = 6; bev.inputs[0].default_value = .05; geo = N.new("ShaderNodeNewGeometry"); dot = N.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"; L.new(bev.outputs[0], dot.inputs[0]); L.new(geo.outputs["Normal"], dot.inputs[1])
    e = N.new("ShaderNodeMath"); e.operation = "SUBTRACT"; e.inputs[0].default_value = 1; L.new(dot.outputs["Value"], e.inputs[1]); e2 = N.new("ShaderNodeMath"); e2.operation = "MULTIPLY"; e2.use_clamp = True; L.new(e.outputs[0], e2.inputs[0]); s = N.new("ShaderNodeMath"); s.operation = "MULTIPLY"; s.inputs[1].default_value = 9 * wear; L.new(fine.outputs[0], s.inputs[0]); L.new(s.outputs[0], e2.inputs[1])
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"; L.new(e2.outputs[0], mix.inputs["Factor"]); L.new(r.outputs[0], mix.inputs["A"]); mix.inputs["B"].default_value = (.62, .66, .70, 1); L.new(mix.outputs["Result"], b.inputs["Base Color"])
    rr = N.new("ShaderNodeMapRange"); rr.inputs["To Min"].default_value = rough - .12; rr.inputs["To Max"].default_value = rough + .2; L.new(big.outputs[0], rr.inputs[0]); L.new(rr.outputs[0], b.inputs["Roughness"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .1; bp.inputs["Distance"].default_value = .02; L.new(fine.outputs[0], bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"]); return m

ST = mat("steel", (.115, .145, .185), .8, .44); DK = mat("dark", (.028, .036, .05), .7, .5); WH = mat("white", (.60, .65, .70), .25, .4, wear=.55); OR = mat("orange", (.75, .16, .02), .2, .42, wear=.6); MT = mat("bright", (.55, .60, .66), 1, .26, wear=.3)
CY = mat("cy", 0, emit=(.05, .50, 1.0), es=3.4); AM = mat("am", 0, emit=(1.0, .24, .03), es=3.2); HOT = mat("hot", 0, emit=(1.0, .56, .2), es=7); ICE = mat("ice", 0, emit=(.30, .78, 1.0), es=2.4)

def shape(polys, z0, z1, m, bev=.05, seg=3):
    """polys：外轮廓与孔（点列表）；z0..z1 拉伸，倒角"""
    c = bpy.data.curves.new("s", "CURVE"); c.dimensions = "2D"; c.fill_mode = "BOTH"
    for p in polys:
        s = c.splines.new("POLY"); s.points.add(len(p) - 1); s.use_cyclic_u = True
        for i, (x, y) in enumerate(p): s.points[i].co = (x, y, 0, 1)
    h = (z1 - z0) / 2; b = min(bev, h * .9); c.extrude = h - b; c.bevel_depth = b; c.bevel_resolution = seg; c.offset = -b
    o = bpy.data.objects.new("s", c); o.location.z = (z0 + z1) / 2; c.materials.append(m); sc.collection.objects.link(o); return o
circ = lambda r, n=128, x=0, y=0: [(x + r * cos(i * tau / n), y + r * sin(i * tau / n)) for i in range(n)]
def sector(r0, r1, a0, a1, n=20, ch=0): # ch：外角切角
    A = [a0 + (a1 - a0) * i / n for i in range(n + 1)]; o = [(r1 * cos(a), r1 * sin(a)) for a in A if not ch or (a - a0) * r1 >= ch and (a1 - a) * r1 >= ch]
    if ch: o = [((r1 - ch) * cos(a0), (r1 - ch) * sin(a0))] + o + [((r1 - ch) * cos(a1), (r1 - ch) * sin(a1))]
    return o + [(r0 * cos(a), r0 * sin(a)) for a in reversed(A)]
rect = lambda x0, y0, x1, y1, c=0: [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)] if c else [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def bolt(x, y, z, r=.09, m=MT): shape([[(x + r * cos(i * tau / 6 + .3), y + r * sin(i * tau / 6 + .3)) for i in range(6)]], z, z + r * .8, m, r * .2, 2)

def area(loc, tgt, size, power, col):
    l = bpy.data.lights.new("a", "AREA"); l.size = size; l.energy = power; l.color = col; o = bpy.data.objects.new("a", l); o.location = loc; sc.collection.objects.link(o)
    from mathutils import Vector; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

def door():
    shape([rect(-13, -7, 13, 7)], -1.6, -1.2, DK)
    for s in (-1, 1):
        f = lambda P: [(s * x, y) for x, y in (P if s > 0 else reversed(P))]
        # 中缝咬合边
        shape([f([(.06, -7), (1.35, -7), (1.35, -4.5), (1.9, -4), (1.9, 4), (1.35, 4.5), (1.35, 7), (.06, 7)])], -1.0, -.1, ST, .09)
        for y0, y1 in ((-6.9, -3.3), (-3.1, 3.1), (3.3, 6.9)):
            shape([f(rect(2.05, y0 + .05, 6.6, y1 - .05, .35))], -1.0, -.25 if abs(y0) > 3.2 or y0 > 0 else -.12, ST, .12)
            shape([f(rect(6.8, y0 + .05, 10.4, y1 - .05, .35))], -1.0, -.32, ST, .12)
            shape([f(rect(10.6, y0 + .05, 13, y1 - .05, .2))], -1.0, -.2, DK, .12)
        shape([f(rect(5.2, -2.5, 6.25, 2.5, .3))], -.2, .05, DK, .06)
        for i in range(9): shape([f(rect(5.38, -2.2 + i * .5, 6.07, -1.98 + i * .5))], 0, .12, MT, .04)
        # 横梁
        for y in (-3.2, 3.2):
            shape([f(rect(1.6, y - .32, 13, y + .32, .16))], -.4, .22, DK, .09)
            for i in range(12): bolt(s * (2.3 + i * .92), y, .2)
        # 斜撑
        for k in (-1, 1):
            a, b = (7.0, k * 3.7), (10.2, k * 6.6); dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy); nx, ny = -dy / L * .2, dx / L * .2
            P = [(a[0] - nx, a[1] - ny), (b[0] - nx, b[1] - ny), (b[0] + nx, b[1] + ny), (a[0] + nx, a[1] + ny)]; shape([f(P if True else P)], -.35, -.02, DK, .06); bolt(s * a[0], a[1], -.02, .16); bolt(s * b[0], b[1], -.02, .16)
        # 灯槽：中缝两侧青色，外侧橙色
        for y0, y1 in ((-6.6, -4.9), (4.9, 6.6)): shape([f(rect(.55, y0, .72, y1))], -.12, -.06, CY, .01)
        shape([f(rect(7.3, -2.35, 7.42, 2.35))], -.34, -.28, AM, .01); shape([f(rect(9.75, -2.35, 9.87, 2.35))], -.34, -.28, AM, .01)
        # 警示斜条
        for i in range(7): x = 2.35 + i * .58; shape([f([(x, -5.95), (x + .3, -5.95), (x + .68, -5.3), (x + .38, -5.3)])], -.27, -.222, OR, .008)
        for i in range(5): shape([f(rect(7.9, -1.6 + i * .7, 9.3, -1.25 + i * .7, .1))], -.4, -.24, DK, .05)

def ring():
    n = 6
    for i in range(n):
        a = i * tau / n; w = tau / n
        shape([sector(4.0, 4.9, a + .05, a + w - .05, 26, .22)], 0, .55, WH, .1)
        shape([sector(4.22, 4.62, a + .2, a + w - .2, 20)], .5, .62, ST, .05)
        shape([sector(4.38, 4.46, a + .27, a + w - .27, 20)], .6, .65, AM if i % 2 else CY, .01)
        shape([sector(3.85, 5.0, a - .085, a + .085, 4)], -.1, .4, DK, .06); shape([sector(4.5, 5.0, a - .05, a + .05, 3)], .3, .72, OR, .06)
        for k in (.12, w - .12): bolt(4.42 * cos(a + k), 4.42 * sin(a + k), .54, .09)
    shape([circ(4.05), circ(3.8)], -.1, .3, MT, .05)

def gear():
    shape([circ(3.72), circ(3.5)], 0, .3, ST, .05)
    for i in range(24):
        a = i * tau / 24; P = [(r * cos(a + t), r * sin(a + t)) for r, t in ((2.98, -.05), (3.56, .06), (3.56, .155), (2.98, .09))]; shape([P], 0, .34, MT if i % 2 else ST, .05)
    shape([circ(3.02), circ(2.86)], 0, .42, WH, .06)
    for i in range(3): a = i * tau / 3; shape([sector(3.54, 3.68, a, a + .8, 20)], .28, .36, CY, .01)

def core(lit):
    e = lambda off, on: on if lit else off
    shape([circ(2.8)], -.3, 0, DK, .05); shape([circ(2.8), circ(2.6)], -.1, .4, MT, .08)
    k = 2.45 / 29; T = lambda P: [((x - 32) * k, (32 - y) * k) for x, y in P]
    band = lambda f, g: f + g[::-1]
    shape([T([(28.4, 43), (30.6, 23), (33.4, 23), (35.6, 43)])], 0, .4, e(MT, ICE), .07) # 塔身
    shape([T([(28.2, 24.2), (35.8, 24.2), (35.8, 22.4), (28.2, 22.4)])], 0, .5, e(WH, ICE), .04)
    shape([circ(3.1 * k, 40, 0, 13.2 * k)], 0, .5, e(OR, HOT), .08) # 灯
    shape([T([(29.6, 15.6), (34.4, 15.6), (32, 11.6)])], 0, .5, e(MT, ICE), .04)
    for sg in (1, -1): shape([[(sg * (x), y) for x, y in (T([(36.8, 18.8), (54, 26.5), (56.6, 20), (54, 11.2)]))][:: sg]], 0, .16, e(ST, AM) if sg > 0 else e(DK, DK), .03)
    X = [i / 40 for i in range(41)]
    def wave(y, w, amp, th, ph): U = [(32 - w + 2 * w * t, y + amp * sin(t * tau * 1.5 + ph)) for t in X]; shape([T([(x, v + th) for x, v in U] + [(x, v - th) for x, v in reversed(U)])], 0, .3, e(MT, CY), .035)
    wave(44.6, 22.2, .9, .85, 0); wave(49, 18.6, .9, .8, 2); wave(53.2, 12.4, .8, .7, 4)

cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.location = (0, 0, 40); cam.data.type = "ORTHO"
{"door": door, "ring": ring, "gear": gear, "core": lambda: core(0), "lit": lambda: core(1)}[what]()
D = what == "door"; w, h = (W or 2200, (W or 2200) * 1000 // 2200) if D else (W or 720, W or 720); cam.data.ortho_scale = 24 if D else {"ring": 10.3, "gear": 7.6}.get(what, 5.75)
if D: area((-3, 9, 7), (0, 0, 0), 7, 1500, (.62, .82, 1)); area((14, -3, 5), (4, 0, 0), 5, 800, (1, .42, .15)); area((-15, -4, 5), (-5, 0, 0), 5, 700, (1, .42, .15)); area((0, -1, 12), (0, 0, 0), 5, 260, (.7, .9, 1))
else: area((-3, 8, 8), (0, 0, 0), 6, 1000, (.75, .88, 1)); area((6, -6, 6), (0, 0, 0), 5, 420, (1, .5, .22)); area((0, 0, 16), (0, 0, 0), 9, 520, (.8, .92, 1))
wd = bpy.data.worlds.new("w"); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes["Background"].inputs[0].default_value = (.10, .15, .22, 1); wd.node_tree.nodes["Background"].inputs[1].default_value = .5
r = sc.render; r.engine = "CYCLES"; sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.cycles.device = "CPU"; sc.cycles.max_bounces = 5; r.threads_mode = "FIXED"; r.threads = 2 if D else 1
r.resolution_x, r.resolution_y = w, h; r.film_transparent = not D; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; r.image_settings.color_mode = "RGB" if D else "RGBA"; r.filepath = f"{out}/{what}.png"; bpy.ops.render.render(write_still=True)
