#!/usr/bin/env python3
"""Cut the ten standees out of their sheet (prompt "marks" in prompts.json). python3 game-197/dev/art/marks.py <sheet.png>   (needs numpy, pillow, opencv)"""
import sys, os, numpy as np, cv2
from PIL import Image
im = cv2.imread(sys.argv[1])[:, :, ::-1].astype(int); k = im.shape[1] / 1400; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../art/marks'); os.makedirs(out, exist_ok=True)
for n, name in enumerate('sunny camp koi rink snow deep tea moon dragon lucky'.split()):
    x0, y0 = int(([36, 308, 579, 850, 1121][n % 5] + 3) * k), int(([20, 399][n // 5] + 3) * k); c = im[y0:y0 + int(354 * k), x0:x0 + int(249 * k)]; R, G, B = c[..., 0], c[..., 1], c[..., 2]
    bg = ((R > 205) & (B > 205) & (abs(R - B) < 45) & (G < 170)).astype(np.uint8); q, l, st, _ = cv2.connectedComponentsWithStats(bg); big = np.isin(l, [i for i in range(1, q) if st[i, 4] > (900 if name in ('deep', 'rink') else 90)])      # specks of pink inside a picture belong to it
    m = cv2.morphologyEx((~big).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5))); q, l, st, _ = cv2.connectedComponentsWithStats(m); b = 1 + int(np.argmax(st[1:, 4]))
    keep = np.isin(l, [i for i in range(1, q) if st[i, 4] > 500 and st[i, 4] / (st[i, 2] * st[i, 3]) > .12]) if name in ('snow', 'camp', 'rink') else l == b
    a = cv2.GaussianBlur(cv2.erode(keep.astype(np.uint8) * 255, np.ones((3, 3))), (0, 0), 1.1).astype(float); col = c.copy()
    if name in ('camp', 'tea', 'moon'): h = (R > 232) & (B > 125) & (G > 95) & (B > G * .72); h = h if name != 'moon' else h & (np.arange(c.shape[0])[:, None] / c.shape[0] < .36) & (np.arange(c.shape[1])[None] / c.shape[1] < .62); col[h] = (255, 200, 110); a = np.where(h, a * np.clip((G - 90) / 130, 0, .8), a)       # a flame's halo was painted over pink
    elif name not in ('sunny', 'deep'): col[(R > 150) & (B > 150) & (G < .6 * np.minimum(R, B)) & (abs(R - B) < 60)] = (24, 16, 30)
    ys, xs = np.where(a > 60); I = Image.fromarray(np.dstack([col, a])[ys.min():ys.max() + 1, xs.min():xs.max() + 1].astype(np.uint8)); I.thumbnail((420, 520)); I.save(f'{out}/{name}.webp', quality=88); print(name, I.size)
