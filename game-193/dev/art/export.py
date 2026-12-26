#!/usr/bin/env python3
"""Ink Against the Void art pipeline: raw fal renders -> game-193/art/**.webp

    python3 -I game-193/dev/art/export.py RAW_DIR

RAW_DIR holds the renders named as in dev/art/README.md. Needs Pillow, numpy and scipy.
Puppets were painted on a flat magenta-ish key. The key is measured from the cell's own border (it drifts between
sheets and even between cells), everything key-coloured and connected to the border goes, enclosed pockets go, the
biggest figure whose centre is in the cell is kept, and the cut edge is feathered: the cream paper border around each
puppet means the feather never eats ink.
"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
SHEETS = {
    'sheet-1': (3, 2, ['kappa', 'kasa', 'wisp', 'jackalope', 'domovoi', 'nian']),
    'sheet-2': (3, 2, ['duende', 'tsuchigumo', 'cusith', 'kitsunebi', None, 'leshy']),
    'sheet-3': (3, 2, ['kelpie', 'draugr', 'karkinos', 'ahuizotl', None, 'umibozu']),
    'sheet-4': (3, 2, ['ghoul', None, 'scorpionman', 'salamander', 'sphinx', 'ifrit']),
    'sheet-5': (3, 2, ['yeti', 'yukionna', 'krampus', 'strix', 'griffin', 'fenrir']),
    'sheet-6': (3, 2, ['jiangshi', 'camazotz', 'banshee', 'gargoyle', 'dullahan', 'orochi']),
    'sheet-7': (3, 2, ['doll', 'moth', 'unfinished', 'crane', 'shadow', 'void1']),
    'sheet-fix': (3, 1, ['tikbalang', 'siren', 'manticore']),
    'sheet-party': (3, 2, ['mei', 'oye', 'killa', 'sunniva', 'idris', 'shiori']),
}
# foes must face LEFT (the party stands on the left and faces right): these were painted the other way
FLIP = {'kappa', 'jackalope', 'kasa', 'domovoi', 'duende', 'kitsunebi', 'kelpie', 'ahuizotl', 'siren', 'ghoul',
        'scorpionman', 'sphinx', 'yeti', 'yukionna', 'griffin', 'jiangshi', 'camazotz', 'gargoyle', 'dullahan',
        'crane', 'shadow', 'tikbalang', 'karkinos'}
BIG = {'nian', 'leshy', 'umibozu', 'ifrit', 'fenrir', 'orochi', 'void1', 'void2'}
CAPTIONS = {'sheet-5': [(850, 893), (1622, 1668)]}   # rows of caption text this sheet came back with


def cut(img, focus=None):
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    h, w, _ = a.shape
    fx0, fy0, fx1, fy1 = focus or (0, 0, w, h)
    cell = a[fy0:fy1, fx0:fx1]
    k = 14
    ring = np.concatenate([cell[k:k + 8].reshape(-1, 3), cell[-k - 8:-k].reshape(-1, 3), cell[:, k:k + 8].reshape(-1, 3), cell[:, -k - 8:-k].reshape(-1, 3)])
    ringk = ring[(np.minimum(ring[:, 0], ring[:, 2]) - ring[:, 1]) > 45]
    bg = np.median(ringk if len(ringk) > 50 else ring, axis=0)
    keyness = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    kbg = min(bg[0], bg[2]) - bg[1]
    dist = np.sqrt(((a - bg) ** 2).sum(2))
    isbg = (dist < 62) | (keyness > kbg * 0.62)
    lab, n = nd.label(isbg)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    size = nd.sum(isbg, lab, np.arange(n + 1))
    big = np.nonzero(size > 0.0002 * h * w)[0]
    bgm = np.isin(lab, np.union1d(edge[edge > 0], big[big > 0]))
    fg = nd.binary_opening(~bgm, iterations=2)
    fl, m = nd.label(fg)
    if m > 1:
        idx = np.arange(1, m + 1)
        s = nd.sum(fg, fl, idx)
        c = nd.center_of_mass(fg, fl, idx)
        o = nd.find_objects(fl)
        ok = [i for i in range(m) if fy0 <= c[i][0] < fy1 and fx0 <= c[i][1] < fx1
              and not (o[i][0].stop - o[i][0].start < 14 or o[i][1].stop - o[i][1].start < 14)]
        best = max(ok, key=lambda i: s[i])
        by, bx = o[best]
        my, mx = (by.stop - by.start) * .1, (bx.stop - bx.start) * .16
        keep = [best + 1]
        for i in range(m):
            if i == best or s[i] < s[best] * .0008:
                continue
            y, x = o[i]
            hh, ww = y.stop - y.start, x.stop - x.start
            # a cell line, or a piece of the neighbour that the search margin cut through
            thin = min(hh, ww) < 12 or max(hh, ww) > 18 * min(hh, ww)
            if focus and ((x.start < 6 and fx0 > 0) or (x.stop > w - 6 and fx1 < w) or (y.start < 6 and fy0 > 0) or (y.stop > h - 6 and fy1 < h)):
                continue
            if not thin and y.start >= by.start - my and y.stop <= by.stop + my and x.start >= bx.start - mx and x.stop <= bx.stop + mx:
                keep.append(i + 1)
        fg = np.isin(fl, keep)
    fg = nd.binary_erosion(fg, iterations=2)
    al = np.clip(nd.gaussian_filter(fg.astype(np.float32), 1.1) * 1.15, 0, 1)
    rgb = a.copy()                                         # despill a band at the cut
    band = fg & ~nd.binary_erosion(fg, iterations=7)
    lim = rgb[..., 1] + 26
    for ch in (0, 2):
        rgb[..., ch] = np.where(band | (al < 1), np.minimum(rgb[..., ch], lim), rgb[..., ch])
    im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype(np.uint8), 'RGBA')
    return im.crop(im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox())


def fit(im, longest):
    s = longest / max(im.size)
    if s >= 1:
        return im
    p = im.convert('RGBa').resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    return p.convert('RGBA')


def save(im, name, q=86):
    path = os.path.join(OUT, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, 'WEBP', quality=q, method=6)


def cells(img, cols, rows, m=0.18):
    w, h = img.size
    for r in range(rows):
        for c in range(cols):
            x0, y0, x1, y1 = c * w // cols, r * h // rows, (c + 1) * w // cols, (r + 1) * h // rows
            mx, my = int((x1 - x0) * m), int((y1 - y0) * m)
            X0, Y0, X1, Y1 = max(0, x0 - mx), max(0, y0 - my), min(w, x1 + mx), min(h, y1 + my)
            yield img.crop((X0, Y0, X1, Y1)), (x0 - X0, y0 - Y0, x1 - X0, y1 - Y0)


def main(raw):
    P = lambda n: os.path.join(raw, n + '.png')
    with ProcessPoolExecutor() as ex:                      # one process per picture: about 40 s instead of four minutes
        jobs = [ex.submit(sheet, raw, f) for f in SHEETS] + [ex.submit(single, raw, k) for k in SINGLES] + [ex.submit(builds, raw, t) for t in (1, 2, 3)] + [ex.submit(rest, raw)]
        meta = {}
        for j in jobs:
            meta.update(j.result() or {})
    json.dump(meta, open(os.path.join(OUT, 'pup.json'), 'w'), sort_keys=True)
    with open(os.path.join(OUT, '..', 'js', 'view', 'pupsize.js'), 'w') as fh:
        fh.write('// written by dev/art/export.py: the size of every puppet in art/pup\nexport const PUP = ' + json.dumps(meta, sort_keys=True) + ';\n')
    print(len(meta), 'puppets ->', OUT)


SINGLES = {'void2': ('boss-void', 1000), **{'hero-' + h: ('hero-' + h, 520) for h in ['boy', 'disciple', 'master', 'warrior', 'healer']}}


def put(meta, im, key, size):
    im = fit(im, size)
    save(im, f'pup/{key}.webp')
    meta[key] = [im.width, im.height]


def single(raw, k):
    meta = {}
    f, size = SINGLES[k]
    put(meta, cut(Image.open(os.path.join(raw, f + '.png'))), k, size)
    return meta


def sheet(raw, f):
    P = lambda n: os.path.join(raw, n + '.png')
    meta = {}
    cols, rows, ids = SHEETS[f]
    if True:
        img = Image.open(P(f)).convert('RGB')
        for y0, y1 in CAPTIONS.get(f, []):
            img.paste(img.getpixel((6, y0)), (0, y0, img.width, y1))
        for key, (cell, focus) in zip(ids, cells(img, cols, rows)):
            if not key:
                continue
            im = cut(cell, focus)
            if key in FLIP:
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            put(meta, im, key, 620 if key in BIG else 460)
    return meta


def builds(raw, t):
    P = lambda n: os.path.join(raw, n + '.png')
    if True:
        img = Image.open(P(f'build-{t}')).convert('RGB')
        for key, (cell, focus) in zip(['shrine', 'forge', 'garden', 'mill', 'wood', 'scribe', 'dojo', 'grove'], cells(img, 4, 2)):
            save(fit(cut(cell, focus), 300), f'build/{key}{t}.webp')


def rest(raw):
    P = lambda n: os.path.join(raw, n + '.png')
    for b in ['1', '2', '3', '4', '5', '6', '7', 'home', 'camp', 'title', 'end-warrior', 'end-healer', 'end-middle']:
        im = Image.open(P('bg-' + b)).convert('RGB')
        w, h = im.size
        c = {'3': .035, '4': .04, 'title': .03, 'end-warrior': .03}.get(b, 0)
        im = im.crop((int(w * c), int(h * c), int(w * (1 - c)), int(h * (1 - c))))
        if b == '7':
            im = im.crop((0, int(h * .11), w, h))
        im.thumbnail((1600, 900), Image.LANCZOS)
        save(im, f'bg/{b}.webp', 80)
    im = Image.open(P('bg-map')).convert('RGB')
    im.thumbnail((2000, 900), Image.LANCZOS)
    save(im, 'bg/map.webp', 82)
    for c in ['mei', 'oye', 'killa', 'sunniva', 'idris', 'shiori']:
        im = Image.open(P('wed-' + c)).convert('RGB')
        save(im, f'bg/wed-{c}.webp', 82)
    for p in ['hero', 'hero-warrior', 'hero-healer', 'anansi', 'shou'] + [c + s for c in ['mei', 'oye', 'killa', 'sunniva', 'idris', 'shiori'] for s in ('', '-warm')]:
        im = Image.open(P('por-' + p)).convert('RGB')
        if p == 'killa':                                   # painted on a sheet laid over another: keep the inner sheet
            im = im.crop((175, 60, 850, 735))
        save(im.resize((480, 480), Image.LANCZOS), f'por/{p}.webp', 82)
    # icon sheets: cream cells -> ink with alpha from darkness/saturation, so an icon sits on any paper
    names = [['willow', 'thorn', 'lotus', 'gust', 'flame', 'feather', 'lantern', 'meteor', 'mountain', 'boulder', 'shell', 'fist', 'slash', 'bell', 'needles', 'crescent'],
             ['wave', 'drop', 'snow', 'harpoon', 'ink', 'scroll', 'tail', 'circle', 'helmet', 'swords', 'tiger', 'sunfist', 'hands', 'halo', 'crane', 'cup'],
             ['herb', 'timber', 'ore', 'grain', 'coin', 'karma', 'page', 'inkstone', 'tea', 'meal', 'charm', 'incense', 'snip', 'lamp', 'mask', 'heart']]
    for s, ns in enumerate(names):
        img = Image.open(P(f'icons-{s + 1}')).convert('RGB')
        for n, (cell, _) in zip(ns, cells(img, 4, 4, 0)):
            w, h = cell.size
            cell = cell.crop((int(w * .17), int(h * .15), int(w * .84), int(h * .85))) if s != 2 else cell.crop((int(w * .16), int(h * .15), int(w * .87), int(h * .84)))
            a = np.asarray(cell).astype(np.float32)
            bg = np.median(np.concatenate([a[:5].reshape(-1, 3), a[-5:].reshape(-1, 3), a[:, :5].reshape(-1, 3), a[:, -5:].reshape(-1, 3)]), axis=0)
            d = np.abs(a - bg).max(2)
            al = np.clip((d - 14) / 46, 0, 1)
            al = np.maximum(al, nd.binary_fill_holes(al > .5) * 1.0) if n in ('karma', 'lamp', 'meal', 'mask', 'tea', 'coin', 'page', 'shell', 'crane', 'lantern', 'cup', 'grain') else al
            rgb = np.where(al[..., None] > .02, (a - bg * (1 - al[..., None])) / np.maximum(al[..., None], .02), 0)
            im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype(np.uint8), 'RGBA')
            bb = im.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()
            im = fit(im.crop(bb), 116)
            sq = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
            sq.paste(im, ((128 - im.width) // 2, (128 - im.height) // 2))
            save(sq, f'icon/{n}.webp', 88)
    # theatre: pieces of the proscenium
    fr = Image.open(P('frame')).convert('RGB')
    w, h = fr.size
    save(fr.crop((int(w * .116), int(h * .03), int(w * .886), int(h * .20))), 'stage/beam.webp', 86)
    save(fr.crop((int(w * .1225), int(h * .23), int(w * .1555), int(h * .79))), 'stage/post.webp', 86)
    save(fr.crop((int(w * .116), int(h * .848), int(w * .886), int(h * .985))), 'stage/lip.webp', 86)
    im = Image.open(P('curtain')).convert('RGB')
    save(im.crop((0, 0, im.width // 2 - 4, im.height)), 'stage/curtain.webp', 84)


if __name__ == '__main__':
    main(sys.argv[1])
