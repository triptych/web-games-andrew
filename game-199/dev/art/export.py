#!/usr/bin/env python3
"""export.py - raw fal paintings (raw/, see get.sh) -> the game's art/*.webp. Needs Pillow and numpy.

    python3 game-199/dev/art/export.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
RAW, OUT = HERE / 'raw', HERE.parent.parent / 'art'
OUT.mkdir(exist_ok=True)

def save(im, name, q=82):
    im.save(OUT / f'{name}.webp', quality=q, method=6)
    print(name, im.size, (OUT / f'{name}.webp').stat().st_size // 1024, 'KB')

def key(im, kind):
    """Cut a flat magenta or green background: soft alpha from how much the key dominates, then remove its tint."""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    over = np.minimum(r, b) - g if kind == 'magenta' else g - np.maximum(r, b)
    alpha = np.clip(1 - (over - 30) / 90, 0, 1)
    spill = np.clip(over, 0, None) * (alpha < 1)
    if kind == 'magenta':
        r, b = r - spill, b - spill
    else:
        g = g - spill
    return Image.fromarray(np.dstack([r, g, b, alpha * 255]).clip(0, 255).astype(np.uint8), 'RGBA')

def trim(im, pad=4):
    m = np.asarray(im)[..., 3] > 40
    ys, xs = np.where(m.any(1))[0], np.where(m.any(0))[0]
    return im.crop((max(0, xs[0] - pad), max(0, ys[0] - pad), min(im.width, xs[-1] + pad), min(im.height, ys[-1] + pad)))

def runs(im, n):
    """The n widest runs of non-empty columns, left to right: one per figure in a row."""
    cols = (np.asarray(im)[..., 3] > 40).sum(0) > 2
    out, start = [], None
    for x, on in enumerate(list(cols) + [False]):
        if on and start is None: start = x
        if not on and start is not None: out.append((start, x)); start = None
    return sorted(sorted(out, key=lambda r: r[0] - r[1])[:n])

for v in ('neon', 'yard', 'ice', 'temple', 'moon'):
    save(Image.open(RAW / f'back-{v}.jpg').convert('RGB'), f'back-{v}', 80)
    save(Image.open(RAW / f'floor-{v}.jpg').convert('RGB').resize((512, 512), Image.LANCZOS), f'floor-{v}', 78)

# the block faces: a 4x3 sheet, re-laid as an atlas of 256x192 cells with the seams trimmed off
sheet = Image.open(RAW / 'bricks.png').convert('RGB')
cw, ch = sheet.width / 4, sheet.height / 3
atlas = Image.new('RGB', (1024, 576))
for i in range(12):
    c, r = i % 4, i // 4
    cell = sheet.crop((round(c * cw + 12), round(r * ch + 12), round((c + 1) * cw - 12), round((r + 1) * ch - 12)))
    atlas.paste(cell.resize((256, 192), Image.LANCZOS), (c * 256, r * 192))
save(atlas, 'bricks', 84)

maps = Image.open(RAW / 'ballmaps.png').convert('RGB')
h = maps.width // 2
for i, n in enumerate(('classic', 'heavy', 'blast', 'split')):
    x, y = i % 2 * h, i // 2 * h
    save(maps.crop((x + 12, y + 12, x + h - 12, y + h - 12)).resize((256, 256), Image.LANCZOS), f'ball-{n}', 80)

icons = key(Image.open(RAW / 'ballicons.png'), 'green')
for (a, b), n in zip(runs(icons, 4), ('classic', 'heavy', 'blast', 'split')):
    im = trim(icons.crop((a, 0, b, icons.height)), 0); s = max(im.size)
    sq = Image.new('RGBA', (s, s)); sq.paste(im, ((s - im.width) // 2, (s - im.height) // 2))
    save(sq.resize((128, 128), Image.LANCZOS), f'icon-{n}', 86)

pip = key(Image.open(RAW / 'pip.png'), 'magenta')
for (a, b), n in zip(runs(pip, 3), ('point', 'cheer', 'shrug')):
    im = trim(pip.crop((a, 0, b, pip.height)))
    im.thumbnail((420, 520), Image.LANCZOS)
    save(im, f'pip-{n}', 86)

logo = trim(key(Image.open(RAW / 'logo.png'), 'magenta'))
save(logo, 'logo', 88)
