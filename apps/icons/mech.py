# 机甲图标：把 mech_src.webp 的金属边框抹掉，补成连续星空，裁成 1024 方图。python3 mech.py 输出.png
import os, sys; H = os.path.dirname(os.path.abspath(__file__))
import numpy as np, cv2
S8 = cv2.imread(H + "/mech_src.webp"); S = S8.astype(np.float32); n = 1024; rs = np.random.default_rng(4); G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
def rr(x0, y0, x1, y1, r): m = np.zeros((n, n), np.uint8); cv2.rectangle(m, (x0 + r, y0), (x1 - r, y1), 255, -1); cv2.rectangle(m, (x0, y0 + r), (x1, y1 - r), 255, -1); [cv2.circle(m, (x, y), r, 255, -1) for x in (x0 + r, x1 - r) for y in (y0 + r, y1 - r)]; return m > 0
ring = rr(99, 98, 925, 926, 163) & ~rr(172, 171, 851, 851, 122)
pl = np.zeros((n, n), np.uint8); cv2.fillPoly(pl, [np.array([(10,405),(60,405),(192,470),(192,500),(150,562),(100,553),(10,470)])], 255); cv2.fillPoly(pl, [np.array([(150,655),(172,680),(172,770),(100,830),(0,850),(0,760),(60,690)])], 255); pl = pl > 0; ring0 = ring; ring = ring | pl
# 干净的边框：上半边没有遮挡，左右镜像补竖条，上下镜像补下半
F = S.copy(); F[415:512, 95:172] = np.median(S[398:414, 95:172], 0)[None]; F[415:512, 852:929] = np.median(S[398:414, 852:929], 0)[None]; F[512:] = F[:512][::-1]
E = np.clip(S - np.maximum(F, cv2.dilate(F, np.ones((3, 3)))) - 10, 0, 255); E = cv2.medianBlur(E.astype(np.uint8), 3).astype(np.float32)
# 只有这些地方有火光压在边框上
gl = np.zeros((n, n), np.uint8)
for p in ([(840,738),(930,765),(930,850),(840,815)], [(735,805),(895,862),(895,880),(850,868),(735,828)], [(598,862),(618,862),(634,912),(612,912)]): cv2.fillPoly(gl, [np.array(p)], 255)
E *= G(gl.astype(np.float32) / 255, 4)[:, :, None]; E[:] = 0
or_ = np.zeros((n, n), np.uint8); cv2.fillPoly(or_, [np.array([(830,868),(858,832),(872,838),(842,876)])], 255); E *= 1 - G(or_.astype(np.float32) / 255, 1.5)[:, :, None]
# 压在边框上的实体：机甲、舰艏
Pm = [[(137,532),(142,515),(162,499),(185,499),(185,570),(152,563),(142,538)], [(79,555),(100,558),(135,565),(150,562),(185,565),(185,640),(157,652),(140,648),(150,616),(140,606),(139,588),(110,578),(82,570)], [(157,652),(185,640),(185,745),(165,737),(142,721),(120,711),(115,692),(127,679),(148,661)], [(170,835),(240,835),(236,890),(222,924),(190,915),(162,898),(148,888),(152,872),(170,862)], [(370,850),(447,850),(448,905),(462,924),(373,924),(366,900)], [(845,433),(859,438),(893,453),(933,470),(958,487),(960,500),(924,518),(905,522),(901,531),(913,563),(902,569),(876,557),(845,546)]]
gc = np.full((n, n), cv2.GC_BGD, np.uint8); pf = np.zeros((n, n), np.uint8); [cv2.fillPoly(pf, [np.array(p)], 1) for p in Pm]; gc[cv2.dilate(pf, np.ones((7, 7))) > 0] = cv2.GC_PR_BGD; gc[pf > 0] = cv2.GC_PR_FGD; gc[cv2.erode(pf, np.ones((7, 7))) > 0] = cv2.GC_FGD
cv2.grabCut(S8, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK); fg = np.isin(gc, (1, 3)).astype(np.uint8); fg = cv2.morphologyEx(cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((5, 5))), cv2.MORPH_OPEN, np.ones((3, 3)))
[cv2.line(fg, a, b, 1, 2) for a, b in (((846, 549), (868, 562)), ((909, 546), (940, 563)))]
fa = G(fg.astype(np.float32), .8)[:, :, None]
# 星空底：低频从两侧扩散过来，再补颗粒和星星
body = np.zeros((n, n), np.uint8); cv2.fillPoly(body, [np.array([(60,400),(360,440),(420,560),(540,640),(520,800),(480,935),(130,935),(60,830)])], 1); cv2.fillPoly(body, [np.array([(200,330),(420,180),(720,330),(975,480),(975,580),(800,630),(500,520),(230,420)])], 1)
w = (~cv2.dilate(ring.astype(np.uint8), np.ones((29, 29))).astype(bool) & (body == 0)).astype(np.float32); lum = S.max(2); w *= lum < 130; lo = np.minimum(S, 110)
acc = np.zeros_like(S); ws = np.zeros((n, n), np.float32)
for sg in (7, 14, 30, 70, 150): f = G(w, sg); g = np.clip(f * 5, 0, 1) * (1 - ws); acc += G(lo * w[:, :, None], sg) / np.maximum(f, 1e-4)[:, :, None] * g[:, :, None]; ws += g
acc /= np.maximum(ws, 1e-4)[:, :, None]; t = np.zeros((n, n), np.float32); a = 1
for o in range(6): t += a * cv2.resize(rs.normal(0, 1, (8 * 2 ** o,) * 2).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC); a *= .6
acc *= (1 + .13 * t)[:, :, None]; st = np.zeros((n, n), np.float32)
for _ in range(900): x, y = rs.integers(0, n, 2); st[y, x] = rs.uniform(40, 255)
acc += (G(st, .6) * 1.7)[:, :, None] + rs.normal(0, 1.5, S.shape)
k = G(ring.astype(np.float32), 2.0)[:, :, None]; k = np.maximum(k, ring[:, :, None]); b2 = body.copy(); cv2.fillPoly(b2, [np.array([(360,600),(560,650),(700,780),(800,860),(850,860),(850,740),(560,700)])], 1); sx = G(cv2.dilate(ring0.astype(np.uint8), np.ones((31, 31))).astype(np.float32), 8) * (1 - np.clip(G(cv2.dilate(b2, np.ones((15, 15))).astype(np.float32), 5), 0, 1)); k = np.maximum(k, sx[:, :, None]); kb = np.zeros((n, n), np.float32); kb[735:905, 790:960] = 1; kb = G(kb, 5) * G(cv2.dilate(ring0.astype(np.uint8), np.ones((17, 17))).astype(np.float32), 9); k = np.maximum(k, kb[:, :, None]); kp = G(cv2.dilate(pl.astype(np.uint8), np.ones((21, 21))).astype(np.float32), 9); k = np.maximum(k, kp[:, :, None] * (1 - G(cv2.dilate(cv2.fillPoly(np.zeros((n, n), np.uint8), [np.array([(142,500),(165,497),(222,510),(268,497),(300,500),(420,560),(470,935),(130,935),(110,700),(130,560)])], 1), np.ones((3, 3))).astype(np.float32), 2)[:, :, None])); 
yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
(ax, ay), (bx, by), (cx, cy) = (399., 615.), (566., 685.), (689., 795.); D_ = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)); ox = ((ax*ax+ay*ay)*(by-cy)+(bx*bx+by*by)*(cy-ay)+(cx*cx+cy*cy)*(ay-by))/D_; oy = ((ax*ax+ay*ay)*(cx-bx)+(bx*bx+by*by)*(ax-cx)+(cx*cx+cy*cy)*(bx-ax))/D_; R_ = np.hypot(ax-ox, ay-oy); q = R_ - np.hypot(xx - ox, yy - oy)
ins = np.clip(q / 2 + .5, 0, 1)[:, :, None]; pc = np.array((40, 27, 15), np.float32) * (1 + .25 * t)[:, :, None] + (np.exp(-np.clip(q, 0, 999) / 16) * .75 + np.exp(-np.clip(q, 0, 999) / 60) * .3)[:, :, None] * np.array((150, 95, 45)); air = np.exp(-np.clip(-q, 0, 999) / 9)[:, :, None] * np.array((70, 38, 12)); pm_ = np.zeros((n, n), np.float32); pm_[835:, 235:] = 1; pm_ = G(pm_, 4)[:, :, None]; acc = acc * (1 - pm_) + (pc * ins + (acc + air) * (1 - ins)) * pm_
def plume(dst, tail, wk):
    o, e = np.array((268., 508.)), np.array((232., 445.)); d0, d1 = e - o, np.array(tail, float) - dst; L0, L1 = np.hypot(*d0), np.hypot(*d1); u0, u1 = d0 / L0, d1 / L1; v0, v1 = np.array((-u0[1], u0[0])), np.array((-u1[1], u1[0])); A = np.outer(u1, u0) * (L1 / L0) + np.outer(v1, v0) * wk; t0 = np.array(dst) - A @ o; M = np.float32(np.c_[A, t0])
    m = np.zeros((n, n), np.uint8); cv2.fillPoly(m, [np.array([(222,428),(240,430),(292,488),(276,499),(266,514),(262,530),(244,522)])], 255); P = np.clip(S - np.array((62, 34, 40)), 0, 255) * 1.12 * G(m.astype(np.float32) / 255, 2)[:, :, None]; return cv2.warpAffine(P, M, (n, n), flags=cv2.INTER_CUBIC)
for d_, t_, w_ in (((142, 526), (30, 432), 1.25), ((132, 690), (12, 812), 1.45)): p_ = np.clip(plume(d_, t_, w_), 0, 255); gw = G(p_, 9) * .4; acc = 255 - (255 - np.clip(acc, 0, 255)) * (1 - p_ / 255) * (1 - np.clip(gw, 0, 255) / 255)

yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
def beam(a, b, w0, w1, col, p=1.):
    a, b = np.array(a, float), np.array(b, float); l = np.hypot(*(b - a)); u = (b - a) / l; t = (xx - a[0]) * u[0] + (yy - a[1]) * u[1]; d = -(xx - a[0]) * u[1] + (yy - a[1]) * u[0]; f = np.clip(t / l, 0, 1); return (np.exp(-(d / (w0 + (w1 - w0) * f)) ** 2) * (1 - f) ** p * (t > 0))[:, :, None] * np.array(col, np.float32)
B_ = beam((700, 760), (1010, 846), 34, 12, (215, 105, 28), .75) + beam((700, 760), (985, 836), 11, 3, (190, 140, 70), .7) + beam((760, 772), (960, 812), 3, 1, (150, 130, 80), .6) + beam((740, 814), (806, 838), 1, 1, (0, 0, 0)); o_ = beam((896, 870), (735, 811), 3.2, 1.2, (40, 135, 250), .8) + beam((894, 869), (850, 853), 1.6, .8, (120, 200, 255), .8); acc = 255 - (255 - np.clip(acc, 0, 255)) * (1 - np.clip(B_, 0, 255) / 255) * (1 - np.clip(o_, 0, 255) / 255)
rl = ring0.astype(np.uint8); rl[:, 125:] = 0; rl[:400] = 0; k = np.maximum(k, G(cv2.dilate(rl, np.ones((25, 25))).astype(np.float32), 8)[:, :, None] * (np.arange(n) < 125)[None, :, None]); base = 255 - (255 - np.clip(acc, 0, 255)) * (1 - E / 255); V = S * (1 - k) + base * k; V = V * (1 - fa) + S * fa
x0, y0, L = 74, 4, 900; T = np.float32([[n / L, 0, -x0 * n / L], [0, n / L, -y0 * n / L]]); V = cv2.warpAffine(V, T, (n, n), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE); V += (V - G(V, 1.1)) * .35
cv2.imwrite(sys.argv[1], np.clip(V, 0, 255).astype(np.uint8))
