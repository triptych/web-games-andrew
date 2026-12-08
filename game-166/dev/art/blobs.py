"""Cut sprites out of an ElevenLabs sheet drawn on flat magenta.

The model does not keep to an exact grid (extra figures, uneven columns, the odd
grid line), so sprites are found as connected shapes, not grid cells:

  python3 dev/art/blobs.py raw/mon-tide.png out/mon-tide     # writes out/mon-tide-N.png + -index.jpg

Background = pixels that read as magenta (red and blue high, green low) and touch the
edge through other magenta pixels. Shapes closer than MERGE px are merged (a sword
apart from its hand), shapes under MIN_AREA px are dropped (sparkles), and thin
full-width/height shapes are dropped (grid lines).
"""
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

MERGE = 2
MIN_AREA = 900
BIG = 5000   # a shape this big is a figure; smaller ones join the nearest figure
ATTACH = 28  # ... if within this many px

def key_mask(a, holes=True):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    mag = (r > 110) & (b > 110) & (g < 0.62 * np.minimum(r, b)) & (abs(r - b) < 120)
    # background = magenta connected to the border
    lab, n = nd.label(mag)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge))
    # magenta holes fully enclosed but large (between legs etc.) are background too
    for i in range(1, n + 1 if holes else 1):
        if i in edge: continue
        m = lab == i
        if m.sum() > 60: bg |= m
    return ~bg

def fringe_clean(a, fg):
    # pixels on the edge of the shape that are still pinkish: blend out the magenta cast
    er = nd.binary_erosion(fg, iterations=1)
    rim = fg & ~er
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    pink = rim & (r > 140) & (b > 120) & (g < 0.75 * np.minimum(r, b))
    return fg & ~pink

def blobs(path, holes=True):
    """holes=False keeps enclosed magenta-ish patches (a lavender shawl) as part of the figure."""
    im = Image.open(path).convert('RGB')
    a = np.array(im)
    fg = key_mask(a, holes)
    fg = nd.binary_opening(fg, iterations=1)
    fg = fringe_clean(a, fg) if holes else fg
    H, W = fg.shape
    grown = nd.binary_dilation(fg, iterations=MERGE)
    lab, n = nd.label(grown)
    parts = []
    for i, sl in enumerate(nd.find_objects(lab)):
        if sl is None: continue
        m = (lab == i + 1) & fg
        area = int(m[sl].sum())
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if area < 120: continue
        if (w > 0.5 * W or h > 0.7 * H) and area < 0.12 * w * h: continue  # grid line
        parts.append(dict(sl=sl, area=area, ids=[i + 1]))
    big = [p for p in parts if p['area'] >= BIG]
    for p in parts:
        if p['area'] >= BIG: continue
        best, bd = None, ATTACH
        for b in big:
            gy = max(0, b['sl'][0].start - p['sl'][0].stop, p['sl'][0].start - b['sl'][0].stop)
            gx = max(0, b['sl'][1].start - p['sl'][1].stop, p['sl'][1].start - b['sl'][1].stop)
            if max(gx, gy) < bd: best, bd = b, max(gx, gy)
        if best: best['ids'] += p['ids']
        elif p['area'] >= MIN_AREA: big.append(p)
    out = []
    for b in big:
        m = np.isin(lab, b['ids']) & fg
        ys, xs = np.nonzero(m)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        rgba = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
        rgba[..., :3] = a[y0:y1, x0:x1]
        rgba[..., 3] = m[y0:y1, x0:x1] * 255
        out.append(dict(x=int(x0), y=int(y0), w=int(x1 - x0), h=int(y1 - y0), area=int(m.sum()), img=rgba))
    # reading order: rows by centre y (band = 1/6 of height), then x
    band = H / 6
    out.sort(key=lambda o: (round((o['y'] + o['h'] / 2) / band), o['x']))
    return im, out

if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    im, bl = blobs(src)
    idx = im.copy(); d = ImageDraw.Draw(idx)
    for k, o in enumerate(bl):
        Image.fromarray(o['img'], 'RGBA').save(f'{dst}-{k}.png')
        d.rectangle([o['x'], o['y'], o['x'] + o['w'], o['y'] + o['h']], outline=(0, 255, 0), width=2)
        d.rectangle([o['x'], o['y'], o['x'] + 34, o['y'] + 26], fill=(0, 0, 0))
        d.text((o['x'] + 5, o['y'] + 4), str(k), fill=(255, 255, 0), font_size=20)
    idx.convert('RGB').resize((idx.width // 2, idx.height // 2)).save(f'{dst}-index.jpg', quality=80)
    print(src, len(bl), [(k, o['w'], o['h']) for k, o in enumerate(bl)])
