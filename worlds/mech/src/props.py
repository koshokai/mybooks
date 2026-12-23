"""改身材：python props.py 原始目录 输出目录 → 按骨骼缩放 / 拉长，长腿、窄腰、小脸，不用重建模型。
每根骨骼一组 (宽, 高, 深) 倍率，绕骨骼原点缩放；子骨骼跟着父骨骼的新尺寸走；最后整体缩放并把脚底放回地面。
exporter.py 导出的是「原始身材」，放进 assets 前都要过一遍这里。"""
import sys, json
import numpy as np
BASE = {
  "hips": (.80, .96, .86), "spine": (.74, 1.12, .82), "chest": (.90, 1.0, .92), "neck": (.80, 1.25, .85), "head": (.93, 1.04, 1.0),
  "clav": (.90, 1.0, .9), "pauldron": (.84, .90, .88), "upperarm": (.80, 1.12, .84), "forearm": (.80, 1.14, .84), "hand": (.86, .95, .9), "f1": (.86, .95, .9), "f2": (.86, .95, .9), "shield": (.80, 1.10, .85),
  "skirtF": (.80, 1.08, .88), "skirtS": (.80, 1.12, .88), "skirtB": (.80, 1.08, .88),
  "thigh": (.82, 1.24, .88), "knee": (.80, 1.04, .90), "shin": (.76, 1.28, .84), "calf": (.80, 1.16, .84), "foot": (.74, .92, .94), "toe": (.74, .92, .98),
  "wing": (.92, 1.0, .92), "w1": (1.06, 1.06, 1.06), "w2": (1.06, 1.06, 1.06), "w3": (1.06, 1.06, 1.06),
}
UNIT = {
  "lan": {"_k": .925, "pauldron": (.76, .84, .84)},
  "ting": {"_k": .925, "chest": (.88, 1.0, .9), "thigh": (.80, 1.24, .84), "shin": (.80, 1.26, .84), "foot": (.80, .92, .92), "pauldron": (.88, .92, .9)},
  "sui": {"_k": .945, "chest": (.95, 1.0, .94), "spine": (.80, 1.10, .86), "hips": (.86, .96, .9), "pauldron": (.90, .90, .9), "upperarm": (.88, 1.10, .9), "forearm": (.88, 1.10, .9), "thigh": (.88, 1.22, .92), "knee": (.86, 1.02, .92), "shin": (.80, 1.24, .86), "calf": (.82, 1.14, .84), "foot": (.80, .92, .94), "toe": (.80, .92, .98), "head": (.96, 1.05, 1.0), "wing": (.94, 1, .94), "w1": (1, 1, 1), "w2": (1, 1, 1), "w3": (1, 1, 1)},
}
def run(n, src, dst):
    m = json.load(open(f"{src}/{n}.json")); b = bytearray(open(f"{src}/{n}.bin", "rb").read()); o = m["off"]; nv = m["nv"]; K = m["scale"] / 32767
    T = {**BASE, **UNIT.get(n, {})}; k = T["_k"]; names = [x[0] for x in m["bones"]]; par = {x[0]: x[1] for x in m["bones"]}; old = {x[0]: np.array(x[2], float) for x in m["bones"]}
    S = {q: np.array(T.get(q.split(".")[0], (1, 1, 1)), float) for q in names}; new = {}
    S["root"] = np.ones(3)
    for q in names:
        p = par[q]
        if q in ("rifle", "blade"): S[q] = np.ones(3); new[q] = old[q]; continue
        new[q] = old[q] if p is None else new[p] + S[p] * (old[q] - old[p])
    f = lambda q, P: new[q] + S[q] * (np.asarray(P, float) - old[q])
    pos = np.frombuffer(bytes(b[o["pos"]:o["pos"] + nv * 6]), np.int16).reshape(-1, 3) * K; nor = np.frombuffer(bytes(b[o["nor"]:o["nor"] + nv * 3]), np.int8).reshape(-1, 3) / 127.0
    bi = np.frombuffer(bytes(b[o["bone"]:o["bone"] + nv]), np.uint8); P = pos.copy(); N = nor.copy()
    for i, q in enumerate(names):
        w = bi == i
        if w.any() and q not in ("rifle", "blade"): P[w] = f(q, pos[w]); N[w] = nor[w] / S[q]
    body = ~np.isin(bi, [names.index("rifle"), names.index("blade")]); y0 = pos[body][:, 1].min(); y1 = P[body][:, 1].min(); fin = lambda q: (lambda v: np.array([v[0] * k, (v[1] - y1) * k + y0, v[2] * k]))
    G = lambda v: np.stack([v[..., 0] * k, (v[..., 1] - y1) * k + y0, v[..., 2] * k], -1); P[body] = G(P[body]); P[~body] *= k * 1.04
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    m["scale"] = float(np.abs(P).max()); q16 = np.round(P / m["scale"] * 32767).astype(np.int16); q8 = np.clip(np.round(N * 127), -127, 127).astype(np.int8)
    b[o["pos"]:o["pos"] + nv * 6] = q16.tobytes(); b[o["nor"]:o["nor"] + nv * 3] = q8.tobytes()
    for x in m["bones"]:
        if x[0] not in ("rifle", "blade", "root"): x[2] = [round(float(v), 4) for v in G(new[x[0]])]
    bn = lambda q: q[:-2] + ".L" if q.endswith(".R") else q
    for v in m["decal"]["v"]:
        q = v[8]
        if q in ("rifle", "blade"): v[0:3] = [c * k * 1.04 for c in v[0:3]]; continue
        s = -1 if q.endswith(".R") else 1; l = bn(q); r = G(f(l, [v[0] * s, v[1], v[2]])); v[0:3] = [round(float(r[0]) * s, 4), round(float(r[1]), 4), round(float(r[2]), 4)]
        t = np.array(v[3:6]) / S[l]; v[3:6] = [round(float(c), 4) for c in t / (np.linalg.norm(t) + 1e-9)]
    X = m.get("ext") or {}
    for z in X.get("noz", []): r = G(f(z[0] if z[0] in new else z[0] + ".L", z[1])); z[1] = [round(float(c), 3) for c in r]
    for t in [t for t in ("muzzle",) if t in X]: X[t] = [round(c * k * 1.04, 3) for c in X[t]]
    if "blade" in X: X["blade"] = [round(c * k * 1.04, 3) for c in X["blade"]]
    json.dump(m, open(f"{dst}/{n}.json", "w"), separators=(",", ":")); open(f"{dst}/{n}.bin", "wb").write(b)
    h = [round(float(v), 2) for v in (P[body & (bi == names.index("head"))][:, 1].max(), G(new["thigh.L"])[1], np.abs(P[body & (bi == names.index("pauldron.L"))][:, 0]).max() * 2)]
    print(n, "头顶 / 髋高 / 肩宽", h, "腿占比", round(h[1] / h[0], 3), "旧腿占比", round(float(old["thigh.L"][1] / pos[body & (bi == names.index("head"))][:, 1].max()), 3))
if __name__ == "__main__":
    for n in sys.argv[3:] or UNIT: run(n, sys.argv[1], sys.argv[2])
