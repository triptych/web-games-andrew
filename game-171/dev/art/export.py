#!/usr/bin/env python3
"""One More Spin art pipeline: raw ElevenLabs image renders -> game-171/art/*.webp (Pillow + numpy).

    python3 -I game-171/dev/art/export.py RAW_DIR

RAW_DIR holds the renders named as in dev/art/README.md (title.png, bg.png, symbols.png, captain.png, mem-1..8.png,
final.png, end-free.png, end-bound.png). The symbol sheet and the captain were rendered on flat magenta: the key is
measured from the border, the background connected to the border is removed by region growing, and the edge is
dehaloed. The glowing symbols (lantern, ghost) blend their glow into the magenta, so pink-tinted pixels near the edge
lose the magenta part of their colour and fade out instead of keeping a pink rim.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
SYMBOLS = ['doubloon', 'rum', 'compass', 'anchor', 'bell', 'lantern', 'ghost', 'skull', 'letter']   # sheet order
SCENES = ['mem-1', 'mem-2', 'mem-3', 'mem-4', 'mem-5', 'mem-6', 'mem-7', 'mem-8', 'final', 'end-free', 'end-bound']


def key_out(im, thr=110):
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    key = np.median(border, axis=0)
    dist = np.sqrt(((a - key) ** 2).sum(axis=2))
    near = dist < thr
    reach = np.zeros_like(near)
    reach[0], reach[-1], reach[:, 0], reach[:, -1] = near[0], near[-1], near[:, 0], near[:, -1]
    while True:
        grown = reach.copy()
        grown[1:] |= reach[:-1]; grown[:-1] |= reach[1:]; grown[:, 1:] |= reach[:, :-1]; grown[:, :-1] |= reach[:, 1:]
        grown &= near
        if (grown == reach).all():
            break
        reach = grown
    reach |= dist < 60                       # enclosed pockets of almost exactly the key colour
    alpha = np.where(reach, 0.0, 255.0)
    # unmix the key: a glow over magenta reads as pixel = f*C + (1-f)*K. Nothing in this art is meant to be magenta,
    # so the magenta excess (min(R,B) above G, less a small tolerance) measures (1-f); recover f and the glow colour
    # C, and use f as alpha. Applied across the whole cut-out because the glows spread far past the edge.
    rgb = a.copy()
    ex = np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] - 10, 0, None)
    kex = max(1.0, min(key[0], key[2]) - key[1])
    f = np.clip(1 - ex / kex, 0.04, 1)
    for c in range(3):
        rgb[..., c] = np.clip((rgb[..., c] - (1 - f) * key[c]) / f, 0, 255)
    alpha = alpha * f
    # a cyan glow over magenta comes out blue-violet (B and R above G), which the min(R,B) measure undercounts:
    # fade what is left of that violet and pull its blue back down to green
    vio = np.where(rgb[..., 0] > rgb[..., 1] - 6, np.clip(rgb[..., 2] - rgb[..., 1] - 8, 0, None), 0)
    alpha = alpha * np.clip(1 - vio / 45.0, 0, 1)
    rgb[..., 2] -= vio
    alpha_im = Image.fromarray(alpha.astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert('RGBA')
    out.putalpha(alpha_im)
    return out.crop(out.getbbox())


def fit(im, longest):
    im = im.copy()
    im.thumbnail((longest, longest), Image.LANCZOS)
    return im


def square(im, size):
    """Centre a cut-out symbol on a transparent square so every reel cell scales the same way."""
    im = fit(im, int(size * 0.92))
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(im, ((size - im.width) // 2, (size - im.height) // 2), im)
    return out


def main(raw):
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(raw, n + '.png')
    save = lambda im, name, q=82: im.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=q, method=6)
    save(fit(Image.open(p('title')).convert('RGB'), 1920), 'title', 78)
    save(fit(Image.open(p('bg')).convert('RGB'), 1376), 'bg', 76)
    for s in SCENES:
        save(fit(Image.open(p(s)).convert('RGB'), 1280), s, 78)
    save(fit(key_out(Image.open(p('captain'))), 720), 'captain', 86)
    sheet = Image.open(p('symbols')).convert('RGB')
    W, H = sheet.size
    for i, name in enumerate(SYMBOLS):
        cx, cy = i % 3, i // 3
        cell = sheet.crop((cx * W // 3, cy * H // 3, (cx + 1) * W // 3, (cy + 1) * H // 3))
        save(square(key_out(cell), 192), 'sym-' + name, 88)
    print('wrote', OUT, len(os.listdir(OUT)), 'files')


if __name__ == '__main__':
    main(sys.argv[1])
