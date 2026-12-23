"""离线烘焙展厅灯光（Blender Cycles）。烘完再跑 clean.py。改过展厅的几何就要重烘。
dump.json 的来历：把 room.html.txt 临时改名为 room.html，用浏览器打开 tools/room.html?wait=1，执行 dumpRoom("展厅名")，把返回的对象存成 json；用完改回来。
用法：python bake.py <dump.json> <画图文件夹> <输出文件夹> [采样数] [缩放]
每个光照图像素、每个顶点都放一片朝向法线的小三角形，一次烘焙出所有点的漫反射亮度（E/π）。"""
import bpy, sys, json, base64, os, math, time
import numpy as np
src, imgs, out = sys.argv[1:4]; SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 256; K = float(sys.argv[5]) if len(sys.argv) > 5 else 1
J = json.load(open(src)); rid = J["id"]; T0 = time.time()
arr = lambda s, t: np.frombuffer(base64.b64decode(s), t)
Z = lambda P: np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)  # three -> blender
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = "CYCLES"; cy = sc.cycles; cy.device = "CPU"; sc.render.threads_mode = "FIXED"; sc.render.threads = int(os.environ.get("BAKE_THREADS", 2))
cy.samples = SPP; cy.use_adaptive_sampling = False; cy.max_bounces = 7; cy.diffuse_bounces = 7; cy.glossy_bounces = 1; cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 3; cy.use_denoising = False
sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True; sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0
def mat(alb, art=None):
    g = sum(alb) / 3; alb = [g + (v - g) * .5 for v in alb]  # 弱化互相染色，接近相机白平衡后的样子
    m = bpy.data.materials.new("m"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new("ShaderNodeOutputMaterial"); d = nt.nodes.new("ShaderNodeBsdfDiffuse"); nt.links.new(d.outputs[0], o.inputs[0]); d.inputs[0].default_value = (*[min(.82, max(.02, v)) for v in alb], 1)
    f = f"{imgs}/{art}_s.webp"
    if art and os.path.exists(f): t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(f); nt.links.new(t.outputs[0], d.inputs[0])
    return m
def mesh(P, F, m, uv=None):
    me = bpy.data.meshes.new("g"); me.vertices.add(len(P)); me.vertices.foreach_set("co", P.astype(np.float32).ravel()); n = len(F); me.loops.add(n * 3); me.loops.foreach_set("vertex_index", F.astype(np.int32).ravel()); me.polygons.add(n); me.polygons.foreach_set("loop_start", np.arange(0, n * 3, 3, dtype=np.int32)); me.polygons.foreach_set("loop_total", np.full(n, 3, np.int32))
    if uv is not None: l = me.uv_layers.new(name="u"); l.data.foreach_set("uv", uv[F.ravel()].astype(np.float32).ravel())
    me.update(); me.validate(); o = bpy.data.objects.new("g", me); o.data.materials.append(m); sc.collection.objects.link(o); return o
def nz(v): return v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
PP, PN, vinfo, idxs = [], [], [], []; nv = 0
for g in J["meshes"]:
    P, N, F = arr(g["p"], np.float32).reshape(-1, 3), arr(g["n"], np.float32).reshape(-1, 3), arr(g["i"], np.uint32).reshape(-1, 3).astype(np.int64)
    uv = arr(g["uv"], np.float32).reshape(-1, 2) if g["uv"] else None; g["name"] in ("label", "paper") or mesh(Z(P), F, mat(g["alb"], g["art"]), uv)
    if not g["v"]: continue
    c = P[F].mean(1); acc = np.zeros((len(P), 3)); cnt = np.zeros(len(P))
    for k in range(3): np.add.at(acc, F[:, k], c); np.add.at(cnt, F[:, k], 1)
    d = np.where(cnt[:, None] > 0, acc / np.maximum(cnt, 1)[:, None], P) - P; L = np.linalg.norm(d, axis=1, keepdims=True); d = d / np.maximum(L, 1e-6) * np.minimum(L * .2, .025)
    N = nz(N); PP.append(P + d + N * .004); PN.append(N); vinfo.append([nv, len(P)]); idxs.append((nv, F)); nv += len(P)
VP = np.concatenate(PP); VN = np.concatenate(PN)
# 光照图拼版
AW = 1024; patches = {}; gp = []; x = y = sh = 0
G = sorted(J["grids"], key=lambda g: 0 if g[7] else 1); sz = lambda g: (g[8], g[8]) if not g[7] else (min(1000, max(8, round(g[3] * (18 if g[0] == "floor" else 24) * K))), max(8, round(g[5] * (18 if g[0] == "floor" else 24) * K)))
G.sort(key=lambda g: -sz(g)[1])
for g in G:
    w, h = sz(g)
    if x + w + 4 > AW: x = 0; y += sh + 4; sh = 0
    patches[g[0]] = [x + 2, y + 2, w, h]; x += w + 4; sh = max(sh, h)
AH = y + sh + 4
gx = []; 
for g in G:
    n, o, u, Lx, v, Ly, nn = g[0], *g[1:7]; w, h = patches[n][2:]; o, u, v, nn = map(np.array, (o, u, v, nn)); jj, kk = np.mgrid[0:h, 0:w]; s = (kk + .5) / w * Lx; t = (jj + .5) / h * Ly
    p = o + u * s[..., None] + v * t[..., None] + nn * .004; gp.append((p.reshape(-1, 3), np.tile(nn, (w * h, 1)))); gx.append((patches[n][1] + jj) * AW + patches[n][0] + kk)
GP = np.concatenate([a for a, _ in gp]); GN = np.concatenate([b for _, b in gp]).astype(float); GX = np.concatenate([a.ravel() for a in gx])
P = np.concatenate([VP, GP]); N = np.concatenate([VN, GN]); n = len(P); W = 1024; H = (n + W - 1) // W
P, N = Z(P), nz(Z(N)); a = np.where(np.abs(N[:, 2:3]) < .9, [[0, 0, 1.]], [[1., 0, 0]]); T = nz(np.cross(a, N)); B = np.cross(N, T); e = .002
V = np.stack([P - T * e - B * e, P + T * 3 * e - B * e, P - T * e + B * 3 * e], 1).reshape(-1, 3); F = np.arange(n * 3).reshape(-1, 3)
i = np.arange(n); px, py = i % W, i // W; q = np.array([[0, 0], [2, 0], [0, 2.]]); 
pm = bpy.data.materials.new("p"); pm.use_nodes = True; nt = pm.node_tree; nt.nodes.clear(); no = nt.nodes.new("ShaderNodeOutputMaterial"); nd = nt.nodes.new("ShaderNodeBsdfDiffuse"); nd.inputs[0].default_value = (1, 1, 1, 1); nt.links.new(nd.outputs[0], no.inputs[0]); im = bpy.data.images.new("b", W, H, float_buffer=True, alpha=False); ti = nt.nodes.new("ShaderNodeTexImage"); ti.image = im; nt.nodes.active = ti
# 三角形盖住整个像素：左下角内收一点，避免压到邻居
uv = np.stack([(px[:, None] + q[None, :, 0] * .98 + .01) / W, (py[:, None] + q[None, :, 1] * .98 + .01) / H], -1).reshape(-1, 2)
q2 = q; ob = mesh(V, F, pm, uv); [setattr(ob, k, False) for k in ("visible_diffuse", "visible_glossy", "visible_transmission", "visible_volume_scatter", "visible_shadow")]
# 灯
def light(kind, d, P, col):
    l = bpy.data.lights.new("l", kind); l.energy = P; l.color = col; o = bpy.data.objects.new("l", l); sc.collection.objects.link(o); return l, o
from mathutils import Vector, Matrix
b = lambda v: Vector((v[0], -v[2], v[1]))
for d in J["defs"]:
    if d["k"] == "spot": l, o = light("SPOT", d, 4 * math.pi ** 2 * d["I"], d["c"]); l.spot_size = math.radians(min(178, d["deg"] * 2)); l.spot_blend = 1 if d["it"] else min(1, 1 - d["soft"] * .7); l.shadow_soft_size = .035 if d["it"] else .22; o.location = b(d["p"]); o.rotation_euler = (b(d["t"]) - b(d["p"])).to_track_quat("-Z", "Y").to_euler()
    elif d["k"] == "point": l, o = light("POINT", d, 4 * math.pi ** 2 * d["I"], d["c"]); l.shadow_soft_size = d["r"] * 1.15; o.location = b(d["p"])
    elif d["k"] == "area":
        A, Bv, Nn = b(d["a"]), b(d["b"]), b(d["n"]).normalized(); sx, sy = 2 * A.length, 2 * Bv.length; e = d["e"]; m = max(e) or 1; l, o = light("AREA", d, m * math.pi * sx * sy, [v / m for v in e]); l.shape = "RECTANGLE"; l.size, l.size_y = sx, sy; X = A.normalized(); Zv = -Nn; Y = Zv.cross(X); o.matrix_world = Matrix((X, Y, Zv)).transposed().to_4x4(); o.location = b(d["o"]) + Nn * .01
bpy.context.view_layer.objects.active = ob; ob.select_set(True); print(rid, "probes", n, "atlas", AW, AH, "build", round(time.time() - T0), flush=True)
sc.render.bake.use_selected_to_active = False; bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=0, use_clear=True)
R = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(R); R = R.reshape(-1, 4)[:n, :3]; print("bake", round(time.time() - T0), flush=True)
Vv = R[:nv].copy(); A = np.zeros((AH * AW, 3), np.float32); mask = np.zeros(AH * AW, bool); A[GX] = R[nv:]; mask[GX] = True; A = A.reshape(AH, AW, 3); mask = mask.reshape(AH, AW)
# 降噪：每块单独做双边滤波（保住画框的影子）
def den(I, it=2):
    for _ in range(it):
        Lg = np.log(I.mean(-1) + 1e-3); S = np.zeros_like(I); Wt = np.zeros(I.shape[:2]); 
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                yy = np.clip(np.arange(I.shape[0]) + dy, 0, I.shape[0] - 1); xx = np.clip(np.arange(I.shape[1]) + dx, 0, I.shape[1] - 1); w = np.exp(-(dx * dx + dy * dy) / 3.) * np.exp(-((Lg[yy][:, xx] - Lg) / .16) ** 2); S += I[yy][:, xx] * w[..., None]; Wt += w
        I = S / Wt[..., None]
    return I
from scipy.ndimage import median_filter
def fire(I):  # 去掉零星过亮或过暗的点
    M = median_filter(I, size=(5, 5, 1)); l, m = I.mean(-1), M.mean(-1) + 1e-4; bad = (l > m * 1.35) | (l < m * .7); J = I.copy(); J[bad] = M[bad]; return J
for k, (x, y, w, h) in patches.items():
    if k[0] != "p": A[y:y + h, x:x + w] = fire(A[y:y + h, x:x + w])
    A[y:y + h, x:x + w] = den(A[y:y + h, x:x + w], 1 if k[0] == "p" else 3)
    A[y - 2:y, x:x + w] = A[y, x:x + w]; A[y + h:y + h + 2, x:x + w] = A[y + h - 1, x:x + w]; A[y - 2:y + h + 2, x - 2:x] = A[y - 2:y + h + 2, x:x + 1]; A[y - 2:y + h + 2, x + w:x + w + 2] = A[y - 2:y + h + 2, x + w - 1:x + w]
# 顶点：埋在别的物体里的点取邻居的值，再轻轻平滑
key = np.round(VP * 500).astype(np.int64); med = np.median(Vv.mean(1)); 
for off, F in idxs:
    F = F + off
    for _ in range(4):
        L = Vv.mean(1); bad = L < med * .03
        if not bad[F].any(): break
        acc = np.zeros_like(Vv); c = np.zeros(nv)
        for p, q in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)): ok = ~bad[F[:, q]]; np.add.at(acc, F[ok, p], Vv[F[ok, q]]); np.add.at(c, F[ok, p], 1)
        fx = bad & (c > 0); Vv[fx] = acc[fx] / c[fx, None]
# 同一材质里位置近、朝向近的顶点互相平均，去掉采样噪点
from scipy.spatial import cKDTree
for off, F in idxs:
    c = next(b for a, b in vinfo if a == off); P_, N_, I_ = VP[off:off + c], VN[off:off + c], Vv[off:off + c]; Q = np.concatenate([P_, N_ * .5], 1); t = cKDTree(Q); dd, ii = t.query(Q, k=min(24, c), distance_upper_bound=.55, workers=2); ok = np.isfinite(dd); ii = np.where(ok, ii, 0)
    for _ in range(2): Lg = np.log(I_.mean(1) + 1e-3); w = np.where(ok, np.exp(-(dd / .28) ** 2) * np.exp(-((Lg[ii] - Lg[:, None]) / .3) ** 2), 0); I_ = (I_[ii] * w[..., None]).sum(1) / w.sum(1)[:, None]
    Vv[off:off + c] = I_
# 曝光：让墙面平均亮度落在指定值
wl = np.concatenate([A[y + h // 6:y + h * 5 // 6, x:x + w].reshape(-1, 3) for k, (x, y, w, h) in patches.items() if k[0] == "w"]); ex = J["expo"] / wl.mean(); A *= ex; Vv *= ex
amb = (wl.mean(0) * ex).tolist(); M = float(min(6, max(1.2, np.percentile(np.concatenate([A[mask], Vv]), 99.7)))); enc = lambda v: (np.clip(v / M, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)
from PIL import Image
Image.fromarray(enc(A)).save(f"{out}/{rid}_m.webp", lossless=True, quality=60); VW = 512; VH = (nv + VW - 1) // VW; I = np.zeros((VH * VW, 3), np.uint8); I[:nv] = enc(Vv); Image.fromarray(I.reshape(VH, VW, 3)).save(f"{out}/{rid}_v.webp", lossless=True, quality=100, method=6)
json.dump({"M": round(M, 4), "patches": patches, "verts": vinfo, "amb": [round(v, 4) for v in amb], "ex": round(float(ex), 4)}, open(f"{out}/{rid}.json", "w"), separators=(",", ":"))
print(rid, "expo x", round(float(ex), 3), "M", round(M, 2), "vmean", Vv.mean().round(3), "floor", [round(float(A[y:y+h, x:x+w].mean()), 3) for k, (x, y, w, h) in patches.items() if k == "floor"], "paint", np.round([A[y:y+h, x:x+w].mean() for k, (x, y, w, h) in patches.items() if k[0] == "p"][:12], 2).tolist(), "total", round(time.time() - T0), flush=True)
