
import cv2, numpy as np, sys
def bloom(f, o, k, t=.72):
    a = cv2.imread(f).astype(np.float32) / 255; n = a.shape[0]; h = np.maximum(a - t * a.max(2, keepdims=True).clip(0, 1) * 0 - t, 0); m = a.max(2, keepdims=True); sat = (m - a.min(2, keepdims=True)); h = a * np.clip((m - t) / (1 - t), 0, 1) * (.25 + sat); g = sum(cv2.GaussianBlur(h, (0, 0), n * s) * w for s, w in ((.006, .8), (.02, .8), (.06, .9))); a = 1 - (1 - a) * (1 - np.clip(g * k, 0, 1)); cv2.imwrite(o, (a.clip(0, 1) * 255).round().astype(np.uint8))
bloom(sys.argv[1], sys.argv[2], float(sys.argv[3]))
a = cv2.imread(sys.argv[2]).astype(np.float32) / 255; k = float(sys.argv[4]) if len(sys.argv) > 4 else 1.15; g = a.mean(2, keepdims=True); a = (g + (a - g) * k).clip(0, 1); a = a + .10 * (a - cv2.GaussianBlur(a, (0, 0), a.shape[0] * .0016)) * 4; cv2.imwrite(sys.argv[2], (a.clip(0, 1) * 255).round().astype(np.uint8))
