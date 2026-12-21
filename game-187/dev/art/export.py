#!/usr/bin/env python3
"""AETHERIAL GENESIS art pipeline: raw fal renders -> game-187/art/*.webp.

    python3 -I game-187/dev/art/export.py RAW_DIR

RAW_DIR holds the renders named as in dev/art/README.md (god-*.png, hero-*.png, cre-*.png, sheet-a.png, sheet-b.png,
boss-*.png, map-objects.png, map-fortress.png, icons.png, por-heroes.png, por-villagers.png, bg-*.png, terrain.png).
Needs Pillow and numpy only.

The cutout helpers are game-126's (EMBERSPIRE): sprites were rendered on a flat key colour (magenta, green or blue,
whichever the subject does not use); the key is measured from the image border, background connected to the border
is removed by flood fill, floating fragments far from the figure are dropped, and the figure is trimmed and
box-filtered down so the game can draw it 1:1 on a pixel canvas.
"""
import json
import os
import sys
from collections import deque

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))

SHEETS = {
    'a': (3, 2, ['shade_wolf', 'chaos_imp', 'thornling', 'rotwood', 'gargoyle', 'ember_drake']),
    'b': (2, 2, ['crab', 'siren', 'void_hound', 'cultist']),
}
BOSSES = ['elder_blight', 'magma_wyrm', 'leviathan', 'hollow_king', 'lord1', 'lord2', 'lord3']
HEROES = ['warrior', 'mage', 'cleric', 'rogue']
CREATURES = ['stag', 'phoenix', 'dragon', 'owl']
FORMS = ['wisp', 'winged', 'deity']
# Monsters stand on the left and face right; heroes stand on the right and face left. Checked by eye at full size.
FLIP = {'leviathan', 'hollow_king', 'void_hound'}
# map-objects.png, 4x4 in reading order, and the longest side each is drawn at on the 32 px map grid
MAP_OBJ = [('shrine', 30), ('temple', 40), ('village', 32), ('town', 36), ('tree', 34), ('herb', 20), ('deer', 22),
           ('rabbit', 14), ('fox', 18), ('goat', 20), ('camp', 18), ('chest', 16), ('stones', 30), ('party', 28),
           ('tent', 22), ('volcano', 32)]
POR_HEROES = ['warrior', 'mage', 'cleric', 'rogue']
POR_VILLAGERS = ['farmer', 'healer', 'guard', 'elder']
BGS = ['plains', 'forest', 'mountain', 'ocean', 'chaos', 'shrine']
TERRAIN = ['ocean', 'plains', 'forest', 'mountain']

# longest side in game pixels (the battle canvas is 640x360, the map 512x384)
SIZE = {'mon': 96, 'big': 150, 'boss': 196, 'hero': 74, 'cre': 120, 'god': 112, 'icon': 32, 'fort': 52, 'por': 128}
BIG = {'elder_blight', 'magma_wyrm', 'leviathan', 'hollow_king'}


def label(mask):
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    n = 0
    sizes = [0]
    for y0 in range(h):
        row = mask[y0]
        for x0 in np.nonzero(row & (lab[y0] == 0))[0]:
            if lab[y0, x0]:
                continue
            n += 1
            lab[y0, x0] = n
            q = deque([(y0, x0)])
            c = 0
            while q:
                y, x = q.popleft()
                c += 1
                for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n
                        q.append((yy, xx))
            sizes.append(c)
    return lab, sizes


def cutout(img, focus=None):
    """RGBA with the key background removed. Works at a reduced size for the flood fill, then upsamples the mask."""
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    h, w, _ = a.shape
    ring = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    bg = np.median(ring, axis=0)
    dist = np.sqrt(((a - bg) ** 2).sum(axis=2))
    # the key colour drifts across a sheet (cells come back in two shades): measure "keyness" by hue family too
    key = np.argmax(bg)  # 0 r, 1 g, 2 b dominant
    if bg[0] > 150 and bg[2] > 150 and bg[1] < 120:          # magenta family
        keyish = (np.minimum(a[..., 0], a[..., 2]) - a[..., 1]) > 90
    elif bg[1] > 150 and bg[0] < 140 and bg[2] < 140:       # green
        keyish = (a[..., 1] - np.maximum(a[..., 0], a[..., 2])) > 90
    elif bg[2] > 150 and bg[0] < 120 and bg[1] < 140:       # blue
        keyish = (a[..., 2] - np.maximum(a[..., 0], a[..., 1])) > 110
    else:
        keyish = dist < 40
    cand = keyish | (dist < 50)
    # flood fill the candidate background from the border
    lab, sizes = label(cand)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgmask = np.isin(lab, list(border))
    # enclosed pockets of almost exactly the key colour (between legs, inside wings)
    bgmask |= (keyish & (dist < 70))
    # larger enclosed pockets that are clearly key-coloured (inside a necklace loop, under an arch of wings)
    plab, psizes = label(keyish & ~bgmask)
    big_pockets = [i for i in range(1, len(psizes)) if psizes[i] >= 0.0015 * h * w]
    if big_pockets:
        bgmask |= np.isin(plab, big_pockets)
    fg = ~bgmask
    # drop specks and floating fragments (labels, smears) far from the main figure
    flab, fsizes = label(fg)
    if len(fsizes) > 1:
        big = int(np.argmax(fsizes[1:])) + 1
        if focus:
            # in a sheet cell searched with a margin: the biggest figure whose centre lies in the cell itself
            fx0, fy0, fx1, fy1 = focus
            best = 0
            for i in range(1, len(fsizes)):
                if fsizes[i] <= best or fsizes[i] < 50:
                    continue
                ys, xs = np.nonzero(flab == i)
                cy, cx = ys.mean(), xs.mean()
                if fx0 <= cx < fx1 and fy0 <= cy < fy1:
                    best, big = fsizes[i], i
        ys, xs = np.nonzero(flab == big)
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        my, mx = (y1 - y0) * 0.12 + 4, (x1 - x0) * 0.12 + 4
        keep = np.zeros(len(fsizes), bool)
        keep[big] = True
        for i in range(1, len(fsizes)):
            if i == big or fsizes[i] < fsizes[big] * 0.002:
                continue
            ys, xs = np.nonzero(flab == i)
            inside = ys.min() >= y0 - my and ys.max() <= y1 + my and xs.min() >= x0 - mx and xs.max() <= x1 + mx
            if inside and fsizes[i] >= 6:
                keep[i] = True
        fg = keep[flab]
    # despill: pull the key colour out of edge pixels
    rgb = a.copy()
    edge = np.zeros_like(fg)
    for d in range(1, 5):   # a band a few pixels deep, so soft glows lose their key-coloured fringe too
        edge |= fg & (~np.roll(fg, d, 0) | ~np.roll(fg, -d, 0) | ~np.roll(fg, d, 1) | ~np.roll(fg, -d, 1))
    if bg[0] > 150 and bg[2] > 150 and bg[1] < 120:
        lim = rgb[..., 1] + 30
        rgb[..., 0] = np.where(edge, np.minimum(rgb[..., 0], lim), rgb[..., 0])
        rgb[..., 2] = np.where(edge, np.minimum(rgb[..., 2], lim), rgb[..., 2])
    elif bg[1] > 150:
        lim = np.maximum(rgb[..., 0], rgb[..., 2]) + 20
        rgb[..., 1] = np.where(edge, np.minimum(rgb[..., 1], lim), rgb[..., 1])
    elif bg[2] > 150:
        lim = np.maximum(rgb[..., 0], rgb[..., 1]) + 20
        rgb[..., 2] = np.where(edge, np.minimum(rgb[..., 2], lim), rgb[..., 2])
    out = np.dstack([np.clip(rgb, 0, 255), fg * 255.0]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def trim(im, pad=0):
    bbox = im.getchannel('A').point(lambda v: 255 if v > 0 else 0).getbbox()
    if not bbox:
        return im
    x0, y0, x1, y1 = bbox
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))


def shrink(im, longest):
    """Downscale an RGBA cutout to `longest` px on its long side with premultiplied box filtering, then harden alpha."""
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
    rgb = np.where(alpha[..., None] > 0.01, arr[..., :3] / np.maximum(alpha[..., None], 0.01), 0)
    hard = (alpha > 0.45) * 255.0
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), hard]).astype(np.uint8), 'RGBA')


def save(im, name, **kw):
    path = os.path.join(OUT, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if im.mode == 'RGBA':
        im.save(path, 'WEBP', lossless=True, method=6)
    else:
        im.save(path, 'WEBP', quality=kw.get('q', 82), method=6)
    return path


def grid_cells(img, cols, rows, margin=0.0):
    """Each cell of a sheet, searched with a margin into its neighbours (big figures spill over the lines).
    Yields (crop, focus) where focus is the cell's own rectangle inside the crop."""
    w, h = img.size
    for r in range(rows):
        for c in range(cols):
            x0, y0, x1, y1 = c * w // cols, r * h // rows, (c + 1) * w // cols, (r + 1) * h // rows
            mx, my = int((x1 - x0) * margin), int((y1 - y0) * margin)
            X0, Y0, X1, Y1 = max(0, x0 - mx), max(0, y0 - my), min(w, x1 + mx), min(h, y1 + my)
            yield img.crop((X0, Y0, X1, Y1)), (x0 - X0, y0 - Y0, x1 - X0, y1 - Y0)




def sprite(raw, f, size, flip=False, by_height=False):
    sp = trim(cutout(Image.open(os.path.join(raw, f))))
    if flip:
        sp = sp.transpose(Image.FLIP_LEFT_RIGHT)
    if by_height:
        size = max(sp.width, sp.height) * size / sp.height
    return shrink(sp, size)


def main(raw):
    meta = {}
    have = lambda n: os.path.exists(os.path.join(raw, n))
    put = lambda im, name: (save(im, name), meta.__setitem__(name[:-5], [im.width, im.height]))
    for key, (cols, rows, ids) in SHEETS.items():
        img = Image.open(os.path.join(raw, f'sheet-{key}.png'))
        for i, (cell, focus) in enumerate(grid_cells(img, cols, rows, margin=0.2)):
            sp = trim(cutout(cell, focus))
            if ids[i] in FLIP:
                sp = sp.transpose(Image.FLIP_LEFT_RIGHT)
            put(shrink(sp, SIZE['mon']), f'mon/{ids[i]}.webp')
    for b in BOSSES:
        put(sprite(raw, f'boss-{b}.png', SIZE['big' if b in BIG else 'boss'], b in FLIP), f'mon/{b}.webp')
    for h in HEROES:
        put(sprite(raw, f'hero-{h}.png', SIZE['hero'], h in FLIP, by_height=True), f'hero/{h}.webp')
    for c in CREATURES:
        put(sprite(raw, f'cre-{c}.png', SIZE['cre']), f'cre/{c}.webp')
    for g in FORMS:
        im = sprite(raw, f'god-{g}.png', SIZE['god'])
        put(im, f'god/{g}.webp')
        # the small form hovers over the map
        put(sprite(raw, f'god-{g}.png', 40 if g != 'wisp' else 22), f'god/{g}-s.webp')
    put(sprite(raw, 'map-fortress.png', SIZE['fort']), 'map/fortress.webp')
    img = Image.open(os.path.join(raw, 'map-objects.png'))
    for i, (cell, focus) in enumerate(grid_cells(img, 4, 4, margin=0.1)):
        name, size = MAP_OBJ[i]
        put(shrink(trim(cutout(cell, focus)), size), f'map/{name}.webp')
    # icons: one 4x4 atlas of 32 px cells, each icon centred
    img = Image.open(os.path.join(raw, 'icons.png'))
    atlas = Image.new('RGBA', (SIZE['icon'] * 4, SIZE['icon'] * 4), (0, 0, 0, 0))
    for i, (cell, focus) in enumerate(grid_cells(img, 4, 4, margin=0.05)):
        ic = shrink(trim(cutout(cell, focus)), SIZE['icon'] - 2)
        n = SIZE['icon']
        atlas.paste(ic, ((i % 4) * n + (n - ic.width) // 2, (i // 4) * n + (n - ic.height) // 2), ic)
    put(atlas, 'ui/icons.webp')
    # portraits: 2x2 sheets cut into four squares (a few px inset so no neighbour's edge shows)
    for f, names in (('por-heroes.png', POR_HEROES), ('por-villagers.png', POR_VILLAGERS)):
        img = Image.open(os.path.join(raw, f)).convert('RGB')
        w, h = img.size
        for i, n in enumerate(names):
            x0, y0 = (i % 2) * w // 2, (i // 2) * h // 2
            ins = w // 80
            cell = img.crop((x0 + ins, y0 + ins, x0 + w // 2 - ins, y0 + h // 2 - ins))
            save(cell.resize((SIZE['por'], SIZE['por']), Image.BOX), f'por/{n}.webp', q=84)
    for b in BGS:
        save(Image.open(os.path.join(raw, f'bg-{b}.png')).convert('RGB').resize((640, 360), Image.BOX), f'bg/{b}.webp', q=80)
    save(Image.open(os.path.join(raw, 'bg-title.png')).convert('RGB').resize((1280, 720), Image.BOX), 'bg/title.webp', q=82)
    # terrain: 2x2 seamless textures, each cut to 128 px (4 map tiles of 32) and made to wrap by a mirrored cross-fade
    img = Image.open(os.path.join(raw, 'terrain.png')).convert('RGB')
    w, h = img.size
    tex = Image.new('RGB', (128 * 4, 128))
    for i, n in enumerate(TERRAIN):
        x0, y0 = (i % 2) * w // 2, (i // 2) * h // 2
        ins = w // 64
        t = img.crop((x0 + ins, y0 + ins, x0 + w // 2 - ins, y0 + h // 2 - ins)).resize((128, 128), Image.BOX)
        tex.paste(wrap(t), (i * 128, 0))
    save(tex, 'map/terrain.webp', q=86)
    with open(os.path.join(OUT, 'sprites.json'), 'w') as fh:
        json.dump(meta, fh, indent=0, sort_keys=True)
    print('wrote', OUT, len(meta), 'sprites')


def wrap(t):
    """Make a texture tile seamlessly: blend it with a copy shifted by half, weighted toward the copy at the edges."""
    a = np.asarray(t).astype(np.float32)
    n = a.shape[0]
    s = np.roll(np.roll(a, n // 2, 0), n // 2, 1)
    d = np.abs(np.arange(n) - (n - 1) / 2) / ((n - 1) / 2)          # 0 centre .. 1 edge
    wx = np.clip((d - 0.55) / 0.45, 0, 1)
    wgt = np.maximum(wx[None, :], wx[:, None])[..., None]
    return Image.fromarray((a * (1 - wgt) + s * wgt).astype(np.uint8))


if __name__ == '__main__':
    main(sys.argv[1])
