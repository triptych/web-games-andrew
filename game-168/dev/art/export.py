#!/usr/bin/env python3
"""BROADSIDE BAY art pipeline: raw fal renders -> game-168/art/*.webp.

    python3 -I game-168/dev/art/export.py RAW_DIR

RAW_DIR holds the renders named as in dev/art/README.md (crew-<id>.png, foe-<id>.png, prop-<id>.png,
icons-trinkets.png, tex-<name>.png, bg-<name>.png, ev-<id>.png). Needs Pillow and numpy only.

Sprites were rendered on a flat key colour: magenta, or green for purple subjects. The key is measured from the image
border and matched by hue family relative to that measured shade (two renders came back on a dull pink-magenta), the
background connected to the border is flood-filled away, and enclosed pockets of almost exactly the key colour go too.
Edge pixels are despilled a few pixels deep. Unlike a pixel-art game the cutout keeps a soft alpha edge: the figure is
trimmed and shrunk with a premultiplied box filter, so the ink outline anti-aliases cleanly over the sea and sand.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))

SHIPS = ['sloop', 'brig', 'galleon', 'ketch']
LAND = ['gunner', 'cannon', 'harpoon', 'bard']
FOES = ['rowboat', 'shark', 'jelly', 'mermaid', 'siren', 'ghost', 'cutlass', 'monkey', 'crab', 'skeleton']
ELITES = ['brig_e', 'captain_e']
BOSSES = ['blackgill', 'morwenna', 'kraken']
PROPS = ['palm', 'rock', 'reef', 'wreck', 'hoard']
EVENTS = ['bottle', 'bargain', 'gamble', 'castaway', 'wreck', 'brawl']

# Crew face right (toward the sea lanes), foes face left. Checked by eye on a labelled contact sheet at full size:
# only the bard came back turned the wrong way. The view mirrors a sprite when it moves or aims the other way.
FLIP = {'crew-bard'}

# longest side in px. The field is 16x9 tiles; on a 1920 px screen a tile is ~110 CSS px, ~220 device px.
SIZE = {'ship': 288, 'land': 224, 'foe': 224, 'elite': 288, 'boss': 420, 'prop': 224, 'hoard': 288, 'icon': 92}


def key_masks(a):
    """(bg colour, keyish mask, distance-to-key) for an RGB float array."""
    ring = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    bg = np.median(ring, axis=0)
    dist = np.sqrt(((a - bg) ** 2).sum(axis=2))
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    if bg[1] < min(bg[0], bg[2]):                       # magenta family (bright or dull)
        depth = min(bg[0], bg[2]) - bg[1]
        keyish = (np.minimum(r, b) - g) > depth * 0.55
        kind = 'm'
    else:                                               # green
        depth = bg[1] - max(bg[0], bg[2])
        keyish = (g - np.maximum(r, b)) > depth * 0.55
        kind = 'g'
    return bg, keyish, dist, kind


def cutout(img):
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    h, w, _ = a.shape
    bg, keyish, dist, kind = key_masks(a)
    cand = keyish | (dist < 60)
    # flood fill the candidate background from every border pixel (PIL's fill is C, fast enough at 2K)
    m = Image.fromarray((cand * 255).astype(np.uint8), 'L')
    for x in range(0, w, 3):
        for y in (0, h - 1):
            if m.getpixel((x, y)) == 255: ImageDraw.floodfill(m, (x, y), 128)
    for y in range(0, h, 3):
        for x in (0, w - 1):
            if m.getpixel((x, y)) == 255: ImageDraw.floodfill(m, (x, y), 128)
    bgmask = np.asarray(m) == 128
    bgmask |= keyish & (dist < 70)                      # enclosed pockets: between legs, inside a rope loop
    fg = ~bgmask
    rgb = a.copy()
    edge = np.zeros_like(fg)
    for d in range(1, 4):
        edge |= fg & (~np.roll(fg, d, 0) | ~np.roll(fg, -d, 0) | ~np.roll(fg, d, 1) | ~np.roll(fg, -d, 1))
    if kind == 'm':
        lim = rgb[..., 1] + 40
        rgb[..., 0] = np.where(edge, np.minimum(rgb[..., 0], np.maximum(lim, rgb[..., 0] * 0.8)), rgb[..., 0])
        rgb[..., 2] = np.where(edge, np.minimum(rgb[..., 2], lim), rgb[..., 2])
    else:
        lim = np.maximum(rgb[..., 0], rgb[..., 2]) + 25
        rgb[..., 1] = np.where(edge, np.minimum(rgb[..., 1], lim), rgb[..., 1])
    out = np.dstack([np.clip(rgb, 0, 255), fg * 255.0]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def trim(im, pad=2):
    bbox = im.getchannel('A').point(lambda v: 255 if v > 0 else 0).getbbox()
    if not bbox:
        return im
    x0, y0, x1, y1 = bbox
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))


def shrink(im, longest):
    """Downscale an RGBA cutout with premultiplied box filtering; alpha stays soft."""
    s = longest / max(im.width, im.height)
    if s >= 1:
        return im
    w, h = max(1, round(im.width * s)), max(1, round(im.height * s))
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3:4] / 255.0
    pre = np.concatenate([a[..., :3] * al, al * 255.0], axis=2).astype(np.float32)
    chans = [Image.fromarray(pre[..., i]).resize((w, h), Image.BOX) for i in range(4)]
    arr = np.dstack([np.asarray(c) for c in chans])
    alpha = arr[..., 3] / 255.0
    rgb = np.where(alpha[..., None] > 0.004, arr[..., :3] / np.maximum(alpha[..., None], 0.004), 0)
    alpha = np.where(alpha < 0.06, 0, alpha)            # no near-invisible haze around the trim box
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha * 255.0]).astype(np.uint8), 'RGBA')


def save(im, name, q=80):
    path = os.path.join(OUT, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if im.mode == 'RGBA':
        im.save(path, 'WEBP', quality=88, alpha_quality=90, method=6)
    else:
        im.save(path, 'WEBP', quality=q, method=6)
    return path


def sprite(raw, src, dst, size):
    f = os.path.join(raw, src + '.png')
    if not os.path.exists(f):
        print('missing', src); return
    sp = trim(cutout(Image.open(f)))
    if src in FLIP: sp = sp.transpose(Image.FLIP_LEFT_RIGHT)
    save(shrink(sp, size), dst)
    print('ok', dst)


def flat(raw, src, dst, w, h, q=80):
    f = os.path.join(raw, src + '.png')
    if not os.path.exists(f):
        print('missing', src); return
    save(Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS), dst, q)
    print('ok', dst)


def main(raw):
    for c in SHIPS: sprite(raw, f'crew-{c}', f'crew/{c}.webp', SIZE['ship'])
    for c in LAND: sprite(raw, f'crew-{c}', f'crew/{c}.webp', SIZE['land'])
    for e in FOES: sprite(raw, f'foe-{e}', f'foe/{e}.webp', SIZE['foe'])
    for e in ELITES: sprite(raw, f'foe-{e}', f'foe/{e}.webp', SIZE['elite'])
    for e in BOSSES: sprite(raw, f'foe-{e}', f'foe/{e}.webp', SIZE['boss'])
    for p in PROPS: sprite(raw, f'prop-{p}', f'prop/{p}.webp', SIZE['hoard' if p == 'hoard' else 'prop'])
    # icon atlas: 4x4 cells of 96 px; cell order is TRINKETS[].icon and UI_ICONS in js/sim/data/items.js
    f = os.path.join(raw, 'icons-trinkets.png')
    if os.path.exists(f):
        img = Image.open(f)
        W, H = img.size
        cell = 96
        atlas = Image.new('RGBA', (cell * 4, cell * 4), (0, 0, 0, 0))
        for i in range(16):
            r, c = divmod(i, 4)
            crop = img.crop((c * W // 4, r * H // 4, (c + 1) * W // 4, (r + 1) * H // 4))
            ic = shrink(trim(cutout(crop)), SIZE['icon'])
            atlas.paste(ic, (c * cell + (cell - ic.width) // 2, r * cell + (cell - ic.height) // 2), ic)
        save(atlas, 'ui/icons.webp')
        print('ok ui/icons.webp')
    # the field is 16:9, so each texture covers the whole field in one piece: no tiling seams
    flat(raw, 'tex-water', 'tex/water.webp', 1600, 900, 78)
    flat(raw, 'tex-sand', 'tex/sand.webp', 1600, 900, 78)
    flat(raw, 'bg-title', 'bg/title.webp', 1600, 900, 80)
    flat(raw, 'bg-port', 'bg/port.webp', 1280, 720, 78)
    flat(raw, 'bg-chart', 'bg/chart.webp', 1280, 720, 78)
    for e in EVENTS: flat(raw, f'ev-{e}', f'ev/{e}.webp', 640, 480, 80)
    print('wrote', OUT)


if __name__ == '__main__':
    main(sys.argv[1])
