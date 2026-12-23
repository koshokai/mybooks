"""烘焙后的清理：盖在线脚、门框、画框底座里面的取样点是黑的，用旁边的有效值补上；天花的低频光再抹匀一些。
用法：python clean.py <dump.json> <烘焙文件夹>"""
import sys, json, base64
import numpy as np
import bpy  # noqa: 先载入 bpy 才有 mathutils
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy.ndimage import distance_transform_edt, binary_dilation, gaussian_filter
from scipy.spatial import cKDTree
src, out = sys.argv[1:3]; J = json.load(open(src)); r = J["id"]; B = json.load(open(f"{out}/{r}.json"))
if B.get("clean"): sys.exit(f"{r} 已清理过")
arr = lambda s, t: np.frombuffer(base64.b64decode(s), t); M = B["M"]
dec = lambda f: (np.asarray(Image.open(f).convert("RGB"), np.float32) / 255) ** 2.2
enc = lambda v: (np.clip(v, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)
PV, PF, PP, PN, idx, ceil = [], [], [], [], [], []; n = nv = 0
for g in J["meshes"]:
    P, N, F = arr(g["p"], np.float32).reshape(-1, 3), arr(g["n"], np.float32).reshape(-1, 3), arr(g["i"], np.uint32).reshape(-1, 3).astype(np.int64)
    if g["name"] not in ("label", "paper"): PV.append(P); PF.append(F + n); n += len(P)
    if g["v"]: idx.append((nv, len(P), F)); PP.append(P); PN.append(N / np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))); nv += len(P)
T = BVHTree.FromPolygons(np.concatenate(PV).tolist(), np.concatenate(PF).tolist()); 
def buried(P, N, d):
    return np.array([T.ray_cast(Vector(p), Vector(q), d)[0] is not None for p, q in zip((P + N * .003).tolist(), N.tolist())])
A = dec(f"{out}/{r}_m.webp").copy(); tot = 0
for g in J["grids"]:
    if g[0][0] == "p" or g[7]: 
        if g[0][0] == "p": continue
    x, y, w, h = B["patches"][g[0]]; o, u, Lx, v, Ly, nn = g[1:7]; o, u, v, nn = (np.array(k, float) for k in (o, u, v, nn)); jj, kk = np.mgrid[0:h, 0:w]
    p = o + u * ((kk + .5) / w * Lx)[..., None] + v * ((jj + .5) / h * Ly)[..., None]; bad = buried(p.reshape(-1, 3), np.tile(nn, (w * h, 1)), .14).reshape(h, w)
    if not bad.any() or bad.all(): continue
    tot += bad.sum(); bad = binary_dilation(bad, iterations=1); 
    if bad.all(): continue
    ii = distance_transform_edt(bad, return_distances=False, return_indices=True); I = A[y:y + h, x:x + w]; I = I[ii[0], ii[1]]; A[y:y + h, x:x + w] = I
    A[y - 2:y, x:x + w] = I[:1]; A[y + h:y + h + 2, x:x + w] = I[-1:]; A[y - 2:y + h + 2, x - 2:x] = A[y - 2:y + h + 2, x:x + 1]; A[y - 2:y + h + 2, x + w:x + w + 2] = A[y - 2:y + h + 2, x + w - 1:x + w]
for k, (x, y, w, h) in B["patches"].items():  # 轻轻抹一遍，去掉残余噪点和色块
    if k[0] == "p": continue
    I = A[y:y + h, x:x + w]; L = np.log(I + 2e-3); s = 2.2 if r.startswith("mine") else 1.1; S = np.exp(gaussian_filter(L, (s, s, 0), mode="nearest")) - 2e-3; g = S.mean(-1, keepdims=True); c = gaussian_filter(I, (5, 5, 0), mode="nearest"); I = np.maximum(0, g * c / np.maximum(1e-4, c.mean(-1, keepdims=True))); A[y:y + h, x:x + w] = I
    A[y - 2:y, x:x + w] = I[:1]; A[y + h:y + h + 2, x:x + w] = I[-1:]; A[y - 2:y + h + 2, x - 2:x] = A[y - 2:y + h + 2, x:x + 1]; A[y - 2:y + h + 2, x + w:x + w + 2] = A[y - 2:y + h + 2, x + w - 1:x + w]
VI = dec(f"{out}/{r}_v.webp"); sh = VI.shape; V = VI.reshape(-1, 3).copy(); vt = 0
for (off, c, F), P, N in zip(idx, PP, PN):
    bad = buried(P, N, .10); I = V[off:off + c]
    if bad.any() and not bad.all():
        ok = np.where(~bad)[0]; Q = np.concatenate([P, N * .3], 1); dd, k = cKDTree(Q[ok]).query(Q[bad]); near = dd < .9; b = np.where(bad)[0][near]; I[b] = I[ok[k[near]]]; vt += len(b)
    up = np.where((N[:, 1] < (-.01 if r in ("post", "hall") else -.12)) & (P[:, 1] > (4.45 if r in ("post", "hall") else 2.6)))[0]
    if len(up) > 30:
        Q = np.concatenate([P[up], N[up] * .5], 1); dd, k = cKDTree(Q).query(Q, k=min(64, len(up)), distance_upper_bound=1.3); ok = np.isfinite(dd); k = np.where(ok, k, 0); w = np.where(ok, np.exp(-(dd / .5) ** 2), 0); S = I[up]
        if r in ("post", "hall"):  # 穹顶脚：线脚和肋挡出的零星黑点，抬到附近的正常亮度
            for _ in range(2): l = S.mean(1); nb = np.where(ok & (dd < 1.25), l[k], np.nan); ref = np.nanpercentile(nb, 65, axis=1) * .95; S = S * np.maximum(1, ref / np.maximum(l, 1e-4))[:, None]
        for _ in range(3): S = (S[k] * w[..., None]).sum(1) / w.sum(1)[:, None]
        I[up] = S
    V[off:off + c] = I
Image.fromarray(enc(A)).save(f"{out}/{r}_m.webp", **({"lossless": True, "quality": 100} if r.startswith("mine") else {"quality": 98}), method=6); Image.fromarray(enc(V).reshape(sh)).save(f"{out}/{r}_v.webp", lossless=True, quality=100, method=6)
B["clean"] = 1; json.dump(B, open(f"{out}/{r}.json", "w"), separators=(",", ":")); print(r, "补光照图", int(tot), "补顶点", vt, "of", nv)
