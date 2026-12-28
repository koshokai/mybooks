"""把 icon.png（1024）和 splash.png（1366）按各平台要的尺寸放好：python3 resources/place.py"""
import cv2, os, numpy as np
H = os.path.dirname(os.path.abspath(__file__)) + "/"; R = H + "../"; I = cv2.imread(H + "icon.png"); S = cv2.imread(H + "splash.png"); q = lambda i, n: cv2.resize(i, (n, n), interpolation=cv2.INTER_AREA)
cv2.imwrite(R + "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", I)
cv2.imwrite(R + "ios/App/App/Assets.xcassets/Splash.imageset/splash.png", S)
D = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}; A = R + "android/app/src/main/res/"
wide = cv2.copyMakeBorder(q(I, 760), 132, 132, 132, 132, cv2.BORDER_REFLECT_101); m = np.zeros((1024, 1024), np.float32); m[132:892, 132:892] = 1; m = cv2.GaussianBlur(m, (0, 0), 1)
for d, k in D.items():
    p = A + "mipmap-" + d + "/"; n = int(48 * k); a = q(I, n * 4); yy, xx = np.mgrid[0:n * 4, 0:n * 4]; c = n * 2 - .5
    def cut(mask): o = np.dstack([a, (mask * 255).astype(np.uint8)]); return cv2.resize(o, (n, n), interpolation=cv2.INTER_AREA)
    r = n * .8; dx, dy = np.maximum(np.abs(xx - c) - (n * 1.84 - r), 0), np.maximum(np.abs(yy - c) - (n * 1.84 - r), 0)
    cv2.imwrite(p + "ic_launcher.png", cut(np.hypot(dx, dy) <= r)); cv2.imwrite(p + "ic_launcher_round.png", cut(np.hypot(xx - c, yy - c) <= n * 1.84)); cv2.imwrite(p + "ic_launcher_foreground.png", q(wide, int(108 * k)))
