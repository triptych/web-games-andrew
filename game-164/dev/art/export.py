"""export.py — turn the raw fal pictures in dev/art/raw/ into the game's art/ folder.

    python3 -I game-164/dev/art/export.py [name ...]

Sticker sheets (sheet-<key>-NN.png, 2x2): each quarter is cut out, the flat key colour around the sticker is flood-filled
away from the quarter's edge (so key-ish colours inside the painting survive), the fringe is un-mixed from the key so
the white die-cut border stays white, and the result is trimmed and written as art/el-<id>.webp (longest side 256 px).
Scenes: tale backdrops -> art/tale-<id>.webp (1280 wide), villages -> art/village-<id>.webp (960 wide), and the map,
cover and leather. Needs Pillow and numpy only.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
OUT = os.path.join(HERE, '..', '..', 'art')
STICKER = 256      # longest side of a sticker
INSET = 6          # px trimmed off each quarter's inner edges (faint grid lines)
FLOOD = 110        # distance from the key that still counts as background when flooding
HOLE = 75          # an enclosed hole spreads over pixels this close to the key (its soft rim included)...
HOLE_CORE = 24     # ...from a solid core this close to it,
HOLE_FLAT = 30     # and is cut only if it is flat: its median distance from the key is under this
KEY_SAT = 90       # holes are cut only on a strong key: fal sometimes paints a pale or muted background instead, and
                   # then greys, pinks and creams inside the painting sit as close to it as a real hole would
FEATHER = 150      # distance from the key at which a fringe pixel is fully opaque


def dilate(m):
    o = m.copy()
    o[1:] |= m[:-1]; o[:-1] |= m[1:]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]
    return o


def flood(cand, seed):
    """Grow seed inside cand until it stops (4-connected)."""
    m = seed & cand
    while True:
        n = dilate(m) & cand
        if n.sum() == m.sum():
            return m
        # take big steps: a few dilations per check
        for _ in range(8):
            n = dilate(n) & cand
        m = n


def erode(m):
    return ~dilate(~m)


def holes(dist, inside):
    """Enclosed patches of flat key colour. A painted area near the key colour (a pink cheek on magenta) is
    textured, so its median distance from the key stays high; a real hole is the flat background."""
    cand = inside & (dist < HOLE)
    left = erode(erode(cand & (dist < HOLE_CORE)))   # solid cores only, not stray pixels
    out = np.zeros_like(cand)
    while left.any():
        ys, xs = np.nonzero(left)
        seed = np.zeros_like(cand); seed[ys[0], xs[0]] = True
        blob = flood(cand, seed)
        if blob.sum() >= 40 and np.median(dist[blob]) < HOLE_FLAT:
            out |= blob
        left &= ~blob
    return out


def largest_blob(fg):
    """Keep the biggest 4-connected foreground blob (drops specks and bits of a neighbour)."""
    left = fg.copy()
    best, best_n = None, 0
    while left.any():
        ys, xs = np.nonzero(left)
        seed = np.zeros_like(fg); seed[ys[0], xs[0]] = True
        blob = flood(left, seed)
        n = int(blob.sum())
        if n > best_n:
            best, best_n = blob, n
        left &= ~blob
        if best_n > left.sum():
            break
    return best if best is not None else fg


def cut(q):
    """q: HxWx3 uint8 quarter on a flat key. Returns an RGBA image trimmed to the sticker."""
    a = q.astype(np.float32)
    h, w, _ = a.shape
    edge = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    key = np.median(edge, axis=0)
    dist = np.sqrt(((a - key) ** 2).sum(axis=2))
    seed = np.zeros((h, w), bool)
    seed[0] = seed[-1] = True; seed[:, 0] = seed[:, -1] = True
    bg = flood(dist < FLOOD, seed)
    # holes the sticker encloses (a needle's eye, a ring) show the key too: cut the flat patches of it
    if key.max() - key.min() >= KEY_SAT:
        bg |= holes(dist, ~bg)
    fg = largest_blob(~bg)
    # fringe: a 3 px band round the sticker gets alpha from its distance to the key, and its colour is un-mixed
    band = dilate(dilate(dilate(~fg))) & fg
    alpha = fg.astype(np.float32)
    fa = np.clip(dist / FEATHER, 0, 1)
    alpha[band] = fa[band]
    rgb = a.copy()
    al = np.maximum(alpha, 1e-3)[..., None]
    un = (a - (1 - alpha[..., None]) * key) / al
    rgb[band] = np.clip(un[band], 0, 255)
    rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    ys, xs = np.nonzero(alpha > 0.05)
    if len(ys) == 0:
        raise ValueError('empty quarter')
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    img = Image.fromarray(rgba[y0:y1, x0:x1], 'RGBA')
    img.thumbnail((STICKER, STICKER), Image.LANCZOS)
    return img, (x1 - x0, y1 - y0)


def sheets(only):
    data = json.load(open(os.path.join(HERE, 'sheets.json')))
    report = []
    for s in data:
        if only and s['name'] not in only and not set(s['ids']) & only:
            continue
        p = os.path.join(RAW, s['name'] + '.png')
        if not os.path.exists(p):
            print('missing', s['name']); continue
        im = np.array(Image.open(p).convert('RGB'))
        H, W, _ = im.shape
        hh, hw = H // 2, W // 2
        for j, el in enumerate(s['ids']):
            r, c = divmod(j, 2)
            y0 = r * hh + (INSET if r else 0); y1 = (r + 1) * hh - (0 if r else INSET)
            x0 = c * hw + (INSET if c else 0); x1 = (c + 1) * hw - (0 if c else INSET)
            img, size = cut(im[y0:y1, x0:x1])
            img.save(os.path.join(OUT, f'el-{el}.webp'), 'WEBP', quality=84, method=6)
            report.append((el, size))
            # a sticker that fills its whole quarter probably touched the edge: worth a look
            if size[0] >= (x1 - x0) - 4 or size[1] >= (y1 - y0) - 4:
                print('edge?', s['name'], el, size)
    print(len(report), 'stickers')


def trim_white(im):
    """Some backdrops come with a painted white margin: crop it off (and a few px more), keeping the aspect ratio."""
    a = np.asarray(im).astype(np.float32).mean(axis=2)
    h, w = a.shape
    def edge(lines):
        n = 0
        for line in lines:
            if line.mean() < 225:
                break
            n += 1
        return n
    t = edge(a[i] for i in range(h // 4)); b = edge(a[h - 1 - i] for i in range(h // 4))
    l = edge(a[:, i] for i in range(w // 4)); r = edge(a[:, w - 1 - i] for i in range(w // 4))
    if max(t, b, l, r) < 3:
        return im
    pad = max(t, b, l * h / w, r * h / w) + 8          # one scale for both axes keeps the ratio
    py, px = int(pad), int(pad * w / h)
    return im.crop((px, py, w - px, h - py)).resize((w, h), Image.LANCZOS)


def scenes(only):
    jobs = [(n, w) for n, w in [(x['name'], 1280 if x['name'].startswith('tale-') else 960)
                                for x in json.load(open(os.path.join(HERE, 'scenes.json')))]]
    for name, width in jobs:
        if only and name not in only:
            continue
        src = next((os.path.join(RAW, name + e) for e in ('.jpeg', '.jpg', '.png') if os.path.exists(os.path.join(RAW, name + e))), None)
        if not src:
            print('missing', name); continue
        im = Image.open(src).convert('RGB')
        if not name.startswith('map') and not name.startswith('cover-'):
            im = trim_white(im)
        if name == 'leather':
            width = 512
        elif name.startswith('cover-'):
            width = 640
        elif name.startswith('map') or name == 'cover':
            width = 1376
        if im.width > width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.save(os.path.join(OUT, f'{name}.webp'), 'WEBP', quality=80, method=6)
    print('scenes done')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    only = set(sys.argv[1:])
    sheets(only)
    scenes(only)
