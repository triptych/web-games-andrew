#!/usr/bin/env python3
"""harvest.py - build Trinket Trove's item pictures and item table from manifest.txt.

    python3 game-154/dev/art/harvest.py            # from the repo root
    python3 game-154/dev/art/harvest.py --sheet     # also writes dev/art/contact.png to look at

Every item becomes art/items/<id>.webp: 128 x 128, transparent, the object trimmed and centred
in a 116 px box. Sources:
  - a cut-out from another game (transparent PNG/WebP): trimmed and fitted;
  - an opaque square (clay tiles, the dark icon tiles of game-132): fitted with rounded corners;
  - a cell of an icon sheet (sheet:path:4x4:i): cut, then treated as above;
  - a cell of a sheet painted for this game (gen:name:i, dev/art/gen/name.png on a flat key colour):
    the key colour is measured from the border, flood-filled away, the fringe eroded, then cut by cell.
It also writes js/sim/data/items.js, the table the simulation reads.
"""
import os, sys, json, re
from collections import deque
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, '..', '..'))
ROOT = os.path.normpath(os.path.join(GAME, '..'))
OUT = os.path.join(GAME, 'art', 'items')
SIZE, BOX = 128, 116
os.makedirs(OUT, exist_ok=True)

KINDS = 'weapon wear potion food tool gem jewel book home nature toy relic'.split()
USES = 'battle healing magic kitchen craft comfort explore play wealth'.split()
SIZES = 't s m l'.split()


def parse():
    items, src_game = [], None
    for ln in open(os.path.join(HERE, 'manifest.txt'), encoding='utf8'):
        ln = ln.strip()
        if not ln or ln.startswith('#'):
            m = re.match(r'# ---- (game-\d+)', ln)
            if m: src_game = m.group(1)
            continue
        src, iid, name, kind, size, use, rar = [p.strip() for p in ln.split('|')]
        assert kind in KINDS, (iid, kind)
        assert use in USES, (iid, use)
        assert size in SIZES, (iid, size)
        items.append(dict(src=src, id=iid, name=name, kind=kind, size=size, use=use, rarity=int(rar), game=src_game))
    ids = [i['id'] for i in items]
    dup = {i for i in ids if ids.count(i) > 1}
    assert not dup, dup
    names = [i['name'] for i in items]
    assert len(set(names)) == len(names), {n for n in names if names.count(n) > 1}
    return items


def rounded(im, r=20):
    m = Image.new('L', im.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, im.width - 1, im.height - 1], r, fill=255)
    out = im.copy()
    out.putalpha(Image.composite(im.getchannel('A'), Image.new('L', im.size, 0), m))
    return out


def is_opaque(im):
    a = im.getchannel('A')
    w, h = im.size
    corners = [a.getpixel((2, 2)), a.getpixel((w - 3, 2)), a.getpixel((2, h - 3)), a.getpixel((w - 3, h - 3))]
    return min(corners) > 200


def fit(im):
    """Trim to the alpha box and fit into BOX, centred on a SIZE canvas."""
    if is_opaque(im):
        im = rounded(im, max(8, im.width // 9))
    bb = im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()
    if bb: im = im.crop(bb)
    k = min(BOX / im.width, BOX / im.height)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    can = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    can.paste(im, ((SIZE - im.width) // 2, (SIZE - im.height) // 2), im)
    return can


def cell(im, cols, rows, i, inset=0):
    w, h = im.width / cols, im.height / rows
    c, r = i % cols, i // cols
    return im.crop((round(c * w) + inset, round(r * h) + inset, round((c + 1) * w) - inset, round((r + 1) * h) - inset))


_keyed = {}


def keyed(name):
    """A generated sheet with its flat key colour removed (flood fill from the border)."""
    if name in _keyed: return _keyed[name]
    im = Image.open(os.path.join(HERE, 'gen', name + '.png')).convert('RGBA')
    w, h = im.size
    px = im.load()
    border = [px[x, 0] for x in range(0, w, 7)] + [px[x, h - 1] for x in range(0, w, 7)] + \
             [px[0, y] for y in range(0, h, 7)] + [px[w - 1, y] for y in range(0, h, 7)]
    border.sort(key=lambda p: p[0] + p[1] * 3 + p[2] * 7)
    key = border[len(border) // 2][:3]
    tol = 95
    near = lambda p: (p[0] - key[0]) ** 2 + (p[1] - key[1]) ** 2 + (p[2] - key[2]) ** 2 < tol * tol
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.pop()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y * w + x]: continue
        seen[y * w + x] = 1
        if not near(px[x, y]): continue
        px[x, y] = (0, 0, 0, 0)
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    # any leftover pure key pixels (enclosed holes, e.g. inside a handle) go too
    loose = lambda p: (p[0] - key[0]) ** 2 + (p[1] - key[1]) ** 2 + (p[2] - key[2]) ** 2 < 60 * 60
    for y in range(h):
        for x in range(w):
            if px[x, y][3] and loose(px[x, y]): px[x, y] = (0, 0, 0, 0)
    # erode the fringe twice: an opaque pixel next to a hole that is still key-tinted is dropped
    kt = lambda p: (p[0] - key[0]) ** 2 + (p[1] - key[1]) ** 2 + (p[2] - key[2]) ** 2 < 170 * 170
    for _ in range(2):
        a = im.getchannel('A').copy().load()
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                if a[x, y] and kt(px[x, y]) and (not a[x + 1, y] or not a[x - 1, y] or not a[x, y + 1] or not a[x, y - 1]):
                    px[x, y] = (0, 0, 0, 0)
    # soften the cut edge a touch
    alpha = im.getchannel('A').filter(ImageFilter.GaussianBlur(0.7))
    im.putalpha(Image.composite(alpha, Image.new('L', im.size, 0), im.getchannel('A').point(lambda v: 255 if v else 0).filter(ImageFilter.MaxFilter(3))))
    _keyed[name] = (im, key)
    return _keyed[name]


def biggest_in_cell(im, cols, rows, i):
    """The cell, widened by a margin, keeping only the blobs whose centre lies inside the cell."""
    w, h = im.width / cols, im.height / rows
    c, r = i % cols, i // cols
    mx, my = w * 0.18, h * 0.18
    x0, y0 = max(0, round(c * w - mx)), max(0, round(r * h - my))
    x1, y1 = min(im.width, round((c + 1) * w + mx)), min(im.height, round((r + 1) * h + my))
    crop = im.crop((x0, y0, x1, y1))
    a = crop.getchannel('A').point(lambda v: 255 if v > 40 else 0)
    cw, ch = crop.size
    ap = a.load()
    lab = [[0] * cw for _ in range(ch)]
    keep = Image.new('L', crop.size, 0)
    kp = keep.load()
    n = 0
    for sy in range(ch):
        for sx in range(cw):
            if not ap[sx, sy] or lab[sy][sx]: continue
            n += 1
            pts = []
            q = [(sx, sy)]
            lab[sy][sx] = n
            while q:
                x, y = q.pop()
                pts.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < cw and 0 <= ny < ch and ap[nx, ny] and not lab[ny][nx]:
                        lab[ny][nx] = n
                        q.append((nx, ny))
            if len(pts) < 30: continue
            cx = sum(p[0] for p in pts) / len(pts) + x0
            cy = sum(p[1] for p in pts) / len(pts) + y0
            if c * w <= cx < (c + 1) * w and r * h <= cy < (r + 1) * h:
                for x, y in pts: kp[x, y] = 255
    keep = keep.filter(ImageFilter.MaxFilter(5))
    out = crop.copy()
    out.putalpha(Image.composite(crop.getchannel('A'), Image.new('L', crop.size, 0), keep))
    return out


def load(src):
    if src.startswith('sheet:'):
        _, path, grid, i = src.split(':')
        cols, rows = map(int, grid.split('x'))
        im = Image.open(os.path.join(ROOT, path)).convert('RGBA')
        c = cell(im, cols, rows, int(i), inset=0)
        if is_opaque(c):
            c = cell(im, cols, rows, int(i), inset=3)
        return c
    if src.startswith('gen:'):
        _, name, i = src.split(':')
        im, _ = keyed(name)
        cols = rows = 4
        return biggest_in_cell(im, cols, rows, int(i))
    return Image.open(os.path.join(ROOT, src)).convert('RGBA')


def main():
    items = parse()
    done = []
    for it in items:
        try:
            im = fit(load(it['src']))
        except FileNotFoundError as e:
            print('  missing', it['id'], e.filename)
            continue
        im.save(os.path.join(OUT, it['id'] + '.webp'), 'WEBP', quality=84, method=6)
        done.append(it)
    keepids = {i['id'] for i in done}
    for f in os.listdir(OUT):
        if f.endswith('.webp') and f[:-5] not in keepids: os.remove(os.path.join(OUT, f))
    rows = ',\n'.join('    ' + json.dumps([i['id'], i['name'], i['kind'], i['size'], i['use'], i['rarity'], i['game']], ensure_ascii=False) for i in done)
    js = ('// Generated by dev/art/harvest.py from dev/art/manifest.txt: do not edit by hand.\n'
          '// [id, name, kind, size, use, rarity 0-4, the game the picture came from]\n'
          'export const ITEM_ROWS = [\n' + rows + '\n];\n')
    open(os.path.join(GAME, 'js', 'sim', 'data', 'items.js'), 'w', encoding='utf8').write(js)
    print(f'{len(done)} items written, {len(items) - len(done)} skipped')
    if '--sheet' in sys.argv:
        T, cols = 96, 16
        rows_n = (len(done) + cols - 1) // cols
        sh = Image.new('RGB', (cols * T, rows_n * (T + 12)), (90, 80, 100))
        d = ImageDraw.Draw(sh)
        for k, it in enumerate(done):
            im = Image.open(os.path.join(OUT, it['id'] + '.webp')).resize((T - 8, T - 8))
            x, y = (k % cols) * T, (k // cols) * (T + 12)
            sh.paste(im, (x + 4, y + 4), im)
            d.text((x + 2, y + T), it['id'][:15], fill=(255, 255, 255))
        sh.save(os.path.join(HERE, 'contact.png'))


if __name__ == '__main__':
    main()
