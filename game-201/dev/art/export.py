#!/usr/bin/env python3
"""export.py: raw fal paintings (raw/, see get.sh) -> game-201/art/*.webp and js/view/atlas.js.

    sh game-201/dev/art/get.sh
    python3 game-201/dev/art/export.py          # needs Pillow, numpy and scipy

Figures were painted on flat green or magenta. The key is unmixed into soft alpha (so glows and hair edges stay soft),
but only where it is connected to pure background: a green slime inside King Jelly's belly stays opaque. Each sheet's
figures are found as blobs, small loose parts join the nearest figure, captions the model added are dropped, and every
pose of a character is packed into one strip at one scale with its feet as the anchor, so poses don't slide.
"""
import json
import os
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
GAME = os.path.normpath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(GAME, 'art')
ATLAS = {}


def key(name):
    """RGBA float array with the flat background unmixed."""
    kept = os.path.join(HERE, name + '.webp')                 # ElevenLabs sheets: their links expire, so they live here
    im = Image.open(kept if os.path.exists(kept) else os.path.join(RAW, name + '.png'))
    if im.mode == 'RGBA' and im.getpixel((2, 2))[3] == 0:     # it came with real transparency: nothing to unmix
        return np.asarray(im).astype(np.float32)
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    ring = np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3), a[:, :8].reshape(-1, 3)])
    bg = np.median(ring, axis=0)
    k = a[..., 1] - np.maximum(a[..., 0], a[..., 2]) if bg[1] > 150 else np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    kbg = np.median(k[:8])
    semi, pure = k > .07 * kbg, k > .82 * kbg
    lab, n = nd.label(semi)
    has = np.zeros(n + 1, bool)
    has[np.unique(lab[pure])] = True
    has[0] = False
    out = has[lab]
    al = np.where(out, 1 - np.clip(k / (kbg * .93), 0, 1), 1.0)
    al[al < .05] = 0
    rgb = np.where(al[..., None] > 0, (a - (1 - al[..., None]) * bg) / np.maximum(al[..., None], .05), 0)
    # what is left of the key on the rim
    rim = nd.binary_dilation(out, iterations=2) & (al > 0)
    if bg[1] > 150:
        rgb[..., 1] = np.where(rim, np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]) + 6), rgb[..., 1])
    else:
        for c in (0, 2):
            rgb[..., c] = np.where(rim, np.minimum(rgb[..., c], np.maximum(rgb[..., 1], np.minimum(rgb[..., 0], rgb[..., 2]) - 40) + 90), rgb[..., c])
    return np.dstack([np.clip(rgb, 0, 255), al * 255])


def figures(a, rows, loose=True, reach=.12):
    """The figures of a sheet, reading order. rows = how many stand in each row."""
    lab, n = nd.label(a[..., 3] > 40)
    box = nd.find_objects(lab)
    area = nd.sum_labels(np.ones_like(lab), lab, range(1, n + 1))
    big = sorted(np.argsort(-area)[:sum(rows)], key=lambda i: (box[i][0].start + box[i][0].stop) / 2)
    order, p = [], 0
    for r in rows:
        order += sorted(big[p:p + r], key=lambda i: (box[i][1].start + box[i][1].stop) / 2)
        p += r
    keep = {i: [i] for i in order}
    lum = a[..., :3].mean(axis=2)
    pad = reach * a.shape[0]
    if loose:
        for i in range(n):
            if i in keep or area[i] < 30:
                continue
            m = lab[box[i]] == i + 1
            h = box[i][0].stop - box[i][0].start
            if lum[box[i]][m].mean() < 45 and h < .05 * a.shape[0]:
                continue                                    # a letter of a caption
            cy, cx = (box[i][0].start + box[i][0].stop) / 2, (box[i][1].start + box[i][1].stop) / 2

            def gap(j):
                y, x = box[j]
                return max(y.start - cy, cy - y.stop, 0) + max(x.start - cx, cx - x.stop, 0)
            j = min(order, key=gap)
            if gap(j) < pad:
                keep[j].append(i)
    out = []
    for j in order:
        ids = [i + 1 for i in keep[j]]
        y0, y1 = min(box[i - 1][0].start for i in ids), max(box[i - 1][0].stop for i in ids)
        x0, x1 = min(box[i - 1][1].start for i in ids), max(box[i - 1][1].stop for i in ids)
        g = 14
        s = (slice(max(0, y0 - g), y1 + g), slice(max(0, x0 - g), x1 + g))
        crop = a[s].copy()
        others = np.isin(lab[s], ids)
        near = nd.binary_dilation(others, iterations=12)      # keep the soft glow round the kept parts
        other = (lab[s] > 0) & ~others
        crop[..., 3] = np.where(near & ~other, crop[..., 3], 0)
        body = lab[s] == j + 1
        out.append((crop, body))
    return out


def small(crop, s):
    h, w = crop.shape[:2]
    al = crop[..., 3:4] / 255
    pre = np.dstack([crop[..., :3] * al, crop[..., 3]]).astype(np.float32)
    sz = (max(1, round(w * s)), max(1, round(h * s)))
    r = np.dstack([np.asarray(Image.fromarray(pre[..., i]).resize(sz, Image.LANCZOS)) for i in range(4)])
    al = np.clip(r[..., 3:4], 0, 255)
    rgb = np.where(al > 2, r[..., :3] / np.maximum(al / 255, .008), 0)
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.where(al > 2, al, 0)]).astype(np.uint8), 'RGBA')


def pack(name, frames, q=88):
    """frames: [(pose, image, ax, ay)] -> one strip; the anchor is where the feet stand."""
    W, H = sum(f[1].width + 2 for f in frames), max(f[1].height for f in frames)
    im, x, meta = Image.new('RGBA', (W, H)), 0, {}
    for pose, f, ax, ay in frames:
        im.paste(f, (x, 0))
        meta[pose] = [x, 0, f.width, f.height, round(ax), round(ay)]
        x += f.width + 2
    os.makedirs(OUT, exist_ok=True)
    im.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=q, method=6)
    ATLAS[name] = meta


def anchored(crop, body, s, flip=False):
    ys, xs = np.nonzero(body)
    y1 = ys.max()
    feet = xs[ys > y1 - .2 * (y1 - ys.min())]
    ax, ay = (feet.min() + feet.max()) / 2, y1
    im = small(crop, s)
    if flip:
        im, ax = im.transpose(Image.FLIP_LEFT_RIGHT), crop.shape[1] - ax
    return im, ax * s, ay * s


def sheet(raw, name, rows, picks, height, ref=0, flip=(), drop=(), q=88):
    """picks: {pose: figure index}; height: px of figure `ref`."""
    a = key(raw)
    fig = figures(a, rows)
    bare = figures(a, rows, loose=False) if drop else fig
    ys = np.nonzero(fig[ref][1])[0]
    s = height / (ys.max() - ys.min())
    fr = []
    for pose, i in picks.items():
        crop, body = (bare if pose in drop else fig)[i]
        fr.append((pose, *anchored(crop, body, s, pose in flip or flip is True)))
    pack(name, fr, q)


def more(g, rows, picks, ref, sly):
    """The second sheet of a girl: hurt and dizzy at the size of her first sheet, and a strip of four faces."""
    fig = figures(key('more-' + g), rows, reach=.05)
    ys = np.nonzero(fig[ref][1])[0]
    tall = ys.max() - ys.min()
    s, tall0 = 330 / tall, tall
    pack(g + '-2', [(p, *anchored(*fig[i], s)) for p, i in picks.items() if p in ('hurt', 'down')])
    strip = Image.new('RGBA', (1040, 260))
    for k, i in enumerate((picks['happy'], picks['worried'], picks['cross'], sly)):
        crop, body = fig[i]
        ys, xs = np.nonzero(body)
        tall = tall0
        if k == 3 and g == 'bella':                                # her sly face came out cross, so it was painted again
            crop, body = figures(key('smirk-bella'), [1])[0]
            ys, xs = np.nonzero(body)
            tall = ys.max() - ys.min()
        h = int(.6 * tall)
        top = ys.min()
        head = xs[ys < top + .42 * tall]
        cx = (head.min() + head.max()) / 2
        part = crop[max(0, top - 6):top + h].copy()
        cols = np.nonzero((part[..., 3] > 60).any(axis=0))[0]
        side = max(cx - cols.min(), cols.max() - cx)               # long hair has to fit as well
        z = min(254 / h, 1.16 * 130 / side if g == 'sylvie' else 129 / side, 254 / h)
        im = small(part, z)
        x = round(130 - cx * z)
        cell = Image.new('RGBA', (260, 260))
        cell.paste(im, (x, 260 - im.height))
        strip.paste(cell, (k * 260, 0))
    strip.save(os.path.join(OUT, 'face-' + g + '.webp'), 'WEBP', quality=86, method=6)


def faces(g, bust):
    """Happy, worried, cross and sly from a sheet made for it (its top row). bust: how much of a whole figure is painted."""
    fig = figures(key('faces-' + g), [4, 4], loose=False)[:4]
    strip = Image.new('RGBA', (1040, 260))
    for k, (crop, body) in enumerate(fig):
        ys, xs = np.nonzero(body)
        tall = (ys.max() - ys.min()) / bust
        h, top = int(.58 * tall), ys.min()
        head = xs[ys < top + .36 * tall]
        cx = (head.min() + head.max()) / 2
        part = crop[max(0, top - 6):top + h]
        z = min(254 / h, 1.12 * 130 / max(cx - head.min(), head.max() - cx))
        im = small(part, z)
        cell = Image.new('RGBA', (260, 260))
        cell.paste(im, (round(130 - cx * z), 260 - im.height))
        strip.paste(cell, (k * 260, 0))
    strip.save(os.path.join(OUT, 'face-' + g + '.webp'), 'WEBP', quality=86, method=6)


def icons2():
    names = 'squad gift book fight tent star popper sun moon fast robot hand hp shield burst dizzy boom sugar apple lemon rosette crown hat key'.split()
    a = key('icons-2')
    h, w = a.shape[0] // 4, a.shape[1] // 6
    os.makedirs(os.path.join(OUT, 'ic'), exist_ok=True)
    fr = []
    for i, nm in enumerate(names):
        c = a[i // 6 * h:(i // 6 + 1) * h, i % 6 * w:(i % 6 + 1) * w]
        ys, xs = np.nonzero(c[..., 3] > 20)
        c = c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        im = small(c, 92 / max(c.shape[:2]))
        cell = Image.new('RGBA', (96, 96))
        cell.paste(im, ((96 - im.width) // 2, (96 - im.height) // 2))
        cell.save(os.path.join(OUT, 'ic', nm + '.webp'), 'WEBP', quality=90, method=6)
        fr.append((nm, cell, 48, 48))
    pack('icons2', fr, 90)


def icons3():
    names = 'balloon sight cardback cone prize whistle target spark trophy dress masks bell'.split()
    a = key('icons-3')
    h, w = a.shape[0] // 3, a.shape[1] // 4
    fr = []
    for i, nm in enumerate(names):
        c = a[i // 4 * h:(i // 4 + 1) * h, i % 4 * w:(i % 4 + 1) * w]
        ys, xs = np.nonzero(c[..., 3] > 20)
        c = c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        im = small(c, 158 / max(c.shape[:2]))
        cell = Image.new('RGBA', (160, 160))
        cell.paste(im, ((160 - im.width) // 2, (160 - im.height) // 2))
        cell.resize((96, 96), Image.LANCZOS).save(os.path.join(OUT, 'ic', nm + '.webp'), 'WEBP', quality=90, method=6)
        fr.append((nm, cell, 80, 80))
    pack('icons3', fr, 90)


def icons5():
    names = {'clockhand': 0, 'dial': 1, 'glass': 2, 'lemonade': 4, 'lollipop': 6, 'deadlamp': 7}
    fig = figures(key('icons-5'), [4, 4], loose=False)
    fr = []
    for nm, i in names.items():
        c = fig[i][0].copy()
        if nm == 'clockhand':                                      # gold on gold cannot be read: the hand is deep red
            c[..., :3] = np.clip(c[..., :3] * np.array([.85, .22, .25]), 0, 255).astype(c.dtype)
        ys, xs = np.nonzero(c[..., 3] > 20)
        c = c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        im = small(c, 158 / (max(c.shape[:2]) * (2 if nm == 'clockhand' else 1)))
        cell = Image.new('RGBA', (160, 160))                       # the hand turns about its hub, so that lies in the middle
        cell.paste(im, ((160 - im.width) // 2, 80 - round(im.height * .88) if nm == 'clockhand' else (160 - im.height) // 2))
        cell.resize((96, 96), Image.LANCZOS).save(os.path.join(OUT, 'ic', nm + '.webp'), 'WEBP', quality=90, method=6)
        fr.append((nm, cell, 80, 80))
    pack('icons5', fr, 90)


def icons4():
    """A lantern and the little Prince, cut out of bigger paintings."""
    fr = []
    for nm, raw, box in (('lantern', 'booth-lantern', (.113, .196, .168, .29)), ('puppet', 'girl-anaya', (.178, .31, .232, .475))):
        a = key(raw)
        h, w = a.shape[:2]
        c = a[int(box[1] * h):int(box[3] * h), int(box[0] * w):int(box[2] * w)]
        lab, n = nd.label(c[..., 3] > 60)
        big = 1 + int(np.argmax(nd.sum_labels(np.ones_like(lab), lab, range(1, n + 1))))
        c = c.copy()
        c[..., 3] = np.where(nd.binary_dilation(lab == big, iterations=3), c[..., 3], 0)
        ys, xs = np.nonzero(c[..., 3] > 20)
        c = c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        im = small(c, 126 / max(c.shape[:2]))
        cell = Image.new('RGBA', (128, 128))
        cell.paste(im, ((128 - im.width) // 2, (128 - im.height) // 2))
        cell.resize((96, 96), Image.LANCZOS).save(os.path.join(OUT, 'ic', nm + '.webp'), 'WEBP', quality=90, method=6)
        fr.append((nm, cell, 64, 64))
    pack('icons4', fr, 90)


def photo(raw, name, size, q=80, crop=None):
    kept = os.path.join(HERE, raw + '.webp')
    im = Image.open(kept if os.path.exists(kept) else os.path.join(RAW, raw + '.png')).convert('RGB')
    if crop:
        im = im.crop(tuple(round(c * (im.width if i % 2 == 0 else im.height)) for i, c in enumerate(crop)))
    os.makedirs(OUT, exist_ok=True)
    im.resize(size, Image.LANCZOS).save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=q, method=6)


SIX = dict(idle=0, walk=1, wind=2, hit=3, ult=4, joy=5)


def mobs(raw, rows, ids, flips=()):
    a = key(raw)
    fig = figures(a, rows)
    n = rows[0]
    for c, m in enumerate(ids):
        i, j = c, c + n * (len(rows) - 1)
        ys = np.nonzero(fig[i][1])[0]
        s = 250 / (ys.max() - ys.min())
        pack(m, [('idle', *anchored(*fig[i], s, m + '.idle' in flips)), ('hit', *anchored(*fig[j], s, m + '.hit' in flips))])


def mobs2(raw, rows, ids, walk, hurt, flips=(), loose=False):
    """More poses of the same monsters, on a sheet of their own, at the size of the first sheet (equal painted area)."""
    old = {m: Image.open(os.path.join(OUT, m + '.webp')) for m in ids}
    fig = figures(key(raw), rows, loose)
    n = rows[0]
    for c, m in enumerate(ids):
        a = np.asarray(old[m])
        x, _, w, h, _, _ = OLD[m]['idle']
        was = (a[:h, x:x + w, 3] > 60).sum()
        s = (was / fig[walk * n + c][1].sum()) ** .5
        pack(m + '-2', [(p, *anchored(*fig[r * n + c], s, f'{m}.{p}' in flips)) for p, r in (('walk', walk), ('hurt', hurt))])


def boss2(b, grow, flips=(), raw='boss2-', names=('rage', 'down'), to='-2'):
    fig = figures(key(raw + b), [2], reach=.05)
    a = np.asarray(Image.open(os.path.join(OUT, f'boss-{b}.webp')))
    x, _, w, h, _, _ = OLD['boss-' + b]['idle']
    s = ((a[:h, x:x + w, 3] > 60).sum() * grow / fig[0][1].sum()) ** .5
    pack(f'boss-{b}{to}', [(names[0], *anchored(*fig[0], s, 'rage' in flips)), (names[1], *anchored(*fig[1], s, 'down' in flips))])


def guests():
    out = []
    for r in ('guests-1', 'guests-2'):
        fig = figures(key(r), [4, 4])
        for c in range(4):
            ys = np.nonzero(fig[c][1])[0]
            out.append([(fig[c], fig[c + 4]), ys.max() - ys.min()])
    s = 210 / max(g[1] for g in out)
    pack('guests', [(f'{i}{"ab"[k]}', *anchored(*g[0][k], s)) for i, g in enumerate(out) for k in (0, 1)])


def booth(b):
    a = key('booth-' + b)
    # the ground line some sheets came with: a thin run at the foot of a column with nothing but air above it
    on = a[..., 3] > 60
    for x in range(a.shape[1]):
        ys = np.nonzero(on[:, x])[0]
        if len(ys):
            gaps = np.nonzero(np.diff(ys) > 40)[0]
            top = ys[gaps[-1] + 1] if len(gaps) else ys[0]
            if ys[-1] - top < 16:
                a[max(0, top - 6):, x, 3] = 0
    w = a.shape[1] // 2
    fr = []
    for i, half in enumerate((a[:, :w], a[:, w:])):
        ys, xs = np.nonzero(half[..., 3] > 60)
        half = half[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        s = (430 if i == 0 else 480) / half.shape[0]
        im = small(half, s)
        col = (half[-int(.06 * half.shape[0]):, :, 3] > 60).any(axis=0).nonzero()[0]
        fr.append((f'v{i + 1}', im, (col.min() + col.max()) / 2 * s, im.height - 1))
    pack('booth-' + b, fr, 86)


def recruit():
    crop, body = figures(key('booth-recruit'), [1])[0]
    im, ax, ay = anchored(crop, body, 470 / body.shape[0])
    pack('booth-recruit', [('v1', im, ax, ay)], 86)



def icons():
    names = 'gold ticket star4 cloth tip heart note confetti cardheart cardstar cardmoon die club pie arrow floss'.split()
    a = key('icons')
    n = a.shape[0] // 4
    fr = []
    for i, nm in enumerate(names):
        c = a[i // 4 * n:(i // 4 + 1) * n, i % 4 * n:(i % 4 + 1) * n]
        ys, xs = np.nonzero(c[..., 3] > 20)
        c = c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        im = small(c, 118 / max(c.shape[:2]))
        cell = Image.new('RGBA', (120, 120))
        cell.paste(im, ((120 - im.width) // 2, (120 - im.height) // 2))
        fr.append((nm, cell, 60, 60))
        os.makedirs(os.path.join(OUT, 'ic'), exist_ok=True)
        cell.resize((72, 72), Image.LANCZOS).save(os.path.join(OUT, 'ic', nm + '.webp'), 'WEBP', quality=90, method=6)
    pack('icons', fr, 90)



def logo():
    a = key('logo')
    ys, xs = np.nonzero(a[..., 3] > 20)
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    small(a, 860 / a.shape[1]).save(os.path.join(OUT, 'logo.webp'), 'WEBP', quality=90, method=6)



def photos():
    for b in ('meadow', 'forest', 'ruins', 'candy', 'midway'):
        photo('bg-' + b, 'bg-' + b, (1900, 806))
    photo('bg-title', 'bg-title', (1920, 1072), 82)
    photo('bg-gala', 'bg-gala', (1680, 938), 80)
    photo('bg-stage', 'bg-stage', (1680, 938), 82)
    photo('bg-recruit', 'bg-recruit', (1280, 714), 78)
    for b in ('meadow', 'forest', 'ruins', 'candy'):
        photo('tall-' + b, 'tall-' + b, (1080, 1935), 78)
    photo('tall-midway', 'tall-midway', (1200, 1607), 78)
    for g in ('bella', 'sylvie', 'mimi', 'pip', 'luna', 'roxy', 'choco'):
        photo('por-' + g, 'por-' + g, (464, 576), 84)


def jobs():
    yield sheet, ('girl-bella', 'bella', [3, 3], SIX, 330)
    yield sheet, ('girl-sylvie', 'sylvie', [3, 3], SIX, 330)
    yield sheet, ('girl-mimi', 'mimi', [3, 3], SIX, 330, 0, (), ('hit',))
    yield sheet, ('girl-pip', 'pip', [4, 3], dict(idle=0, walk=1, wind=2, hit=4, ult=5, joy=6), 330)
    yield sheet, ('girl-luna', 'luna', [4, 4], dict(idle=0, walk=1, wind=2, hit=4, ult=6, joy=7), 330, 0, (), ('hit',))
    yield sheet, ('girl-roxy', 'roxy', [3, 3], SIX, 330)
    yield sheet, ('girl-choco', 'choco', [4, 3], dict(idle=0, walk=1, wind=3, hit=4, ult=5, joy=6), 330)
    yield sheet, ('cub', 'cub', [3, 3], dict(idle=0, walk=1, leap=2, hit=3, joy=4, hoop=5), 230)
    yield mobs, ('mobs-meadow', [3, 3], ['slime', 'goblin', 'bee'])
    yield mobs, ('mobs-forest', [3, 3, 3], ['grump', 'acorn', 'owl'], ('grump.hit', 'acorn.hit'))
    yield mobs, ('mobs-ruins', [3, 3], ['golem', 'pup', 'wisp'], ('golem.idle', 'golem.hit', 'pup.idle', 'pup.hit'))
    yield mobs, ('mobs-candy', [3, 3], ['gummy', 'ginger', 'bat'])
    for b in ('jelly', 'toad', 'clock', 'duke'):
        yield sheet, ('boss-' + b, 'boss-' + b, [2], dict(idle=0, hit=1), 430)
    for b in ('stage', 'ring', 'acro', 'dart', 'tarot', 'wheel', 'candy'):
        yield booth, (b,)
    M = dict(hurt=0, down=1, happy=3, worried=4, cross=5)
    for g in ('bella', 'sylvie', 'mimi', 'roxy', 'choco'):
        yield more, (g, [3, 3], M, 5, 2)
    yield more, ('pip', [3, 4], dict(hurt=0, down=1, happy=3, worried=5, cross=6), 6, 2)
    yield more, ('luna', [4, 4], dict(hurt=0, down=1, happy=4, worried=5, cross=7), 7, 2)
    for g in ('bella', 'sylvie', 'mimi', 'pip', 'luna', 'roxy', 'choco'):
        yield sheet, ('gala-' + g, g + '-g', [4, 4], {**SIX, 'hurt': 6, 'down': 7}, 330)
    for g, bust in (('mei', 1), ('anaya', .62)):
        yield sheet, ('girl-' + g, g, [4, 4], {**SIX, 'hurt': 6, 'down': 7}, 330)
        yield sheet, ('gala-' + g, g + '-g', [4, 4], {**SIX, 'hurt': 6, 'down': 7}, 330)
        yield faces, (g, bust)
        yield photo, ('por-' + g, 'por-' + g, (464, 576), 84)
    for b in ('lantern', 'puppet'):
        yield booth, (b,)
    for f in (guests, recruit, icons, icons2, icons3, icons4, icons5, logo, photos):
        yield f, ()


def second():
    yield mobs2, ('mobs2-meadow', [3, 3], ['slime', 'goblin', 'bee'], 0, 1, ('slime.walk', 'bee.walk'))
    yield mobs2, ('mobs2-forest', [3, 3, 3], ['grump', 'acorn', 'owl'], 0, 2, ('acorn.hurt',))
    yield mobs2, ('mobs2-ruins', [3, 3], ['golem', 'pup', 'wisp'], 0, 1, ('golem.walk', 'golem.hurt', 'pup.walk', 'pup.hurt'))
    yield mobs2, ('mobs2-candy', [3, 3], ['gummy', 'ginger', 'bat'], 0, 1, (), True)
    for b, k in (('jelly', 1.25), ('toad', 1.12), ('clock', 1.12), ('duke', 1.15)):
        yield boss2, (b, k)
    yield boss2, ('toad', 1.12, (), 'boss3-', ('bluff', 'laugh'), '-3')


OLD = {}


def run2(q):
    i, OLD_ = q
    OLD.update(OLD_)
    f, args = list(second())[i]
    f(*args)
    return dict(ATLAS)


def run(i):
    f, args = list(jobs())[i]
    f(*args)
    return dict(ATLAS)


def main():
    with Pool(min(4, os.cpu_count() or 1), maxtasksperchild=1) as p:
        for part in p.map(run, range(len(list(jobs()))), chunksize=1):
            ATLAS.update(part)
        first = dict(ATLAS)
        for part in p.map(run2, [(i, first) for i in range(len(list(second())))], chunksize=1):          # these are sized after the first sheets
            ATLAS.update(part)
    with open(os.path.join(GAME, 'js', 'view', 'atlas.js'), 'w') as f:
        f.write('// Written by dev/art/export.py. Each pose is [x, y, w, h, anchorX, anchorY] in art/<name>.webp; the anchor is where the feet stand.\n')
        f.write('export const ATLAS = {\n' + ''.join(f"    {json.dumps(k)}: {json.dumps(v)},\n" for k, v in ATLAS.items()) + '};\n')


if __name__ == '__main__':
    main()
