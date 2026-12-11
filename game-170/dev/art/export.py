#!/usr/bin/env python3
"""Raw ElevenLabs renders -> game-169/art/.     python3 -I game-169/dev/art/export.py RAW_DIR [names...]

RAW_DIR holds what prompts.mjs describes:
  bg-<id>.png        5504x3072 scenes          -> art/bg/<id>-<w>.webp   w in WIDTHS (srcset), q78
  cg-<id>.png        5504x3072 event pictures  -> art/cg/<id>-<w>.webp
  <who>-neutral.png  1696x2528 portrait on a flat backdrop
  cut-<who>.png      the neutral portrait cut out by BiRefNet (RGBA)
  <who>-<expr>.png   the same portrait edited to another expression, pixel-aligned with the neutral

Portraits -> art/por/<who>[-<expr>]-<w>.webp with alpha, w in POR_WIDTHS.
  Every expression keeps the neutral cut-out's alpha. Only the pixels the edit changed (the face, a blush, a hand)
  are taken from the expression image; the rest, edges included, is the cut-out's colour-decontaminated RGB, so no
  expression grows a backdrop fringe. All of one character's images share one crop, so they swap without a jump.
Slide puzzles -> art/slide/<who>.webp: a square of the happy portrait over the gallery wall.

Needs Pillow and numpy.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
WIDTHS = (1280, 1920, 2880, 3840)
POR_WIDTHS = (480, 800, 1200)
SLIDE = {'vesper': 0.04, 'lenore': 0.05, 'nerys': 0.06}   # top of the square, as a share of the height
# dream memories are painted with pale vignette corners: crop in so the letterbox edges stay dark
INSET = {'mem-observatory': 0.06, 'mem-lexicon': 0.06}

def cover(im, w, h):
    sw, sh = im.size
    s = max(w / sw, h / sh)
    im = im.resize((round(sw * s), round(sh * s)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))

def wide(src, out_dir, name):
    im = Image.open(src).convert('RGB')
    k = INSET.get(name, 0)
    if k:
        W, H = im.size
        im = im.crop((round(W * k), round(H * k), round(W * (1 - k)), round(H * (1 - k))))
    for w in WIDTHS:
        h = round(w * 9 / 16)
        cover(im, w, h).save(os.path.join(out_dir, f'{name}-{w}.webp'), 'WEBP', quality=78, method=6)
    print('  ', name)

def composite(cut, neutral, expr):
    """The neutral cut-out with the pixels the expression edit changed taken from the edit."""
    c = np.asarray(cut).astype(np.float32)
    n = np.asarray(neutral.convert('RGB')).astype(np.float32)
    e = np.asarray(expr.convert('RGB')).astype(np.float32)
    d = np.abs(e - n).max(axis=2)
    m = Image.fromarray(np.clip(d * 6, 0, 255).astype(np.uint8))          # ~42 levels of change -> fully changed
    m = m.filter(ImageFilter.GaussianBlur(3)).point(lambda v: 255 if v > 40 else 0)
    m = m.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(5))
    mk = (np.asarray(m).astype(np.float32) / 255)[..., None]
    rgb = c[..., :3] * (1 - mk) + e * mk
    return Image.fromarray(np.dstack([rgb, c[..., 3]]).astype(np.uint8), 'RGBA')

def portraits(raw, who):
    cut = Image.open(os.path.join(raw, f'cut-{who}.png')).convert('RGBA')
    neutral = Image.open(os.path.join(raw, f'{who}-neutral.png'))
    a = cut.getchannel('A').point(lambda v: 255 if v > 8 else 0)
    x0, y0, x1, y1 = a.getbbox()
    pad = 12
    box = (max(0, x0 - pad), max(0, y0 - pad), min(cut.width, x1 + pad), min(cut.height, y1 + pad))
    looks = {'': cut}
    for f in sorted(os.listdir(raw)):
        if f.startswith(who + '-') and f.endswith('.png') and f != f'{who}-neutral.png':
            ex = f[len(who) + 1:-4]
            looks['-' + ex] = composite(cut, neutral, Image.open(os.path.join(raw, f)))
    for suffix, im in looks.items():
        im = im.crop(box)
        for w in POR_WIDTHS:
            h = round(im.height * w / im.width)
            im.resize((w, h), Image.LANCZOS).save(os.path.join(ART, 'por', f'{who}{suffix}-{w}.webp'),
                                                  'WEBP', quality=84, method=6)
    print('  ', who, 'crop', box, 'looks', sorted(k or 'neutral' for k in looks))
    if who in SLIDE:
        # the happy look over a darkened painting of the gallery wall: a flat backdrop would make half the tiles
        # identical, and a sliding puzzle needs every tile to be telling
        fig = looks.get('-happy', cut)
        W = fig.width
        top = round(fig.height * SLIDE[who])
        fig = fig.crop((0, top, W, top + W)).resize((1200, 1200), Image.LANCZOS)
        wall = cover(Image.open(os.path.join(raw, 'bg-gallery.png')).convert('RGB'), 2150, 1200).crop((475, 0, 1675, 1200))
        wall = Image.blend(wall, Image.new('RGB', wall.size, (14, 10, 20)), 0.35).convert('RGBA')
        wall.alpha_composite(fig)
        wall.convert('RGB').save(os.path.join(ART, 'slide', f'{who}.webp'), 'WEBP', quality=84, method=6)

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    raw = sys.argv[1]
    only = set(sys.argv[2:])
    for d in ('bg', 'cg', 'por', 'slide'): os.makedirs(os.path.join(ART, d), exist_ok=True)
    want = lambda n: not only or n in only
    for f in sorted(os.listdir(raw)):
        if not f.endswith('.png'): continue
        stem = f[:-4]
        if stem.startswith('bg-') and want(stem[3:]): wide(os.path.join(raw, f), os.path.join(ART, 'bg'), stem[3:])
        elif stem.startswith('cg-') and want(stem[3:]): wide(os.path.join(raw, f), os.path.join(ART, 'cg'), stem[3:])
        elif stem.startswith('cut-') and want(stem[4:]): portraits(raw, stem[4:])

if __name__ == '__main__':
    main()
