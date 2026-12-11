#!/usr/bin/env python3
"""SUPERNOVA SQUADRON art pipeline: raw ElevenLabs image renders -> game-169/art/*.webp (Pillow + numpy).

    python3 -I game-169/dev/art/export.py RAW_DIR

RAW_DIR holds the renders named as in dev/art/README.md. Sprites were rendered on a flat key colour (magenta, or green
where the subject has pink or purple in it); the key is measured from the image border, the background connected to the
border is removed by region growing, edge pixels are despilled, and the figure is trimmed and scaled down. The enemy and
item sheets are 4x2 grids: each cell is cut out the same way and saved on its own. The sector backdrops are made to tile
vertically (the top band is cross-faded into the bottom), because the view scrolls them forever.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
BGS = ['sunny', 'candy', 'glacius', 'scrap', 'dread']
ENEMIES = ['bat', 'manta', 'saucer', 'tusk', 'gunship', 'mine', 'jelly', 'elite']   # sheet order, row by row
ITEMS = ['P', 'S', 'B', 'W', 'M', 'L', 'R', 'G']                                    # crystal, shield, bomb, drone, star, heart, bolt, magnet
BOSSES = ['crabbo', 'gobble', 'frost', 'junk', 'vorgoth']
PORTRAITS = ['pip', 'pip-worry', 'pip-cheer', 'vorgoth']


def key_out(im, thr=95):
    a = np.asarray(im.convert('RGB')).astype(np.int32)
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
    # enclosed pockets of almost exactly the key colour (between claws, inside a ring) go too
    reach |= dist < 60
    alpha = np.where(reach, 0, 255).astype(np.uint8)
    # despill a band at the edge: pull the key's dominant channels back towards the others
    edge = np.asarray(Image.fromarray(alpha).filter(ImageFilter.MinFilter(7))) < 255
    rgb = a.copy()
    if key[1] > key[0] and key[1] > key[2]:                  # green key
        lim = np.maximum(rgb[..., 0], rgb[..., 2])
        rgb[..., 1] = np.where(edge, np.minimum(rgb[..., 1], lim), rgb[..., 1])
    else:                                                    # magenta key
        ex = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]
        ex = np.where(edge & (ex > 0), ex, 0)
        rgb[..., 0] -= (ex * 0.85).astype(np.int32)
        rgb[..., 2] -= (ex * 0.85).astype(np.int32)
    alpha_im = Image.fromarray(alpha).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert('RGBA')
    out.putalpha(alpha_im)
    return out.crop(out.getbbox())


def fit(im, longest):
    im = im.copy()
    im.thumbnail((longest, longest), Image.LANCZOS)
    return im


def seamless(im, band=0.16):
    """Cross-fade the top band into the bottom so the picture tiles top-to-bottom with no seam."""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    h = a.shape[0]
    b = int(h * band)
    out = a[: h - b].copy()
    w = (np.arange(b, dtype=np.float32) / b)[:, None, None]
    out[:b] = a[:b] * w + a[h - b:] * (1 - w)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def cells(sheet, cols, rows):
    W, H = sheet.size
    for i in range(cols * rows):
        cx, cy = i % cols, i // cols
        yield sheet.crop((cx * W // cols, cy * H // rows, (cx + 1) * W // cols, (cy + 1) * H // rows))


def main(raw):
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(raw, n + '.png')
    save = lambda im, name, q=82: im.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=q, method=6)
    save(fit(Image.open(p('title')).convert('RGB'), 1600), 'title', 80)
    for n in ['intro', 'ending']:
        save(fit(Image.open(p(n)).convert('RGB'), 1376), n, 80)
    for b in BGS:
        bg = Image.open(p('bg-' + b)).convert('RGB')
        bg = bg.resize((720, round(bg.height * 720 / bg.width)), Image.LANCZOS)
        save(seamless(bg), 'bg-' + b, 76)
    for n in PORTRAITS:
        save(fit(Image.open(p('por-' + n)).convert('RGB'), 384), 'por-' + n, 84)
    save(fit(key_out(Image.open(p('ship-player'))), 180), 'ship', 90)
    for n in BOSSES:
        save(fit(key_out(Image.open(p('boss-' + n))), 520), 'boss-' + n, 86)
    for name, cell in zip(ENEMIES, cells(Image.open(p('enemies-sheet')).convert('RGB'), 4, 2)):
        save(fit(key_out(cell), 180), 'en-' + name, 88)
    for name, cell in zip(ITEMS, cells(Image.open(p('items-sheet')).convert('RGB'), 4, 2)):
        save(fit(key_out(cell), 96), 'item-' + name, 88)
    print('wrote', OUT, len(os.listdir(OUT)), 'files')


if __name__ == '__main__':
    main(sys.argv[1])
