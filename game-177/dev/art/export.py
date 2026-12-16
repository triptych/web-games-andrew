#!/usr/bin/env python3
"""WYRM ROM art pipeline: raw ElevenLabs renders -> game-177/art/*.webp (Pillow + numpy only).

    python3 -I game-177/dev/art/export.py RAW_DIR

RAW_DIR holds the renders named as the keys of dev/art/prompts.json (title.png, hatchling.png, enemies.png, ...).
Sprites were painted on a flat key colour (green #00ff00 or magenta #ff00ff). The key is measured from the border,
the background connected to the border is removed by region growing (so a green egg inside an icon survives), the
key's tint is pulled out of the rim, and the cut-out is box-filtered down to the game's pixel grid with a hard alpha
threshold so the sprites stay crisp when the game scales them up with nearest-neighbour.

Outputs (all in game-177/art/):
  title.webp, ending.webp            opaque pictures, 960 px wide, the empty band above each scene cut off
  dragons.webp                       4 stages x 3 poses (idle, asleep, breath), 96 px cells, rows = stages
  enemies.webp                       12 x 80 px cells (4 x 3, sheet order = ENEMIES in js/sim/data.js)
  bosses.webp                        5 x 160 px cells in a row (shredder, lich, behemoth, sector, nullwyrm)
  icons.webp                         12 x 48 px cells (4 x 3)
  items.webp                         12 x 48 px cells (4 x 3)
  kingdom.webp                       8 x 64 px cells (4 x 2)
  walls.webp                         5 x 64 px tiles in a row (docs, games, system, floppy, cdrom)
  dot.webp                           Old Dot's portrait, 128 px
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
STAGES = ['hatchling', 'wyrmling', 'drake', 'wyrm']
BOSSES = ['shredder', 'lich', 'behemoth', 'sector', 'nullwyrm']
WALLS = ['docs', 'games', 'system', 'floppy', 'cdrom']


def key_out(im, thr=120, pockets=True):
    """RGBA cut-out with the border-connected key colour removed and the rim despilled.

    pockets: also clear enclosed pockets of key (between a dragon's wing and leg, inside a cage). They are often
    shaded, so on green the test is the hue (green well above red and blue: nothing in the green-keyed art is meant to
    be green); on magenta it is the distance to the key. Off for the icon sheet, whose breeding egg is green."""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    key = np.median(border, axis=0)
    dist = np.sqrt(((a - key) ** 2).sum(axis=2))
    near = dist < thr
    reach = np.zeros_like(near)
    reach[0], reach[-1], reach[:, 0], reach[:, -1] = near[0], near[-1], near[:, 0], near[:, -1]
    while True:
        g = reach.copy()
        g[1:] |= reach[:-1]; g[:-1] |= reach[1:]; g[:, 1:] |= reach[:, :-1]; g[:, :-1] |= reach[:, 1:]
        g &= near
        if (g == reach).all():
            break
        reach = g
    rgb = a.copy()
    green = key[1] > key[0] + 80 and key[1] > key[2] + 80
    if pockets:
        if green:
            reach |= (a[..., 1] > a[..., 0] + 50) & (a[..., 1] > a[..., 2] + 50)
        else:
            reach |= dist < 100
    # despill: wherever the key's channel(s) stand above the others, clamp them back. Nothing in the green-keyed art
    # is meant to be pure green (the egg on the icon sheet is olive), nor magenta in the magenta-keyed art.
    if green:
        lim = np.maximum(rgb[..., 0], rgb[..., 2]) + 24
        rgb[..., 1] = np.minimum(rgb[..., 1], lim)
    else:
        lim = rgb[..., 1] + 30
        excess = np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - lim, 0, None)
        rgb[..., 0] -= excess; rgb[..., 2] -= excess
    alpha = np.where(reach, 0, 255).astype(np.uint8)
    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert('RGBA')
    out.putalpha(Image.fromarray(alpha))
    return out


def bbox(im):
    return im.getchannel('A').point(lambda v: 255 if v > 0 else 0).getbbox()


def shrink(im, scale):
    """Box-filter a cut-out by scale (< 1) and snap alpha hard, for crisp pixel sprites."""
    w, h = max(1, round(im.width * scale)), max(1, round(im.height * scale))
    s = im.resize((w, h), Image.BOX)
    a = np.asarray(s).copy()
    a[..., 3] = np.where(a[..., 3] >= 120, 255, 0)
    return Image.fromarray(a, 'RGBA')


def place(sheet, sprite, cx, cy, cell, bottom=True):
    x = cx * cell + (cell - sprite.width) // 2
    y = cy * cell + ((cell - sprite.height - 1) if bottom else (cell - sprite.height) // 2)
    sheet.alpha_composite(sprite, (x, y))


def split_cols(mask, n):
    """Split a mask into n groups of columns by merging the narrowest gaps until n remain."""
    cols = mask.any(axis=0)
    runs, x = [], 0
    while x < len(cols):
        if cols[x]:
            s = x
            while x < len(cols) and cols[x]:
                x += 1
            if x - s > 3:
                runs.append([s, x])
        x += 1
    while len(runs) > n:
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]
        i = int(np.argmin(gaps))
        runs[i] = [runs[i][0], runs[i + 1][1]]
        del runs[i + 1]
    return runs


def grid_cells(im, cols, rows):
    W, H = im.size
    for r in range(rows):
        for c in range(cols):
            yield im.crop((c * W // cols, r * H // rows, (c + 1) * W // cols, (r + 1) * H // rows))


def grid_sheet(raw, cols, rows, cell, fill=0.92, bottom=True, uniform=False, pockets=True):
    """Cut a cols x rows sheet into cells, key each, and repack at cell px."""
    cuts = []
    for c in grid_cells(Image.open(raw), cols, rows):
        k = key_out(c, pockets=pockets)
        cuts.append(k.crop(bbox(k)))
    sheet = Image.new('RGBA', (cols * cell, rows * cell), (0, 0, 0, 0))
    big = max(max(k.width, k.height) for k in cuts)
    for i, k in enumerate(cuts):
        scale = (cell * fill) / (big if uniform else max(k.width, k.height))
        place(sheet, shrink(k, scale), i % cols, i // cols, cell, bottom)
    return sheet


def dragons(raw):
    cell = 96
    sheet = Image.new('RGBA', (3 * cell, len(STAGES) * cell), (0, 0, 0, 0))
    for row, st in enumerate(STAGES):
        k = key_out(Image.open(os.path.join(raw, st + '.png')))
        mask = np.asarray(k.getchannel('A')) > 0
        poses = []
        for x0, x1 in split_cols(mask, 3):
            p = k.crop((x0, 0, x1, k.height))
            poses.append(p.crop(bbox(p)))
        if st == 'wyrm':                        # the wyrm's breath pose was painted facing the other way
            poses[2] = poses[2].transpose(Image.FLIP_LEFT_RIGHT)
        scale = (cell - 4) / max(max(p.width, p.height) for p in poses)
        for i, p in enumerate(poses):
            place(sheet, shrink(p, scale), i, row, cell)
    return sheet


def main(raw):
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(raw, n + '.png')
    lossless = lambda im, name: im.save(os.path.join(OUT, name + '.webp'), 'WEBP', lossless=True, method=6)
    lossy = lambda im, name, q=80: im.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=q, method=6)

    # Both renders came back with the scene drawn below a flat band across the top third (a plain dark strip on the
    # title, a dithered sky strip on the ending), which showed as an empty band on wide screens. Cut it off: these are
    # the fractions of the height where the scene starts, measured on the 16:9 renders.
    band = {'title': 178 / 536, 'ending': 148 / 536}
    for name in ('title', 'ending'):
        im = Image.open(p(name)).convert('RGB')
        im = im.crop((0, round(band[name] * im.height), im.width, im.height))
        lossy(im.resize((960, round(960 * im.height / im.width)), Image.LANCZOS), name, 82)

    lossless(dragons(raw), 'dragons')
    lossless(grid_sheet(p('enemies'), 4, 3, 80), 'enemies')
    lossless(grid_sheet(p('icons'), 4, 3, 48, fill=0.94, bottom=False, pockets=False), 'icons')
    lossless(grid_sheet(p('items'), 4, 3, 48, fill=0.86, bottom=False), 'items')
    lossless(grid_sheet(p('kingdom'), 4, 2, 64, fill=0.94), 'kingdom')

    cell = 160
    bs = Image.new('RGBA', (len(BOSSES) * cell, cell), (0, 0, 0, 0))
    for i, b in enumerate(BOSSES):
        k = key_out(Image.open(p('boss-' + b)))
        k = k.crop(bbox(k))
        place(bs, shrink(k, (cell - 4) / max(k.width, k.height)), i, 0, cell)
    lossless(bs, 'bosses')

    ws = Image.new('RGB', (len(WALLS) * 64, 64))
    for i, w in enumerate(WALLS):
        ws.paste(Image.open(p('wall-' + w)).convert('RGB').resize((64, 64), Image.BOX), (i * 64, 0))
    lossless(ws, 'walls')

    k = key_out(Image.open(p('dot')))
    k = k.crop(bbox(k))
    d = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
    place(d, shrink(k, 124 / max(k.width, k.height)), 0, 0, 128)
    lossless(d, 'dot')

    for f in sorted(os.listdir(OUT)):
        print(f'{f:16} {os.path.getsize(os.path.join(OUT, f)):>8} bytes')


if __name__ == '__main__':
    main(sys.argv[1])
