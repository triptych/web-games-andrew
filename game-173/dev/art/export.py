#!/usr/bin/env python3
"""Raw ElevenLabs renders -> game-173/art/.     python3 -I game-173/dev/art/export.py RAW_DIR [names...]

RAW_DIR holds what prompts.mjs describes:
  bg-<id>.png         2752x1536 scenes                       -> art/bg/<id>-<w>.webp   w in WIDTHS (srcset), q78
  <who>-neutral.png   1696x2528 portrait on a flat backdrop
  cut-<who>.png       the neutral portrait cut out by BiRefNet (RGBA)
  <who>-happy.png     the same portrait edited to a happy face, pixel-aligned with the neutral
  items.png, cut-items.png     the first 4x4 item sheet, raw and cut out by BiRefNet
  items2.png, cut-items2.png   the second (1.2.0)            -> art/items.webp: 4 columns x 8 rows of CELL px

Portraits -> art/por/<who>[-happy]-<w>.webp with alpha, w in POR_WIDTHS.
  The happy look keeps the neutral cut-out's alpha. Only the pixels the edit changed (the face, a blush) come
  from the edit; the rest, edges included, is the cut-out's RGB, so no look grows a backdrop fringe, and both
  looks share one crop, so they swap without a jump. (game-170 does the same.)
Items: every cell is trimmed to its picture and centred at 88% of the cell, so icons line up in the UI. A cell
  BiRefNet emptied (it took the glowing Moss Marigold for backdrop) is keyed out of the raw sheet's flat grey instead.

Needs Pillow and numpy.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
WIDTHS = (1280, 1920, 2752)
POR_WIDTHS = (480, 800, 1200)
CELL = 192

def cover(im, w, h):
    sw, sh = im.size
    s = max(w / sw, h / sh)
    im = im.resize((round(sw * s), round(sh * s)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))

def wide(src, name):
    im = Image.open(src).convert('RGB')
    for w in WIDTHS:
        h = round(w * 9 / 16)
        cover(im, w, h).save(os.path.join(ART, 'bg', f'{name}-{w}.webp'), 'WEBP', quality=78, method=6)
    print('  bg', name)

def composite(cut, neutral, expr):
    """The neutral cut-out with the pixels the expression edit changed taken from the edit."""
    c = np.asarray(cut).astype(np.float32)
    n = np.asarray(neutral.convert('RGB')).astype(np.float32)
    e = np.asarray(expr.convert('RGB').resize(neutral.size, Image.LANCZOS)).astype(np.float32)
    d = np.abs(e - n).max(axis=2)
    m = Image.fromarray(np.clip(d * 6, 0, 255).astype(np.uint8))
    m = m.filter(ImageFilter.GaussianBlur(3)).point(lambda v: 255 if v > 40 else 0)
    m = m.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(5))
    mk = (np.asarray(m).astype(np.float32) / 255)[..., None]
    rgb = c[..., :3] * (1 - mk) + e * mk
    return Image.fromarray(np.dstack([rgb, c[..., 3]]).astype(np.uint8), 'RGBA'), float(mk.mean())

def portraits(raw, who):
    cut = Image.open(os.path.join(raw, f'cut-{who}.png')).convert('RGBA')
    neutral = Image.open(os.path.join(raw, f'{who}-neutral.png'))
    a = cut.getchannel('A').point(lambda v: 255 if v > 8 else 0)
    x0, y0, x1, y1 = a.getbbox()
    pad = 12
    box = (max(0, x0 - pad), max(0, y0 - pad), min(cut.width, x1 + pad), min(cut.height, y1 + pad))
    looks = {'': cut}
    note = ''
    hp = os.path.join(raw, f'{who}-happy.png')
    if os.path.exists(hp):
        looks['-happy'], changed = composite(cut, neutral, Image.open(hp))
        note = f'happy changed {changed * 100:.1f}%'
    for suffix, im in looks.items():
        im = im.crop(box)
        for w in POR_WIDTHS:
            h = round(im.height * w / im.width)
            im.resize((w, h), Image.LANCZOS).save(os.path.join(ART, 'por', f'{who}{suffix}-{w}.webp'),
                                                  'WEBP', quality=84, method=6)
    print('  por', who, 'crop', box, f'aspect {(box[3]-box[1])/(box[2]-box[0]):.3f}', note)

def keyed(raw_cell):
    """Cut a cell out of the raw sheet's flat backdrop: alpha rises with the distance from the corners' grey."""
    a = np.asarray(raw_cell.convert('RGB')).astype(np.float32)
    k = 12
    bg = np.median(np.concatenate([a[:k, :k], a[:k, -k:], a[-k:, :k], a[-k:, -k:]]).reshape(-1, 3), axis=0)
    d = np.abs(a - bg).max(axis=2)
    alpha = np.clip((d - 10) / 30, 0, 1)
    m = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5))
    return Image.fromarray(np.dstack([a, np.asarray(m)]).astype(np.uint8), 'RGBA')

def items(raw):
    sheets = [('cut-items.png', 'items.png'), ('cut-items2.png', 'items2.png')]
    out = Image.new('RGBA', (CELL * 4, CELL * 4 * len(sheets)), (0, 0, 0, 0))
    for k, (cut, src) in enumerate(sheets):
        im = Image.open(os.path.join(raw, cut)).convert('RGBA')
        rawim = Image.open(os.path.join(raw, src)) if os.path.exists(os.path.join(raw, src)) else None
        n = im.width // 4
        for r in range(4):
            for c in range(4):
                box = (c * n, r * n, c * n + n, r * n + n)
                cell = im.crop(box)
                cover = (np.asarray(cell.getchannel('A')) > 24).mean()
                if cover < 0.02 and rawim:
                    cell = keyed(rawim.crop(box))
                    print(f'  items: sheet {k + 1} cell {r * 4 + c} keyed from the raw sheet (cut-out was empty)')
                bb = cell.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
                if not bb: continue
                cell = cell.crop(bb)
                s = CELL * 0.88 / max(cell.size)
                cell = cell.resize((max(1, round(cell.width * s)), max(1, round(cell.height * s))), Image.LANCZOS)
                y = (k * 4 + r) * CELL
                out.alpha_composite(cell, (c * CELL + (CELL - cell.width) // 2, y + (CELL - cell.height) // 2))
    out.save(os.path.join(ART, 'items.webp'), 'WEBP', quality=86, method=6)
    print('  items', out.size)

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    raw = sys.argv[1]
    only = set(sys.argv[2:])
    for d in ('bg', 'por'): os.makedirs(os.path.join(ART, d), exist_ok=True)
    want = lambda n: not only or n in only
    for f in sorted(os.listdir(raw)):
        if not f.endswith('.png'): continue
        stem = f[:-4]
        if stem.startswith('bg-') and want(stem[3:]): wide(os.path.join(raw, f), stem[3:])
        elif stem == 'cut-items' and want('items'): items(raw)
        elif stem.startswith('cut-items'): continue
        elif stem.startswith('cut-') and want(stem[4:]): portraits(raw, stem[4:])

if __name__ == '__main__':
    main()
