# 机甲图标：从原画里把机甲抠出来放大，换成干净的星空、行星和炮口火光。python3 mech.py 输出.png
import cv2, numpy as np, os, subprocess, sys, tempfile
H_ = os.path.dirname(os.path.abspath(__file__)); t_ = tempfile.mkdtemp() + "/clean.png"; subprocess.run([sys.executable, H_ + "/mech_clean.py", t_]); A = cv2.imread(t_); n = 1024; rs = np.random.default_rng(7); G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
k = 2.6; X0, Y0 = 40, 440  # 下面的坐标都量自 2.6 倍的局部放大图
C = cv2.resize(A[440:940, 40:640], None, fx=k, fy=k, interpolation=cv2.INTER_LANCZOS4); H, W = C.shape[:2]
P = lambda *p: np.array(p, np.int32)
body = [P((98,292),(245,322),(262,305),(250,215),(262,175),(320,150),(372,160),(465,228),(485,310),(550,300),(556,262),(600,250),(590,185),(612,150),(665,150),(728,190),(745,330),(760,335),(835,308),(940,318),(935,390),(905,435),(932,505),(900,520),(905,560),(930,560),(965,590),(1130,628),(1150,608),(1218,618),(1250,650),(1250,690),(1225,720),(1212,765),(1240,800),(1215,868),(1165,862),(960,815),(945,835),(880,835),(845,800),(800,810),(870,830),(935,890),(975,960),(1015,955),(1052,985),(1068,1050),(1050,1150),(1095,1252),(850,1252),(850,1190),(860,1080),(830,1035),(740,960),(690,985),(620,970),(600,930),(570,1020),(540,1045),(440,990),(378,900),(400,800),(425,770),(260,735),(195,660),(200,610),(265,590),(290,535),(265,530),(290,440),(245,385),(240,340),(105,315))]
m0 = np.zeros((H, W), np.uint8); cv2.fillPoly(m0, body, 1)
gc = np.full((H, W), cv2.GC_BGD, np.uint8); gc[cv2.dilate(m0, np.ones((13, 13))) > 0] = cv2.GC_PR_BGD; gc[m0 > 0] = cv2.GC_PR_FGD; gc[cv2.erode(m0, np.ones((31, 31))) > 0] = cv2.GC_FGD
cv2.grabCut(C, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK); m = np.isin(gc, (1, 3)).astype(np.uint8)
m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7))), cv2.MORPH_OPEN, np.ones((5, 5)))
num, lab, st, _ = cv2.connectedComponentsWithStats(m); m = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
n = 1024; G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s); rs = np.random.default_rng(11); P = lambda *p: np.array(p, np.int32); H, W = m.shape
# 去掉头上的尖角：左边露在外面的直接切掉，右边压在推进器上的补平
cv2.fillPoly(m, [P((540,240),(560,245),(580,285),(584,302),(572,322),(556,322))], 0)
q = np.zeros((H, W), np.uint8); cv2.fillPoly(q, [P((738,226),(740,250),(722,300),(714,318),(705,316),(706,290),(722,250))], 255); C = cv2.inpaint(C, q, 7, cv2.INPAINT_TELEA); cv2.fillPoly(m, [P((727,228),(745,225),(745,262),(733,262))], 0)
L = 960; x0, y0 = 262, 72; s = n / L; M = np.float32([[s, 0, -x0 * s], [0, s, -y0 * s]]); wp = lambda a: cv2.warpAffine(a, M, (n, n), flags=cv2.INTER_CUBIC)
at = lambda x, y: ((x - x0) * s, (y - y0) * s)
F = wp(C.astype(np.float32)); a = wp(G(cv2.erode(m, np.ones((3, 3))).astype(np.float32), 1.3)).clip(0, 1)[..., None]
F += (F - G(F, 1.6)) * .9 + (F - G(F, 5)) * .25; F = F.clip(0, 255); g = F / 255; F = 255 * np.clip((g - .5) * 1.12 + .53, 0, 1); gy = F.mean(2, keepdims=True); F = gy + (F - gy) * 1.22
yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); t = np.zeros((n, n), np.float32); w_ = 1
for o in range(7): t += w_ * cv2.resize(rs.normal(0, 1, (4 * 2 ** o,) * 2).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC); w_ *= .56
t = (t - t.min()) / (t.max() - t.min()); ss = lambda a_, b_, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a_) / (b_ - a_), 0, 1)); bgr = lambda *c: np.array(c[::-1], np.float32)
r = np.hypot(xx - 560, (yy - 300) * 1.05) / n; V = {"a": (bgr(8, 12, 40), bgr(46, 40, 150), bgr(40, 150, 235), bgr(170, 235, 255)), "b": (bgr(22, 8, 44), bgr(120, 24, 110), bgr(245, 90, 70), bgr(255, 205, 130))}["a"]
rr = r + (t - .5) * .42; B = np.zeros((n, n, 3), np.float32) + V[0]
for c, e0, e1 in ((V[1], .80, .42), (V[2], .52, .16), (V[3], .24, -.10)): k = 1 - ss(e1, e0, rr); B = B * (1 - k[..., None]) + c * k[..., None]
st = np.zeros((n, n), np.float32)
for _ in range(260): x, y = rs.integers(0, n, 2); st[y, x] = rs.uniform(90, 255) * (rs.random() ** 2 + .3)
B += (G(st, 1.1) * 7)[..., None]
# 右下一颗大行星，亮边朝着光
px, py, pr = 900, 1330, 660; q = pr - np.hypot(xx - px, yy - py); ins = np.clip(q / 2 + .5, 0, 1)[..., None]; rim = np.exp(-np.clip(q, 0, 9999) / 30)[..., None]; rim2 = np.exp(-np.clip(q, 0, 9999) / 130)[..., None]; B = B * (1 - ins) + ins * (V[0] * .8 + V[2] * rim2 * .55 * (.6 + t[..., None] * .8) + V[3] * rim * .9); B += (np.exp(-np.clip(-q, 0, 9999) / 26)[..., None] * (1 - ins)) * V[2] * .55
scr = lambda b, x: 255 - (255 - np.clip(b, 0, 255)) * (1 - np.clip(x, 0, 255) / 255)
def flame(p, d, ln, w, c1, c2):  # 推进器尾焰
    p = np.array(at(*p)); d = np.array(d, float); d /= np.hypot(*d); u = (xx - p[0]) * d[0] + (yy - p[1]) * d[1]; v = -(xx - p[0]) * d[1] + (yy - p[1]) * d[0]; f = np.clip(u / ln, 0, 1); wd = w * (1 + 1.1 * f) * (1 - f * .55); sk = .72 + .28 * np.sin(v / w * 7 + t * 9 + u * .012); on = ss(-w * .8, w * .2, u) * (1 - f) ** 1.25
    return (np.exp(-(v / wd) ** 2) * on * sk)[..., None] * c1 * 1.25 + (np.exp(-(v / wd / .45) ** 2) * on ** 1.6)[..., None] * c2 * 1.3
c1, c2 = bgr(50, 170, 255), bgr(255, 244, 220)
for p, d_, l, w in (((268, 215), (-.72, -.60), 330, 46), ((604, 205), (-.45, -.89), 250, 36), ((222, 665), (-.80, .56), 300, 48)): B = scr(B, flame(p, d_, l, w, c1, c2))
B = scr(B, G(a[..., 0], 26)[..., None] * V[2] * .35)
I = B * (1 - a) + F * a
# 炮口火光
mx, my = at(1225, 738); dd = np.hypot(xx - mx, yy - my); an = np.arctan2(yy - my, xx - mx); ray = np.zeros((n, n), np.float32)
for _ in range(34): c = rs.normal(.22, .55); ray += np.exp(-(np.angle(np.exp(1j * (an - c))) / rs.uniform(.012, .04)) ** 2) * np.exp(-dd / rs.uniform(50, 190)) * rs.uniform(.4, 1)
I = scr(I, np.exp(-(dd / 150) ** 1.3)[..., None] * bgr(255, 120, 30) * .95); I = scr(I, ray[..., None] * bgr(255, 180, 90)); I = scr(I, np.exp(-(dd / 74) ** 2)[..., None] * bgr(255, 250, 235) * 1.35)
sp = np.zeros((n, n), np.float32)
for _ in range(90): c = rs.normal(.3, 1.2); l0 = rs.uniform(70, 330); l1 = l0 + rs.uniform(8, 34); u = np.array((np.cos(c), np.sin(c))); cv2.line(sp, tuple(int(v) for v in (np.array((mx, my)) + u * l0)), tuple(int(v) for v in (np.array((mx, my)) + u * l1)), float(rs.uniform(.4, 1)), int(rs.integers(1, 4)), cv2.LINE_AA)
I = scr(I, G(sp, .8)[..., None] * bgr(255, 200, 120) * 1.2); I = scr(I, G(sp, 5)[..., None] * bgr(255, 110, 30) * 1.4)
# 底部压暗，腿收进阴影
k = ss(.80, 1.02, yy / n)[..., None] * .8; I = I * (1 - k) + V[0] * .6 * k
hi = np.clip(I - 205, 0, 255) * 2; I = scr(I, G(hi, 9) * .45); cv2.imwrite(sys.argv[1], np.clip(I, 0, 255).astype(np.uint8))
