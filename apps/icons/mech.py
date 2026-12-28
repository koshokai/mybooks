import sys; sys.path.insert(0, __file__.rsplit("/", 1)[0]); from load import *
RES, SPP, OUT = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; s = start(RES, SPP); random.seed(11); s.world.node_tree.nodes["Background"].inputs[0].default_value = (.05, .08, .13, 1); s.world.node_tree.nodes["Background"].inputs[1].default_value = .8
n = "xye"; m, P, U, B, S, I, No = load(n); names = [b[0] for b in m["bones"]]; P = P.copy(); hd = B == names.index("head")
bad = np.isin(B, [names.index(q) for q in ("rifle", "blade")]); I = I[~bad[I].any(1)]
pod = (P[:, 0] < -1.6) & (P[:, 1] > 17.4) & ~bad; print("pod", P[pod].min(0), P[pod].max(0)); print("head", P[hd].min(0), P[hd].max(0))
def turn(q, yaw, pit, c):
    q = q - c; a = math.radians(pit); y, z = q[:, 1] * math.cos(a) - q[:, 2] * math.sin(a), q[:, 1] * math.sin(a) + q[:, 2] * math.cos(a); a = math.radians(yaw); return np.c_[q[:, 0] * math.cos(a) + z * math.sin(a), y, -q[:, 0] * math.sin(a) + z * math.cos(a)] + c
M = bpy.data.materials.new("armor"); M.use_nodes = True; nt = M.node_tree; bs = nt.nodes["Principled BSDF"]; N = nt.nodes.new; Lk = nt.links.new
def img(f, raw): i = bpy.data.images.load(A + n + f); i.colorspace_settings.name = "Non-Color" if raw else "sRGB"; t = N("ShaderNodeTexImage"); t.image = i; t.interpolation = "Cubic"; return t.outputs[0]
def rng(x, a, b, c, d): r = N("ShaderNodeMapRange"); r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[3].default_value, r.inputs[4].default_value = a, b, c, d; Lk(x, r.inputs[0]); return r.outputs[0]
mk = N("ShaderNodeSeparateColor"); Lk(img("_m.webp", 1), mk.inputs[0]); ca = img("_a.webp", 0); mx = N("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1; Lk(ca, mx.inputs[6]); g = N("ShaderNodeCombineColor"); q = rng(mk.outputs[0], .1, .92, .18, 1.12); [Lk(q, g.inputs[k]) for k in range(3)]; Lk(g.outputs[0], mx.inputs[7]); Lk(mx.outputs[2], bs.inputs["Base Color"])
bs.inputs["Metallic"].default_value = .55; Lk(rng(mk.outputs[1], 0, 1, .10, .62), bs.inputs["Roughness"]); nn = N("ShaderNodeNormalMap"); nn.inputs[0].default_value = 1.25; Lk(img("_n.webp", 1), nn.inputs[1]); Lk(nn.outputs[0], bs.inputs["Normal"]); bs.inputs["Coat Weight"].default_value = .25; bs.inputs["Emission Color"].default_value = (1, .20, .0, 1); pw = N("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 2; Lk(mk.outputs[2], pw.inputs[0]); Lk(rng(pw.outputs[0], 0, 1, 0, 8), bs.inputs["Emission Strength"])
def mk1(sg):
    keep = np.ones(len(P), bool) if sg > 0 else S > 0; F = I[keep[I].all(1)]; V = P * [sg, 1, 1]; V[hd] = turn(V[hd], HY, HP, np.array([0, 16.6, .1])); o = mesh("x", np.c_[V[:, 0], -V[:, 2], V[:, 1]], (F if sg > 0 else F[:, ::-1]).tolist(), M); uv = o.data.uv_layers.new(); L = np.array([l.vertex_index for l in o.data.loops]); uv.data.foreach_set("uv", U[L].astype(np.float32).ravel()); nr = No * [sg, 1, 1]; o.data.normals_split_custom_set_from_vertices([(a[0], -a[2], a[1]) if abs(a).sum() > .1 else (0, 0, 1) for a in nr])
HY, HP = 14, 9; mk1(1); mk1(-1)
# 导弹与尾焰
def emis(col, st, soft=0):
    m = bpy.data.materials.new("e"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (*col, 1); e.inputs[1].default_value = st; o = t.nodes.new("ShaderNodeOutputMaterial")
    if soft: tr = t.nodes.new("ShaderNodeBsdfTransparent"); lw = t.nodes.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .5; p = t.nodes.new("ShaderNodeMath"); p.operation = "POWER"; p.inputs[1].default_value = soft; t.links.new(lw.outputs[1], p.inputs[0]); mxx = t.nodes.new("ShaderNodeMixShader"); t.links.new(p.outputs[0], mxx.inputs[0]); t.links.new(e.outputs[0], mxx.inputs[1]); t.links.new(tr.outputs[0], mxx.inputs[2]); t.links.new(mxx.outputs[0], o.inputs[0])
    else: t.links.new(e.outputs[0], o.inputs[0])
    return m
red, gray, dark = mat("r", (.55, .02, .01), .25, .3, coat=1), mat("gr", (.55, .56, .55), .3, .7), mat("dk", (.03, .03, .035), .4, .8); hot, fl = emis((1, .55, .14), 9), emis((1, .16, .01), 4.5, .8); smk = mat("smk", (.30, .27, .26), .95)
def lathe(pts, o, q, m, seg=40):
    V = [o + q @ Vector((r * math.cos(a), r * math.sin(a), z)) for z, r in pts for a in np.linspace(0, 2 * math.pi, seg, endpoint=False)]; k = seg; return mesh("lt", V, [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(len(pts) - 1) for j in range(k)], m)
def missile(src, tip, bend, k=1):
    src, tip, bend = map(Vector, (src, tip, bend)); d = (tip - bend).normalized(); q = d.to_track_quat("Z", "Y"); r = .27 * k; Lh = 2.3 * k; t = tip - d * Lh
    lathe([(Lh, .0), (Lh - .08 * k, r * .3), (Lh - .30 * k, r * .72), (Lh - .62 * k, r)], t, q, red); lathe([(Lh - .62 * k, r), (Lh - .66 * k, r * 1.02), (.12, r), (0, r * .8)], t, q, gray); lathe([(Lh - .95 * k, r * 1.02), (Lh - 1.03 * k, r * 1.02)], t, q, dark); lathe([(.32 * k, r * 1.02), (.1, r * 1.03), (0, r * .8), (.05, 0)], t, q, dark)
    for a in range(4):
        w = a * math.pi / 2 + .5; e = Vector((math.cos(w), math.sin(w), 0)); f = Vector((-math.sin(w), math.cos(w), 0)) * .02; pr = [(r, .75 * k), (r * 2.3, .25 * k), (r * 2.3, -.02), (r, .05)]; V = [t + q @ (e * x + Vector((0, 0, z)) + f * sg) for sg in (1, -1) for x, z in pr]; mesh("fn", V, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3)], gray, False)
    lathe([(0, r * .55), (-.4 * k, r * .7), (-1.1 * k, r * .35), (-1.7 * k, 0)], t, q, hot); lathe([(0, r * .8), (-.6 * k, r * 1.35), (-1.8 * k, r * .8), (-3.0 * k, .02)], t, q, fl)
    l = bpy.data.lights.new("p", "POINT"); l.energy = 260 * k; l.color = (1, .45, .15); l.shadow_soft_size = .2; o = bpy.data.objects.new("p", l); o.location = t - d * .9; bpy.context.collection.objects.link(o)
    for i in range(26):
        f = i / 25; c = src * (1 - f) ** 2 + bend * 2 * f * (1 - f) + (t - d * 2.2 * k) * f * f; rr = (.42 - .22 * f) * k; w = Vector([random.uniform(-1, 1) for _ in range(3)]) * .13; o = ball(c + w, rr * random.uniform(.8, 1.25), smk, 20); tx = bpy.data.textures.get("cl") or bpy.data.textures.new("cl", "CLOUDS"); tx.noise_scale = .35; mm = o.modifiers.new("s", "SUBSURF"); mm.levels = mm.render_levels = 1; md = o.modifiers.new("d", "DISPLACE"); md.texture = tx; md.texture_coords = "GLOBAL"; md.strength = .3
CM = cam((4.6, -21, 14.2), (-.62, 0, 18.35), 110); CM.rotation_euler.rotate_axis("Z", math.radians(-7)); bpy.context.view_layer.update()
def at(u, v, d): w = 36 / 110 / 2; return CM.matrix_world @ Vector((u * w * d, v * w * d, -d))
px, pz = float(P[pod][:, 0].mean()), 18.7; fy = -float(P[pod][:, 2].max())
missile((px - .7, fy, pz + .4), at(-.74, .86, 17.0), (px - .7, fy - 2.6, pz + .7), .85)
missile((px + .1, fy, pz - .5), at(-.52, -.80, 11.0), (px - .1, fy - 4.4, pz - .55), .95)
# 背后的爆炸
nn_ = 420; V = []; C = []; cx, cz = 2.2, 19.5
for i in range(nn_):
    for j in range(nn_):
        x, z = (i / (nn_ - 1) * 2 - 1) * 26, 18 + (j / (nn_ - 1) * 2 - 1) * 26; V.append((x, 16, z)); dx, dz = x - cx, z - cz; w = noise.fractal(Vector((x * .16, z * .16, 4)), 1, 2, 7) ; d = math.hypot(dx, dz) * (1 + .55 * w); f = max(0, 1 - d / 13.5); h = f * (1 + .9 * noise.fractal(Vector((x * .35, z * .35, 9)), .9, 2, 6)); h = max(h, 0)
        c = np.array((2.4 * h ** 1.3, .50 * h ** 2 + .75 * h ** 4.5, .03 * h ** 2 + .22 * h ** 7)); sm = max(0, .5 + w) * .05; C.append(c + np.array((.012, .03, .05)) + sm * np.array((.45, .8, 1.1)))
bg = mesh("bg", V, [(i * nn_ + j, (i + 1) * nn_ + j, (i + 1) * nn_ + j + 1, i * nn_ + j + 1) for i in range(nn_ - 1) for j in range(nn_ - 1)], None, cols=np.array(C)); mb = emis((1, 1, 1), 1.15); vc = mb.node_tree.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "c"; mb.node_tree.links.new(vc.outputs[0], [q for q in mb.node_tree.nodes if q.type == "EMISSION"][0].inputs[0]); bg.data.materials.append(mb)
sp = emis((1, .26, .02), 7)
for i in range(75):
    a = random.random() * 2 * math.pi; r = 2 + 9 * random.random(); y = random.uniform(-9, 9); d = Vector((math.cos(a), random.uniform(-.5, .2), math.sin(a))).normalized(); L = .1 + .5 * random.random() ** 2; w = random.uniform(.012, .03); bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=8, ring_count=6, location=(cx + r * math.cos(a) - y * .1, y, cz + r * math.sin(a))); o = bpy.context.object; o.scale = (w, w, L); o.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); o.data.materials.append(sp)
area((12, 9, 23), (0, 0, 17), 6, 9500, (1, .42, .12)); area((-11, 7, 21), (0, 0, 17), 5, 5200, (.22, .62, 1)); area((3, -13, 27), (0, 0, 17), 4, 5200, (1, .95, .88)); area((9, -14, 11), (0, 0, 17), 6, 1100, (.6, .8, 1))
CM.data.dof.use_dof = True; CM.data.dof.focus_distance = 19.0; CM.data.dof.aperture_fstop = .9; s.render.filepath = OUT; bpy.ops.render.render(write_still=True)
