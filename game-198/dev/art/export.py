#!/usr/bin/env python3
"""raw fal pictures (dev/art/raw/) -> game-198/art/.    python3 game-198/dev/art/export.py [names...]

bg-<id>.png, cg-<id>.png, title.png   2752x1536  -> art/bg|cg/<id>-<w>.webp (and art/title-<w>.webp), w in WIDE
<who>-<expression>.png, cut-<who>.png            -> art/por/<who>-<expression>.webp, one alpha and one crop per person
                                                    and art/por/face-<girl>-<expression>.webp for the cards
icons.png                             4x4 sheet  -> art/ic/icons.webp, 4x4 cells of 160 px with alpha

Every expression keeps the neutral cut-out's alpha; only the pixels the edit changed are taken from the edit, so a
face can change without the hair jumping (the method is game-170's). Pictures are encoded in parallel processes.
Needs Pillow and numpy.
"""
import os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
RAW, ART = os.path.join(HERE, 'raw'), os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
WIDE = (1280, 2560)
POR_H = 1500
# the middle of each girl's face in the neutral painting, for the round faces on cards
FACE = {'mari': (889, 520), 'isolde': (904, 550), 'tam': (895, 510), 'odette': (886, 500)}
GIRLS = {'mari', 'isolde', 'tam', 'odette', 'oddlot', 'grubb', 'pell'}


def raw(name): return Image.open(os.path.join(RAW, name + '.png'))


def wide(name):
    im = raw(name).convert('RGB')
    kind, _, rest = name.partition('-')
    out = os.path.join(ART, kind, rest) if rest else os.path.join(ART, name)
    for w in WIDE:
        im.resize((w, round(w * im.height / im.width)), Image.LANCZOS).save(f'{out}-{w}.webp', quality=78 if w > 1500 else 80, method=5)
    return name


def look(cut, neutral, expr):
    c, n, e = (np.asarray(i).astype(np.float32) for i in (cut, neutral.convert('RGB'), expr.convert('RGB')))
    d = np.abs(e - n).max(axis=2)
    m = Image.fromarray(np.clip(d * 6, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)).point(lambda v: 255 if v > 40 else 0)
    m = m.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(5))
    k = (np.asarray(m).astype(np.float32) / 255)[..., None]
    return Image.fromarray(np.dstack([c[..., :3] * (1 - k) + e * k, c[..., 3]]).astype(np.uint8), 'RGBA')


def person(who):
    cut, neutral = raw('cut-' + who).convert('RGBA'), raw(who + '-neutral')
    x0, y0, x1, y1 = cut.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    box = (max(0, x0 - 8), max(0, y0 - 8), min(cut.width, x1 + 8), y1)
    for f in sorted(os.listdir(RAW)):
        if not f.startswith(who + '-'): continue
        ex = f[len(who) + 1:-4]
        full = cut if ex == 'neutral' else look(cut, neutral, raw(f[:-4]))
        if who in FACE and ex in ('neutral', 'happy', 'shy'):
            (x, y), r = FACE[who], 450
            full.crop((x - r, y - r, x + r, y + r)).resize((360, 360), Image.LANCZOS).save(os.path.join(ART, 'por', f'face-{who}-{ex}.webp'), quality=84, method=5)
        im = full.crop(box)
        im.resize((round(im.width * POR_H / im.height), POR_H), Image.LANCZOS).save(os.path.join(ART, 'por', f'{who}-{ex}.webp'), quality=84, method=5)
    return who


def icons():
    a = np.asarray(raw('icons').convert('RGB')).astype(np.float32)
    n, cell = a.shape[0] // 4, 160
    key = np.median(np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3)]), axis=0)
    dist = np.sqrt(((a - key) ** 2).sum(axis=2))
    alpha = np.clip((dist - 60) / 70, 0, 1)
    # take the key's tint back out of the soft edge
    rgb = np.where(alpha[..., None] > 0.02, (a - key * (1 - alpha[..., None])) / np.maximum(alpha[..., None], 0.02), 0)
    im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8), 'RGBA')
    sheet = Image.new('RGBA', (cell * 4, cell * 4))
    for r in range(4):
        for c in range(4):
            t = im.crop((c * n, r * n, (c + 1) * n, (r + 1) * n))
            t = t.crop(t.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox())
            t.thumbnail((cell - 12, cell - 12), Image.LANCZOS)
            sheet.alpha_composite(t, (c * cell + (cell - t.width) // 2, r * cell + (cell - t.height) // 2))
    sheet.save(os.path.join(ART, 'ic', 'icons.webp'), quality=90, method=6)
    return 'icons'


def main():
    only = set(sys.argv[1:])
    for d in ('bg', 'cg', 'por', 'ic'): os.makedirs(os.path.join(ART, d), exist_ok=True)
    names = [f[:-4] for f in sorted(os.listdir(RAW)) if f.endswith('.png')]
    jobs = [(wide, n) for n in names if n.startswith(('bg-', 'cg-')) or n == 'title'] + [(person, w) for w in sorted(GIRLS)]
    with ProcessPoolExecutor(max_workers=min(4, os.cpu_count() or 1)) as ex:
        done = [ex.submit(f, n) for f, n in jobs if not only or n in only]
        if not only or 'icons' in only: done.append(ex.submit(icons))
        for d in done: print('ok', d.result())


if __name__ == '__main__': main()
