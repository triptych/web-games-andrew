#!/usr/bin/env python3
"""chests.py - cut the six chest tiers (closed and open) and the backdrop out of the painted sheets.

    python3 game-154/dev/art/chests.py

Input (dev/art/gen/, painted with ElevenLabs, see dev/art/README.md):
  chests-closed.png  3 x 2 closed chests on flat magenta
  chests-open2.png   the same chests with the lids open and golden light rising out of them
  backdrop.png       the attic treasure room
Output: art/chest-0.webp .. chest-5.webp (closed), art/chest-0-open.webp .. (open), art/backdrop.webp.

The light beams over the open chests are see-through: a beam pixel is a mix of warm light and the
magenta key. The flood fill from the border walks into every magenta-ish pixel; plain key becomes
transparent and a mixed pixel is un-mixed into warm light with the alpha the mix implies.
A closed and an open chest are cropped and scaled with the same box, so swapping them never jumps.
"""
import os
from collections import deque
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GEN = os.path.join(HERE, 'gen')
ART = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
GLOW = (255, 214, 140)


def key_of(im):
    w, h = im.size
    px = im.load()
    b = [px[x, 2] for x in range(0, w, 9)] + [px[x, h - 3] for x in range(0, w, 9)]
    b.sort(key=lambda p: sum(p[:3]))
    return b[len(b) // 2][:3]


def cut_key(im):
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    kr, kg, kb = key_of(im)
    magentaish = lambda p: p[0] > p[1] + 28 and p[2] > p[1] + 28 and abs(p[0] - p[2]) < 120
    seen = bytearray(w * h)
    q = deque((x, y) for x in range(w) for y in (0, h - 1))
    q.extend((x, y) for y in range(h) for x in (0, w - 1))
    while q:
        x, y = q.pop()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y * w + x]: continue
        seen[y * w + x] = 1
        p = px[x, y]
        if not magentaish(p): continue
        # how far from the key toward the glow, measured on green (the channel magenta lacks)
        a = max(0.0, min(1.0, (p[1] - kg) / (GLOW[1] - kg)))
        if a < 0.08:
            px[x, y] = (0, 0, 0, 0)
        else:
            px[x, y] = (GLOW[0], GLOW[1], GLOW[2], int(a * 200))
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    # one ring of fringe: opaque pixels touching transparency that still lean magenta
    a = im.getchannel('A').copy().load()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if a[x, y] == 255 and magentaish(px[x, y]) and (a[x + 1, y] < 255 or a[x - 1, y] < 255 or a[x, y + 1] < 255 or a[x, y - 1] < 255):
                px[x, y] = (px[x, y][0], (px[x, y][0] + px[x, y][2]) // 3, px[x, y][2] // 2, 160)
    return im


def cells(im, cols=3, rows=2, pad=240):
    """Each cell, with a transparent margin so aligning two chests never pushes a lid off the edge."""
    w, h = im.width / cols, im.height / rows
    out = []
    for r in range(rows):
        for c in range(cols):
            cell = im.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h)))
            big = Image.new('RGBA', (cell.width + 2 * pad, cell.height + 2 * pad), (0, 0, 0, 0))
            big.paste(cell, (pad, pad))
            out.append(keep_big(big))
    return out


def keep_big(im):
    """Drop specks: keep only connected parts at least 2% the size of the biggest."""
    a = im.getchannel('A').point(lambda v: 255 if v > 10 else 0)
    w, h = a.size
    ap = a.load()
    lab = {}
    comps = []
    for sy in range(0, h):
        for sx in range(0, w):
            if not ap[sx, sy] or (sx, sy) in lab: continue
            pts = [(sx, sy)]
            lab[(sx, sy)] = 1
            i = 0
            while i < len(pts):
                x, y = pts[i]; i += 1
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and ap[nx, ny] and (nx, ny) not in lab:
                        lab[(nx, ny)] = 1
                        pts.append((nx, ny))
            comps.append(pts)
    big = max(len(c) for c in comps)
    px = im.load()
    for c in comps:
        if len(c) < big * 0.02:
            for x, y in c: px[x, y] = (0, 0, 0, 0)
    return im


def unmix_all(im):
    """Un-mix every magenta-ish pixel left inside (light trapped under a lid)."""
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            if p[3] > 0 and p[0] > p[1] + 60 and p[2] >= p[1] and abs(p[0] - p[2]) < 130:
                a = max(0.0, min(1.0, (p[1] - 60) / (GLOW[1] - 60)))
                px[x, y] = (GLOW[0], GLOW[1], GLOW[2], int(a * 200))
    return im


def solid_box(im):
    """Bounding box of the solid chest (alpha > 220), ignoring the faint beams."""
    return im.getchannel('A').point(lambda v: 255 if v > 220 else 0).getbbox()


def main():
    closed = cells(cut_key(Image.open(os.path.join(GEN, 'chests-closed.png'))))
    opened = cells(cut_key(Image.open(os.path.join(GEN, 'chests-open2.png'))))
    for t in range(5): opened[t] = unmix_all(opened[t])   # not the violet Starfall chest
    W = 360
    for t in range(6):
        c, o = closed[t], opened[t]
        bc, bo = solid_box(c), solid_box(o)
        # align the two on the bottom-centre of the solid chest, then crop one shared box
        dx = ((bc[0] + bc[2]) - (bo[0] + bo[2])) // 2
        dy = bc[3] - bo[3]
        o2 = Image.new('RGBA', o.size, (0, 0, 0, 0))
        o2.paste(o, (dx, dy), o)
        union = c.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
        uo = o2.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
        box = (min(union[0], uo[0]), min(union[1], uo[1]), max(union[2], uo[2]), max(union[3], uo[3]))
        # the closed chest's own width sets the scale, so every tier draws at the same size
        k = W / (bc[2] - bc[0])
        for im, name in ((c, f'chest-{t}'), (o2, f'chest-{t}-open')):
            cr = im.crop(box)
            cr = cr.resize((round(cr.width * k), round(cr.height * k)), Image.LANCZOS)
            cr.save(os.path.join(ART, name + '.webp'), 'WEBP', quality=86, method=6)
        # where the closed chest's solid bottom-centre sits inside the shared box, for the view
        print(t, 'size', round((box[2] - box[0]) * k), round((box[3] - box[1]) * k),
              'chest base at', round(((bc[0] + bc[2]) / 2 - box[0]) * k), round((bc[3] - box[1]) * k))
    bg = Image.open(os.path.join(GEN, 'backdrop.png')).convert('RGB')
    bg = bg.resize((900, round(900 * bg.height / bg.width)), Image.LANCZOS)
    bg.save(os.path.join(ART, 'backdrop.webp'), 'WEBP', quality=78, method=6)


if __name__ == '__main__':
    main()
