"""The 1.7.0 paintings: the Deepwood's floors and walls, Oakhaven for an upright phone, and Wick's action poses.

    python3 -I game-166/dev/art/places.py RAW_DIR    # RAW_DIR holds terrain.png, tall.png and poses.png

Writes art/terrain.webp, art/village-tall.webp, art/hero-act.png and js/view/atlas-act.js. Prompts: README.md.
Kept apart from export.py, which needs all the older raw paintings to rebuild its own sheets.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from blobs import blobs  # noqa: E402

RAW = sys.argv[1]
OUT = os.path.join(GAME, 'art')
CELL = 256          # px of one texture in terrain.webp: 8 x 8 floor tiles at 2 px a game px
BLEND = 26          # raw px over which a texture's far edge is faded into its near one, so it repeats
# per biome (column): floor, wall face, wall top -> (brightness, saturation)
GRADE = [[(0.80, 0.85), (1.05, 0.9), (0.62, 0.8)],
         [(0.86, 0.62), (1.15, 0.7), (0.95, 0.8)],
         [(0.86, 0.85), (1.10, 0.9), (0.80, 0.8)]]


def seamless(a):
    """Fade the last BLEND rows and columns over the first ones; the result repeats without a line."""
    for axis in (0, 1):
        a = np.moveaxis(a, axis, 0)
        n = a.shape[0] - BLEND
        k = np.linspace(0, 1, BLEND)[:, None, None]
        out = a[:n].copy()
        out[:BLEND] = a[:BLEND] * k + a[n:] * (1 - k)
        a = np.moveaxis(out, 0, axis)
    return a


def terrain():
    im = np.array(Image.open(os.path.join(RAW, 'terrain.png')).convert('RGB')).astype(np.float32)
    s, pad = im.shape[0] / 3, 7
    sheet = Image.new('RGB', (CELL * 3, CELL * 3))
    for col in range(3):
        for row in range(3):
            y0, x0 = round(row * s) + pad, round(col * s) + pad
            n = int(s) - pad * 2
            a = seamless(im[y0:y0 + n, x0:x0 + n])
            bright, sat = GRADE[col][row]
            grey = a.mean(axis=2, keepdims=True)
            a = (grey + (a - grey) * sat) * bright
            t = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((CELL, CELL), Image.LANCZOS)
            sheet.paste(t, (col * CELL, row * CELL))
    sheet.save(os.path.join(OUT, 'terrain.webp'), quality=86, method=6)


def village():
    im = Image.open(os.path.join(RAW, 'tall.png')).convert('RGB').resize((765, 1360), Image.BOX)
    im.save(os.path.join(OUT, 'village-tall.webp'), quality=82, method=6)


def poses():
    """5 directions (down, down-right, right, up-right, up) by slash, cast, leap, at export.py's 3 px a game px."""
    _, bl = blobs(os.path.join(RAW, 'poses.png'))
    assert len(bl) == 15, len(bl)
    k = 78 / bl[5]['h']       # the standing cast pose seen from the front is as tall as Wick at rest
    frames, x, y, row_h, W = {}, 0, 0, 0, 512
    sheet = Image.new('RGBA', (W, 400))
    for i, b in enumerate(bl):
        w, h = max(1, round(b['w'] * k)), max(1, round(b['h'] * k))
        im = Image.fromarray(b['img'], 'RGBA').convert('RGBa').resize((w, h), Image.BOX).convert('RGBA')
        a = np.array(im)
        a[a[..., 3] < 24] = 0
        # the anchor: between the middle of the head and the middle of the feet, so an outstretched sword or a
        # streaming cloak does not push the body aside
        on = a[..., 3] > 128
        head = np.nonzero(on[:int(h * 0.35)])[1].mean()
        feet = np.nonzero(on[int(h * 0.86):])[1].mean()
        if x + w > W:
            x, y, row_h = 0, y + row_h + 1, 0
        sheet.paste(Image.fromarray(a, 'RGBA'), (x, y))
        frames[f"{('slash', 'cast', 'leap')[i // 5]}_{i % 5}"] = [x, y, w, h, round((head + feet) / 2)]
        x, row_h = x + w + 1, max(row_h, h)
    sheet = sheet.crop((0, 0, W, y + row_h))
    sheet.save(os.path.join(OUT, 'hero-act.png'), optimize=True)
    with open(os.path.join(GAME, 'js', 'view', 'atlas-act.js'), 'w') as f:
        f.write('// Written by dev/art/places.py. Do not edit by hand.\n'
                "// Wick's action poses in art/hero-act.png: [x, y, w, h, anchorX], ADENS sheet px a game px.\n"
                f'export const ACT = {json.dumps(frames, separators=(",", ":"))};\n')


terrain(); village(); poses()
