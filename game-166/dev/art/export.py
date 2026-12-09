"""Turn the raw ElevenLabs images into Lanterns of the Deepwood's pixel-art files.

    python3 -I game-166/dev/art/export.py RAW_DIR     # RAW_DIR holds the PNGs named in dev/art/prompts.mjs

Writes game-166/art/sprites.png (every sprite packed in one sheet), art/portraits.png, art/village.webp,
art/title.webp, and js/view/atlas.js (each frame's [x, y, w, h] in the sheet).

Each sheet was painted on flat magenta. blobs.py cuts the figures out as connected shapes; each one is then
shrunk with an area filter to its size in game pixels (the game draws a 16 px tile), its alpha hardened to
on/off and its colours cut to a small palette without dithering, so a painting becomes crisp 16-bit pixel art
that the game draws with nearest-neighbour scaling. Sprites are stored facing the way the model drew them;
FACE in the atlas says which way that is, and the view mirrors them at draw time.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from blobs import blobs  # noqa: E402

RAW = sys.argv[1]
OUT = os.path.join(GAME, 'art')
os.makedirs(OUT, exist_ok=True)

# sheet -> [(id, height in game px)] in blobs.py reading order (checked by eye against the sheets)
SHEETS = {
    'hero': [('hero_front', 26), ('hero_back', 26), ('hero_side', 26), ('hero_lunge', 26)],
    'foes': [('slime', 15), ('goblin', 23), ('slinger', 23), ('beetle', 17), ('wisp', 18), ('hexer', 26)],
    'bosses': [('troll', 58), ('gearmother', 58), ('warden', 66)],
    'props': [('chest', 15), ('chest_open', 16), ('relic', 15), ('relic_open', 16),
              ('post', 26), ('post_lit', 26), ('brazier', 18), ('pillar', 28),
              ('mushrooms', 13), ('bush', 15), ('pot', 13), ('crate', 15),
              ('stairs', 18), ('waystone', 20), ('stump', 13), ('amethyst', 14)],
    'icons': [('i_blade', 14), ('i_focus', 14), ('i_cloak', 14), ('i_charm', 14),
              ('i_gold', 10), ('i_moss', 12), ('i_cogs', 12), ('i_dust', 12),
              ('i_red', 12), ('i_orange', 12), ('i_green', 12), ('i_blue', 12),
              ('i_amber', 12), ('i_heart', 13), ('i_map', 12), ('i_key', 12)],
}
# which way each sprite faces as painted: 1 = right, -1 = left, 0 = toward the viewer (never mirrored)
FACE = {'hero_side': 1, 'hero_lunge': 1, 'beetle': 1, 'wisp': -1, 'goblin': 1, 'slinger': 1, 'hexer': -1}
COLORS = {'bosses': 40, 'hero': 28}
# walk cycles (1.4.0): RAW/walk-<name>.png, 5 columns (down, down-right, right, up-right, up) by 3 rows (stride,
# passing, stride), cut into <name>_<col>_<row>. Stored at DENSITY sheet pixels per game pixel in art/actors.png,
# and drawn at the screen's own resolution, so they keep the painting's detail instead of 16 px-a-tile blocks.
DENSITY = 3
WALKS = {'hero': 26, 'slime': 15, 'goblin': 23, 'slinger': 23, 'beetle': 17, 'wisp': 18, 'hexer': 26,
         'troll': 58, 'gearmother': 58, 'warden': 66}
# a sheet whose right-facing columns the model drew facing left is mirrored on the way in
WALK_MIRROR = set()
# the front and back views are near-symmetric, and the model sometimes swaps what is held from one shoulder to
# the other between steps (Wick's staff, in 1.4.0): a frame there that matches its column better mirrored is
# mirrored, so a walk down or up doesn't flip the staff every step
SYMMETRIC_COLS = (0, 4)


def likeness(a, b):
    """How different two figures look (lower is closer): colour and coverage at a small common size."""
    def small(im):
        x = np.array(im.convert('RGBa').resize((24, 32), Image.BOX).convert('RGBA')).astype(np.float32)
        return x
    x, y = small(a), small(b)
    return float(np.abs(x - y).mean())


def mirror_odd(imgs):
    """imgs: the three steps of one column. Returns which to mirror, picking the reference that needs fewest."""
    flip = lambda im: im.transpose(Image.FLIP_LEFT_RIGHT)
    better = [[i != j and likeness(flip(imgs[j]), imgs[i]) < likeness(imgs[j], imgs[i]) * 0.9 for j in range(3)]
              for i in range(3)]
    # the passing pose (1) is the reference on a tie
    ref = min((1, 0, 2), key=lambda i: sum(better[i]))
    return [better[ref][j] for j in range(3)]
PORTRAITS = ['fennick', 'brun', 'pip', 'fennick_joy', 'brun_joy', 'pip_joy']
PORTRAIT_H = 96


def pixelize(img, w, h, colors=24):
    """Area-downscale to w x h, harden alpha, quantize without dithering."""
    small = img.resize((w, h), Image.BOX)
    a = np.array(small)
    on = a[..., 3] >= 120
    rgb = a[..., :3].astype(np.float32)
    frac = np.maximum(a[..., 3].astype(np.float32) / 255.0, 0.5)[..., None]
    a[..., :3] = np.clip(rgb / frac, 0, 255).astype(np.uint8)
    q = Image.fromarray(a[..., :3], 'RGB').quantize(colors=colors, method=Image.Quantize.MEDIANCUT,
                                                    dither=Image.Dither.NONE).convert('RGB')
    out = np.zeros((h, w, 4), np.uint8)
    out[..., :3] = np.array(q)
    out[..., 3] = on * 255
    out[~on] = 0
    return Image.fromarray(out, 'RGBA')


def outline(img):
    """A 1 px dark outline around the sprite, so it reads against any floor."""
    a = np.array(img)
    on = a[..., 3] > 0
    grow = on.copy()
    grow[1:] |= on[:-1]; grow[:-1] |= on[1:]; grow[:, 1:] |= on[:, :-1]; grow[:, :-1] |= on[:, 1:]
    edge = grow & ~on
    a[edge] = (20, 14, 22, 255)
    return Image.fromarray(a, 'RGBA')


def pad(img, p=1):
    out = Image.new('RGBA', (img.width + 2 * p, img.height + 2 * p))
    out.paste(img, (p, p))
    return out


def cut(sheet, entries):
    _, bl = blobs(os.path.join(RAW, sheet + '.png'))
    assert len(bl) == len(entries), (sheet, len(bl), len(entries))
    res = {}
    for (name, h), b in zip(entries, bl):
        img = Image.fromarray(b['img'], 'RGBA')
        w = max(1, round(img.width * h / img.height))
        res[name] = outline(pad(pixelize(img, w, h, COLORS.get(sheet, 24))))
    return res


def shrink(img, w, h):
    """Area-downscale with premultiplied alpha, so edges stay soft but never pick up the magenta."""
    small = img.convert('RGBa').resize((w, h), Image.BOX).convert('RGBA')
    a = np.array(small)
    a[a[..., 3] < 24] = 0
    return Image.fromarray(a, 'RGBA')


def walk_frames():
    """Every walk sheet's 15 figures, one scale per sheet (the passing pose sets it) so frames line up."""
    res, anchors = {}, {}
    for name, h in WALKS.items():
        path = os.path.join(RAW, f'walk-{name}.png')
        if not os.path.exists(path):
            continue
        _, bl = blobs(path)
        assert len(bl) == 15, (name, len(bl))
        # blobs come in reading order: row by row, left to right
        k = h * DENSITY / float(np.median([b['h'] for b in bl[5:10]]))
        raw = [Image.fromarray(b['img'], 'RGBA') for b in bl]
        odd = set()
        for col in SYMMETRIC_COLS:
            for row, m in enumerate(mirror_odd([raw[r * 5 + col] for r in range(3)])):
                if m:
                    odd.add(row * 5 + col)
        if odd:
            print('  mirrored to match their column:', name, sorted(f'{i % 5}_{i // 5}' for i in odd))
        for i, b in enumerate(bl):
            row, col = divmod(i, 5)
            img = raw[i]
            if (name in WALK_MIRROR) != (i in odd):
                img = img.transpose(Image.FLIP_LEFT_RIGHT)
            fr = pad(shrink(img, max(1, round(img.width * k)), max(1, round(img.height * k))))
            # the anchor: the middle of the lowest third (the feet), so a tail or staff doesn't shift the body
            al = np.array(fr)[..., 3]
            ys, xs = np.nonzero(al > 100)
            low = ys >= ys.min() + (ys.max() - ys.min()) * 0.66
            res[f'{name}_{col}_{row}'] = fr
            anchors[f'{name}_{col}_{row}'] = int(round((xs[low].min() + xs[low].max()) / 2))
    # the props and loot icons drawn in the Deepwood, at the same density (the small copies stay for the HTML icons)
    for sheet in ('props', 'icons'):
        _, bl = blobs(os.path.join(RAW, sheet + '.png'))
        for (name, h), b in zip(SHEETS[sheet], bl):
            img = Image.fromarray(b['img'], 'RGBA')
            hh = h * DENSITY
            fr = pad(shrink(img, max(1, round(img.width * hh / img.height)), hh))
            res[name] = fr
            anchors[name] = fr.width // 2
    return res, anchors


def pack(frames, width=256):
    """Shelf packing, tallest first. Returns the sheet and {name: [x, y, w, h]}."""
    order = sorted(frames, key=lambda n: (-frames[n].height, n))
    x = y = shelf = 0
    rects = {}
    for n in order:
        im = frames[n]
        if x + im.width > width:
            x, y, shelf = 0, y + shelf + 1, 0
        rects[n] = [x, y, im.width, im.height]
        x += im.width + 1
        shelf = max(shelf, im.height)
    sheet = Image.new('RGBA', (width, y + shelf))
    for n, (x, y, w, h) in rects.items():
        sheet.paste(frames[n], (x, y))
    return sheet, rects


def main():
    frames = {}
    for sheet, entries in SHEETS.items():
        frames.update(cut(sheet, entries))
    sheet, rects = pack(frames)
    sheet.save(os.path.join(OUT, 'sprites.png'), optimize=True)

    wf, anchors = walk_frames()
    arects = {}
    if wf:
        asheet, arects = pack(wf, 1024)
        for n in arects:
            arects[n].append(anchors[n])
        # 256 colours with alpha keeps the sheet small; cel-shaded art loses nothing visible
        asheet.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(
            os.path.join(OUT, 'actors.png'), optimize=True)
        print('actors', asheet.size, len(arects))

    # portraits: six busts, cut and shrunk to PORTRAIT_H tall, packed in a row in one PNG
    _, bl = blobs(os.path.join(RAW, 'portraits.png'), holes=False)
    assert len(bl) == 6, len(bl)
    ports = []
    for b in bl:
        img = Image.fromarray(b['img'], 'RGBA')
        w = round(img.width * PORTRAIT_H / img.height)
        ports.append(pixelize(img, w, PORTRAIT_H, 48))
    pw = max(p.width for p in ports)
    psheet = Image.new('RGBA', (pw * 6, PORTRAIT_H))
    prects = {}
    for i, (name, p) in enumerate(zip(PORTRAITS, ports)):
        x = i * pw + (pw - p.width) // 2
        psheet.paste(p, (x, 0))
        prects[name] = [x, 0, p.width, PORTRAIT_H]
    psheet.save(os.path.join(OUT, 'portraits.png'), optimize=True)

    # backdrops: shrunk to a quarter, palette-cut, saved as lossless webp (the game scales them up pixelated)
    for name, w in (('village', 688), ('title', 688)):
        im = Image.open(os.path.join(RAW, name + '.png')).convert('RGB')
        h = round(im.height * w / im.width)
        sm = im.resize((w, h), Image.BOX).quantize(colors=96, method=Image.Quantize.MEDIANCUT,
                                                    dither=Image.Dither.NONE).convert('RGB')
        sm.save(os.path.join(OUT, name + '.webp'), lossless=True, quality=100, method=6)

    js = ['// Written by dev/art/export.py from the ElevenLabs sheets. Do not edit by hand.',
          '// FRAMES: [x, y, w, h] in art/sprites.png. FACE: which way a sprite faces as painted (1 right, -1 left).',
          f'export const FRAMES = {json.dumps(rects, separators=(",", ":"))};',
          f'export const FACE = {json.dumps(FACE, separators=(",", ":"))};',
          '// ACTORS: walk-cycle frames <name>_<dir>_<step> in art/actors.png as [x, y, w, h, anchor x], at ADENS sheet',
          '// px per game px. dir 0 down, 1 down-right, 2 right, 3 up-right, 4 up (left-facing ones are mirrored);',
          '// step 0 and 2 are strides, 1 the passing pose.',
          f'export const ACTORS = {json.dumps(arects, separators=(",", ":"))};',
          f'export const ADENS = {DENSITY};',
          f'export const PORTRAITS = {json.dumps(prects, separators=(",", ":"))};',
          f'export const BACKDROP = {{ w: 688, h: 384 }};', '']
    open(os.path.join(GAME, 'js', 'view', 'atlas.js'), 'w').write('\n'.join(js))
    print('sprites', sheet.size, len(rects), 'portraits', psheet.size)


if __name__ == '__main__':
    main()
