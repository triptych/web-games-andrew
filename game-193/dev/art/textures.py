#!/usr/bin/env python3
"""Paper grain, brush strokes and seal edges for the UI, made in code. python3 -I game-193/dev/art/textures.py"""
import os
import numpy as np
from PIL import Image, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art', 'ui'); os.makedirs(OUT, exist_ok=True)
r = np.random.default_rng(193)
def blur_wrap(a, s):
    f = np.fft.fft2(a); y = np.fft.fftfreq(a.shape[0])[:, None]; x = np.fft.fftfreq(a.shape[1])[None]
    return np.real(np.fft.ifft2(f * np.exp(-2 * (np.pi * s) ** 2 * (x * x + y * y))))
n = 320
g = blur_wrap(r.normal(size=(n, n)), .8) * 5 + blur_wrap(r.normal(size=(n, n)), 7) * 60 + blur_wrap(r.normal(size=(n, n)), 34) * 210
fib = np.zeros((n, n))
for _ in range(150):                                   # long pale and dark fibres
    x, y, a, v = r.uniform(0, n), r.uniform(0, n), r.uniform(0, 6.28), r.choice([-9, 7])
    for t in range(int(r.uniform(10, 42))):
        fib[int(y) % n, int(x) % n] += v; a += r.normal() * .09; x += np.cos(a); y += np.sin(a)
g = g + blur_wrap(fib, .6) * 1.4
base = np.array([243, 232, 209.])
Image.fromarray(np.clip(base + g[..., None] * np.array([1, 1.02, 1.12]), 0, 255).astype(np.uint8)).save(f'{OUT}/paper.webp', quality=78, method=6)
def stroke(w, h, name, dry=.55, seed=1):
    r = np.random.default_rng(seed)
    x = np.linspace(0, 1, w)[None]; y = np.linspace(-1, 1, h)[:, None]
    wob = np.interp(np.linspace(0, 1, w), np.linspace(0, 1, 9), r.normal(0, .06, 9))[None]
    prof = np.clip(np.minimum(x / .03, 1), 0, 1) ** .5 * np.clip(np.minimum((1 - x) / .05, 1), 0, 1) ** .4
    edge = np.interp(np.linspace(0, 1, w), np.linspace(0, 1, 60), r.normal(0, .05, 60))[None]
    body = (np.abs(y - wob) < (.8 + edge) * prof).astype(float)
    bris = np.repeat(r.random((h, 1)), w, 1); bris = bris + np.repeat(r.normal(0, .16, (h, max(2, w // 26))), 26 + 1, 1)[:, :w]
    dryk = np.clip((x - .42) / .58, 0, 1) * dry
    a = body * (bris > dryk).astype(float)
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))
    z = Image.new('RGBA', (w, h), (28, 24, 20, 0)); z.putalpha(im); z.save(f'{OUT}/{name}.webp', quality=80, method=6)
stroke(620, 150, 'swash', .5, 4); stroke(900, 26, 'line', .7, 9)
# a splat
s = 240; yy, xx = np.mgrid[:s, :s]; th = np.arctan2(yy - s / 2, xx - s / 2); rr = np.hypot(yy - s / 2, xx - s / 2)
k = np.interp(np.linspace(-np.pi, np.pi, 720), np.linspace(-np.pi, np.pi, 38), np.append(r.uniform(.55, 1, 37), .7))
lim = np.interp(th.ravel(), np.linspace(-np.pi, np.pi, 720), k).reshape(s, s) * 72
a = (rr < lim).astype(float)
for _ in range(46):
    t, d, q = r.uniform(0, 6.28), r.uniform(62, 114), r.uniform(1, 7) ; a[np.hypot(yy - s / 2 - np.sin(t) * d, xx - s / 2 - np.cos(t) * d) < q] = 1
z = Image.new('RGBA', (s, s), (24, 20, 18, 0)); z.putalpha(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))); z.save(f'{OUT}/splat.webp', quality=80, method=6)
