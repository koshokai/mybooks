"""把雕刻机体修成硬表面：python3 refine.py xluan2 输出目录 [贴图边长]
雕刻模型的毛病是甲片起皱、棱线发软、贴图糊。这里不换造型，只做四件事：
1 几何：双边法线滤波，把每块甲片压平、棱边收利；2 法线：平的甲片用同一个朝向，棱边处断开；
3 法线贴图重烘：丢掉原来的褶皱，只留板缝（从颜色贴图的细暗线里取）和沿棱边的一道圆角；4 颜色：去脏斑、板缝描细、棱边一线磨亮。"""
import sys, json, os, numpy as np, cv2
from scipy.spatial import cKDTree
import scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'lan') + '/'
name, out = sys.argv[1], sys.argv[2] + '/'; RES = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
OLD = os.environ.get('SRCDIR', SRC) + '/'
m = json.load(open(OLD + name + '.json')); b = open(OLD + name + '.bin', 'rb').read(); nv, o = m['nv'], m['off']; K = m['scale'] / 32767
P = np.frombuffer(b, np.int16, nv * 3, o['pos']).reshape(-1, 3) * K; N0 = np.frombuffer(b, np.int8, nv * 3, o['nor']).reshape(-1, 3) / 127.
UV = np.frombuffer(b, np.uint16, nv * 2, o['uv']).reshape(-1, 2) / 65535.; BO = np.frombuffer(b, np.uint8, nv, o['bone']); SD = np.frombuffer(b, np.uint8, nv, o['side'])
I = np.frombuffer(b, np.uint32 if m.get('idx32') else np.uint16, m['ni'], o['idx']).reshape(-1, 3).astype(int)
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
# ---- 焊点：同一根骨骼上、同一位置的点当成一个
key = np.round(np.c_[P / 0.004, BO * 1000.]).astype(np.int64); _, W = np.unique(key, axis=0, return_inverse=True); W = W.ravel(); nw = W.max() + 1
X = np.zeros((nw, 3)); cnt = np.bincount(W, minlength=nw); [np.add.at(X[:, k], W, P[:, k]) for k in range(3)]; X /= cnt[:, None]; X0 = X.copy()
F = W[I]; ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); nf = len(F)
def fn(X): c = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]); a = np.linalg.norm(c, axis=1); return c / np.maximum(a, 1e-12)[:, None], a / 2
n0, A = fn(X); flip = np.einsum('ij,ij->i', n0, nrm(N0[I].mean(1))) < 0  # 三角朝向和原法线不一致的先记着
# 邻面（共点）
VF = sp.csr_matrix((np.ones(ok.sum() * 3), (F[ok].ravel(), np.repeat(np.nonzero(ok)[0], 3))), shape=(nw, nf)); PR = (VF.T @ VF).tocoo(); q = PR.row != PR.col; fi, fj = PR.row[q], PR.col[q]
el = np.median(np.sqrt(A[ok])) * 1.6; C = X[F].mean(1); ws = np.exp(-((C[fi] - C[fj]) ** 2).sum(1) / (2 * (el * 1.5) ** 2)) * A[fj]
n = n0.copy()
for it in range(28):
    wr = np.exp(-((n[fi] - n[fj]) ** 2).sum(1) / (2 * 0.34 ** 2)); w = ws * wr; S = n * (A * 0.6)[:, None]; [np.add.at(S[:, k], fi, w * n[fj, k]) for k in range(3)]; n = nrm(S)
n[~ok] = n0[~ok]
lim = 0.10
for it in range(24):  # 顶点跟着新法线走
    C = X[F].mean(1); D = np.zeros_like(X); H = np.zeros(nw)
    for k in range(3):
        v = F[ok, k]; e = C[ok] - X[v]; d = np.einsum('ij,ij->i', n[ok], e); [np.add.at(D[:, j], v, A[ok] * d * n[ok, j]) for j in range(3)]; np.add.at(H, v, A[ok])
    X = X + D / np.maximum(H, 1e-9)[:, None]; d = X - X0; l = np.linalg.norm(d, axis=1, keepdims=True); X = X0 + d * np.minimum(1, lim / np.maximum(l, 1e-9))
n1, A1 = fn(X); bad = (np.einsum('ij,ij->i', n1, n0) < 0.2) | ~ok; n1[bad] = n[bad]
# ---- 分块：共边且夹角小的连成一片
E = np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]; ef = np.tile(np.arange(nf), 3); ek = np.sort(E, 1); ek = ek[:, 0] * nw + ek[:, 1]; s = np.argsort(ek, kind='stable'); same = ek[s][1:] == ek[s][:-1]; ea, eb, ev = ef[s][:-1][same], ef[s][1:][same], E[s][:-1][same]
cosd = np.einsum('ij,ij->i', n[ea], n[eb]); con = cosd > np.cos(np.radians(13)); _, R = connected_components(sp.coo_matrix((np.ones(con.sum()), (ea[con], eb[con])), shape=(nf, nf)), directed=False)
rA = np.bincount(R, A1); rN = np.stack([np.bincount(R, A1 * n1[:, k]) for k in range(3)], 1); rN = nrm(rN); dev = 1 - np.einsum('ij,ij->i', n1, rN[R]); rd = np.bincount(R, A1 * dev) / np.maximum(rA, 1e-9); flat = (rd < 0.010)  # 平均偏差约 8 度以内算平板
print(name, 'faces', nf, 'regions', R.max() + 1, 'flat area %.2f' % (rA[flat].sum() / rA.sum()), 'moved mean %.3f max %.3f' % (np.linalg.norm(X - X0, axis=1).mean(), np.linalg.norm(X - X0, axis=1).max()))
# ---- 角点法线：平板 = 整块一个朝向；曲面 = 同块内平滑（夹角 32 度以内）
cn = np.repeat(rN[R][:, None], 3, 1); VI = VF.indptr, VF.indices
for f in np.nonzero(~flat[R])[0]:
    for k in range(3):
        v = F[f, k]; g = VI[1][VI[0][v]:VI[0][v + 1]]; g = g[np.einsum('ij,j->i', n1[g], n1[f]) > 0.85]; cn[f, k] = n1[f] if not len(g) else (lambda t: t / max(1e-9, np.linalg.norm(t)))((n1[g] * A1[g, None]).sum(0))
cn[flip] *= -1
# ---- 重新拼顶点：位置、uv、法线都一样的合并
cp = X[F].reshape(-1, 3); cu = UV[I].reshape(-1, 2); cb = BO[I].ravel(); cs = SD[I].ravel(); cnn = cn.reshape(-1, 3)
qp = np.clip(np.round(cp / K), -32767, 32767).astype(np.int16); qn = np.clip(np.round(cnn * 127), -127, 127).astype(np.int8); qu = np.round(cu * 65535).astype(np.uint16)
rec = np.c_[qp.astype(int), qn.astype(int) + 200, qu.astype(int), cb, cs]; uq, first, inv = np.unique(rec, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); first = first[order]; idx = rank[inv]
NV = len(first); big = NV > 65535; buf = bytearray(); off = {}
def add(k, a, al=4):
    while len(buf) % al: buf.append(0)
    off[k] = len(buf); buf.extend(a.tobytes())
add('pos', qp[first]); add('nor', qn[first]); add('uv', qu[first]); add('bone', cb[first].astype(np.uint8)); add('side', cs[first].astype(np.uint8)); add('idx', idx.astype(np.uint32 if big else np.uint16))
m2 = dict(m); m2.update(nv=NV, off=off, idx32=bool(big)); open(out + name + '.bin', 'wb').write(buf); json.dump(m2, open(out + name + '.json', 'w'), separators=(',', ':')); print('verts', nv, '->', NV, 'bytes', len(buf))
# ================= 贴图 =================
a = cv2.imread(OLD + name + '_a.webp', cv2.IMREAD_COLOR); mk = cv2.imread(OLD + name + '_m.webp', cv2.IMREAD_COLOR)
up = cv2.resize(a, (RES, RES), interpolation=cv2.INTER_CUBIC); s0 = RES / a.shape[0]
# 每个像素落在哪个三角
tid = np.full((RES, RES), -1, np.int32); px = np.stack([UV[I][..., 0] * RES - .5, (1 - UV[I][..., 1]) * RES - .5], -1)
for f in np.argsort(-A1): cv2.fillConvexPoly(tid, np.round(px[f] * 256).astype(np.int32), int(f), lineType=8, shift=8)
yy, xx = np.nonzero(tid >= 0); T = tid[yy, xx]; t = px[T]; d0 = t[:, 1] - t[:, 0]; d1 = t[:, 2] - t[:, 0]; d2 = np.c_[xx, yy] - t[:, 0]; den = d0[:, 0] * d1[:, 1] - d1[:, 0] * d0[:, 1]; den = np.where(np.abs(den) < 1e-9, 1e-9, den)
bu = np.clip((d2[:, 0] * d1[:, 1] - d1[:, 0] * d2[:, 1]) / den, 0, 1); bv = np.clip((d0[:, 0] * d2[:, 1] - d2[:, 0] * d0[:, 1]) / den, 0, 1); q = np.maximum(1, bu + bv); bu /= q; bv /= q
XF = X[F]; pos = XF[T, 0] + (XF[T, 1] - XF[T, 0]) * bu[:, None] + (XF[T, 2] - XF[T, 0]) * bv[:, None]; NF = nrm(cn[T, 0] + (cn[T, 1] - cn[T, 0]) * bu[:, None] + (cn[T, 2] - cn[T, 0]) * bv[:, None])
# 细暗线 = 板缝（黑帽），按原图尺度取
g = cv2.cvtColor(cv2.bilateralFilter(up, 7, 18, 3), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; w = int(round(5 * s0)) | 1; bh = cv2.morphologyEx(g, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (w, w))) - g
line = np.clip((bh / (g + bh + .12) - 0.14) / 0.24, 0, 1); n_ = int(13 * s0) | 1; lk = np.zeros_like(line)
for an in range(0, 180, 15):  # 只留够长的直线，断断续续的碎点不算板缝
    ker = np.zeros((n_, n_), np.uint8); c_, s_ = np.cos(np.radians(an)) * n_ / 2, np.sin(np.radians(an)) * n_ / 2; cv2.line(ker, (int(n_ / 2 - c_), int(n_ / 2 - s_)), (int(n_ / 2 + c_), int(n_ / 2 + s_)), 1); th = cv2.dilate(line, np.ones((3, 3), np.uint8)); lk = np.maximum(lk, cv2.dilate(cv2.morphologyEx(th, cv2.MORPH_OPEN, ker), np.ones((3, 3), np.uint8)))
line = np.minimum(line * 1.25, lk); line = cv2.GaussianBlur(line, (0, 0), .7 * s0 / 2)
# 去斑：大块的明暗保住，小的脏点抹掉，板缝再画回去
base = up.copy()
for _ in range(3): base = cv2.bilateralFilter(base, 9, 30, 5 * s0 / 2)
base = cv2.medianBlur(base, int(5 * s0) | 1); edge = cv2.bilateralFilter(up, 9, 26, 3); diff = np.abs(edge.astype(int) - base).max(2); k = np.clip((diff - 60) / 44, 0, 1)[..., None]; base = base * (1 - k) + edge * k
# 棱边：在 3D 里量每个像素离最近棱线多远
cr = cosd < np.cos(np.radians(24)); ca, cbb, cv_ = ea[cr], eb[cr], ev[cr]; mid = lambda f: X[F[f]].mean(1); conv = np.einsum('ij,ij->i', n[ca], mid(cbb) - mid(ca)) < 0
L = np.linalg.norm(X[cv_[:, 0]] - X[cv_[:, 1]], axis=1); ns = np.clip(np.ceil(L / .025), 1, 200).astype(int); rep = np.repeat(np.arange(len(L)), ns); u = (np.arange(len(rep)) - np.repeat(np.cumsum(ns) - ns, ns) + .5) / ns[rep]; Q = X[cv_[rep, 0]] * (1 - u)[:, None] + X[cv_[rep, 1]] * u[:, None]
both = np.r_[Q, Q]; rg = np.r_[R[ca][rep], R[cbb][rep]]; cx = np.r_[conv[rep], conv[rep]]; tree = cKDTree(np.c_[both, rg * 50.]); WD = .085
dd, ii = tree.query(np.c_[pos, R[T] * 50.], distance_upper_bound=WD * 2.2, workers=3); hit = np.isfinite(dd); ii = np.where(hit, ii, 0); dd = np.where(hit, dd, 9.); cvx = cx[ii] & hit
# 目标法线 = 面法线 - 板缝高度的梯度 + 棱边圆角
e1, e2 = XF[:, 1] - XF[:, 0], XF[:, 2] - XF[:, 0]; u1, u2 = UV[I][:, 1] - UV[I][:, 0], UV[I][:, 2] - UV[I][:, 0]; fnn = nrm(np.cross(e1, e2)); dt = u1[:, 0] * u2[:, 1] - u2[:, 0] * u1[:, 1]; A2 = np.linalg.norm(np.cross(e1, e2), axis=1); sg = np.where(np.abs(dt) < 1e-14, 1e-14, dt)
pu = (e1 * u2[:, 1:2] - e2 * u1[:, 1:2]) / sg[:, None]; pv = (e2 * u1[:, 0:1] - e1 * u2[:, 0:1]) / sg[:, None]; gu = np.cross(pv, fnn); gv = np.cross(fnn, pu); dtm = np.einsum('ij,ij->i', pu, gu); dtm = np.where(np.abs(dtm) < 1e-12, 1e-12, dtm); gu /= dtm[:, None]; dtm = np.einsum('ij,ij->i', pv, gv); dtm = np.where(np.abs(dtm) < 1e-12, 1e-12, dtm); gv /= dtm[:, None]
hm = cv2.GaussianBlur(line, (0, 0), .8 * s0 / 2); hx = cv2.Sobel(hm, cv2.CV_32F, 1, 0, ksize=3) / 8 * RES; hy = -cv2.Sobel(hm, cv2.CV_32F, 0, 1, ksize=3) / 8 * RES
gr = gu[T] * hx[yy, xx][:, None] + gv[T] * hy[yy, xx][:, None]; depth = .030; gr = gr * depth; gl = np.linalg.norm(gr, axis=1, keepdims=True); gr *= np.minimum(1, .75 / np.maximum(gl, 1e-9))  # 沟的高度是负的，所以 N + 梯度
M = NF + gr; od = both[ii] - pos; od -= NF * np.einsum('ij,ij->i', od, NF)[:, None]; od = nrm(od); bk = np.clip(1 - dd / WD, 0, 1) * np.where(cvx, .62, -.25); M = nrm(M + od * (bk * hit)[:, None])
Tn = np.stack([gu[T], gv[T]], 1); mx = np.sqrt(np.maximum((Tn[:, 0] ** 2).sum(1), (Tn[:, 1] ** 2).sum(1))); tx, ty = Tn[:, 0] / np.maximum(mx, 1e-9)[:, None], Tn[:, 1] / np.maximum(mx, 1e-9)[:, None]
tx -= NF * np.einsum('ij,ij->i', tx, NF)[:, None]; ty -= NF * np.einsum('ij,ij->i', ty, NF)[:, None]; c = np.einsum('ij,ij->i', tx, ty); aa, bb = (tx * tx).sum(1), (ty * ty).sum(1); r1, r2 = np.einsum('ij,ij->i', M, tx), np.einsum('ij,ij->i', M, ty); de = np.maximum(aa * bb - c * c, 1e-5); mxn = (r1 * bb - r2 * c) / de; myn = (r2 * aa - r1 * c) / de; mz = np.einsum('ij,ij->i', M, NF)
v = nrm(np.c_[np.clip(mxn, -1, 1), np.clip(myn, -1, 1), np.maximum(mz, .25)])
nm = np.zeros((RES, RES, 3), np.float32); nm[..., 2] = 1; nm[yy, xx] = v
# 颜色：板缝描暗、凸棱磨亮、凹槽压暗
rs = np.random.default_rng(3); nz = cv2.resize(rs.random((RES // 12, RES // 12)).astype(np.float32), (RES, RES), interpolation=cv2.INTER_CUBIC); nz2 = cv2.resize(rs.random((RES // 3, RES // 3)).astype(np.float32), (RES, RES), interpolation=cv2.INTER_LINEAR)
col = base.astype(np.float32); col *= (1 - .62 * line)[..., None]; ew = np.zeros((RES, RES), np.float32); ec = ew.copy(); ew[yy, xx] = np.clip(1 - dd / .030, 0, 1) * cvx; ec[yy, xx] = np.clip(1 - dd / .07, 0, 1) * (hit & ~cvx)
wr = ew * np.clip((nz * .6 + nz2 * .7 - .42) * 2.4, 0, 1); col = col * (1 - .34 * wr[..., None]) + (np.minimum(col * 1.35 + 34, 226)) * .34 * wr[..., None]; col *= (1 - .30 * ec)[..., None]; col *= (1 + (nz - .5) * .05)[..., None]
# 遮蔽 / 粗糙 / 发光（BGR 读进来：2=R 遮蔽 1=G 粗糙 0=B 发光）
MR = RES // 2; mk2 = cv2.resize(mk, (RES, RES), interpolation=cv2.INTER_CUBIC).astype(np.float32); lo = cv2.bilateralFilter(mk2, 9, 40, 6); em = np.clip((lo[..., 0] / 255 - .30) / .34, 0, 1); em = em * em * (3 - 2 * em); lo[..., 0] = np.where(lo[..., 0] > 30, em * 255, lo[..., 0]); lo[..., 2] *= 1 - .4 * line; lo[..., 2] *= 1 - .35 * ec; lo[..., 1] = np.clip(lo[..., 1] + 40 * line - 26 * wr, 0, 255)
# 边缘往外补，免得缩小时渗进底色
hole = (tid < 0).astype(np.uint8); _, lab = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); src = np.zeros(lab.max() + 1, np.int64); z = np.nonzero(hole.ravel() == 0)[0]; src[lab.ravel()[z]] = z; fill = src[lab.ravel()]
pad = lambda im: im.reshape(RES * RES, -1)[fill].reshape(im.shape)
NR = RES * 3 // 4; nm = pad(nm); nmo = cv2.resize(nm, (NR, NR), interpolation=cv2.INTER_AREA); nmo /= np.maximum(np.linalg.norm(nmo, axis=2, keepdims=True), 1e-6)
cv2.imwrite(out + name + '_a.webp', np.clip(pad(col), 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86]); cv2.imwrite(out + name + '_n.webp', np.clip(nmo[..., ::-1] * 127.5 + 127.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88]); cv2.imwrite(out + name + '_m.webp', cv2.resize(np.clip(pad(lo), 0, 255), (MR, MR), interpolation=cv2.INTER_AREA).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
print({k: os.path.getsize(out + name + k) // 1024 for k in ('.bin', '_a.webp', '_n.webp', '_m.webp')})
