"""Mossbell Cottage 1.2.0: turns the fal paintings into the game's art.

    python3 -I game-178/dev/art/export.py RAW_DIR     # RAW_DIR holds the PNGs named in README.md

Figures on flat magenta are cut out as connected shapes (the model doesn't keep to an exact grid) and packed, and
js/view/atlas.js is written with each frame as [x, y, w, h, anchorX, height]: its rectangle, the middle of its feet
from the left edge, and how tall it stands compared with Mira (1 = Mira standing, hat included).
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(os.path.dirname(HERE))
RAW = sys.argv[1]
MIRA = 378          # Mira's standing height in the packed sheets, in pixels


def cutout(path):
    """The painting as RGBA floats with the magenta taken out, soft edges included."""
    a = np.array(Image.open(path).convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    pure = (r > 185) & (b > 185) & (g < 80)
    lab, n = nd.label(pure)
    size = nd.sum(pure, lab, range(1, n + 1))
    bg = np.isin(lab, 1 + np.nonzero(size > 25)[0])
    # edges, and pinhole gaps in the hair that never reach the pure colour
    pink = (np.minimum(r, b) - g > 95) & (abs(r - b) < 75)
    edge = (nd.binary_dilation(bg, iterations=3) | (nd.binary_dilation(pink, iterations=1) if '-' in os.path.basename(path) else pink)) & ~bg
    spill = np.clip((np.minimum(r, b) - g) / 255, 0, 1)     # how much magenta is mixed into an edge pixel
    alpha = np.where(bg, 0, np.where(edge, 1 - spill, 1))
    k = np.maximum(alpha, .05)
    for i, m in enumerate((255, 0, 255)):
        a[..., i] = np.where(edge, np.clip((a[..., i] - (1 - alpha) * m) / k, 0, 255), a[..., i])
    return np.dstack([a, alpha * 255])


def blobs(a, rows, least=2500, grow=6):
    """The separate figures in reading order, as RGBA arrays cut to their own pixels."""
    solid = a[..., 3] > 90
    lab, _ = nd.label(nd.binary_dilation(solid, iterations=grow))
    out = []
    for i, sl in enumerate(nd.find_objects(lab)):
        mine = lab[sl] == i + 1
        if (mine & solid[sl]).sum() < least:
            continue
        p = a[sl].copy()
        p[..., 3] *= mine
        ys, xs = np.nonzero(p[..., 3] > 20)
        p = p[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        out.append((int((sl[0].start + sl[0].stop) / 2 / a.shape[0] * rows), sl[1].start, p))
    out.sort(key=lambda f: f[:2])
    return [p for *_, p in out]


def resize(p, k):
    size = (max(1, round(p.shape[1] * k)), max(1, round(p.shape[0] * k)))
    q = p.copy()
    q[..., :3] *= q[..., 3:] / 255
    q = np.dstack([np.array(Image.fromarray(q[..., i]).resize(size, Image.LANCZOS if k > 1 else Image.BOX)) for i in range(4)])
    q[..., :3] = np.where(q[..., 3:] > 0, q[..., :3] * 255 / np.maximum(q[..., 3:], 1), 0)
    return Image.fromarray(np.clip(q, 0, 255).astype(np.uint8), 'RGBA')


def pack(images, name, width):
    """Shelf-packs the images into art/<name>.webp and returns their rectangles."""
    x = y = high = 0
    at = []
    for im in images:
        if x + im.width > width:
            x, y, high = 0, y + high + 4, 0
        at.append((x, y))
        x, high = x + im.width + 4, max(high, im.height)
    sheet = Image.new('RGBA', (width, y + high))
    for im, xy in zip(images, at):
        sheet.paste(im, xy)
    sheet.save(os.path.join(GAME, 'art', name + '.webp'), quality=86, alpha_quality=92, method=6)
    return [[*xy, im.width, im.height] for im, xy in zip(images, at)]


def poses(raw, name, standing, tall, sit, width):
    """One character's sheet of eight. `standing` is a plain standing frame, `tall` its height next to Mira's."""
    figs = blobs(cutout(os.path.join(RAW, raw)), 2)
    assert len(figs) == 8, (raw, len(figs))
    k = MIRA * tall / figs[standing].shape[0]
    ims, extra = [], []
    for i, p in enumerate(figs):
        im = resize(p, k * sit.get(i, 1))
        low = np.array(im)[int(im.height * .9):, :, 3] > 90
        xs = np.nonzero(low.any(0))[0]
        # feet that share the floor with a prop (the easel) are named by hand below
        extra.append([round((xs.min() + xs.max()) / 2), round(im.height / MIRA, 3)])
        ims.append(im)
    return [r + e for r, e in zip(pack(ims, name, width), extra)]


if __name__ == '__main__':
    mira = poses('mira-poses2.png', 'mira2', 2, 1, {4: .86, 7: .86}, 1500)
    mira[1][4] = round(mira[1][2] * .36)        # painting: stand on her own feet, not the easel's
    mira[0][4] = round(mira[0][2] * .38)        # fishing
    linnea = poses('linnea-poses.png', 'linnea', 1, .89, {}, 1500)

    figs = blobs(cutout(os.path.join(RAW, 'props.png')), 2)
    assert len(figs) == 4, len(figs)
    props = pack([resize(p, 440 / p.shape[1]) for p in figs], 'props', 900)

    # an icon can be two pieces (the lute and the flute), so the pieces are grouped by the cell their middle is in
    a = cutout(os.path.join(RAW, 'items2.png'))
    lab, _ = nd.label(a[..., 3] > 90)
    step, groups = a.shape[0] / 4, {}
    for i, sl in enumerate(nd.find_objects(lab)):
        at = tuple(int((s.start + s.stop) / 2 / step) for s in sl[:2])
        groups.setdefault(at, []).append(i + 1)
    assert len(groups) == 16, len(groups)
    icons = []
    for at in sorted(groups):
        p = a.copy()
        p[..., 3] *= nd.binary_dilation(np.isin(lab, groups[at]), iterations=2)
        ys, xs = np.nonzero(p[..., 3] > 20)
        icons.append(p[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
    cell = 256
    sheet = Image.new('RGBA', (cell * 4, cell * 4))
    for i, p in enumerate(icons):
        im = resize(p, (cell - 14) / max(p.shape[:2]))
        sheet.paste(im, (i % 4 * cell + (cell - im.width) // 2, i // 4 * cell + (cell - im.height) // 2))
    sheet.save(os.path.join(GAME, 'art', 'items2.webp'), quality=86, alpha_quality=92, method=6)

    rig = Image.fromarray(np.clip(cutout(os.path.join(RAW, 'rig-linnea.png')), 0, 255).astype(np.uint8), 'RGBA')
    rig.save(os.path.join(GAME, 'art', 'walk-linnea.webp'), quality=90, alpha_quality=95, method=6)
    print('rig parts', [(s[1].start, s[0].start, s[1].stop, s[0].stop) for s in nd.find_objects(nd.label(np.array(rig)[..., 3] > 90)[0])
                        if (s[0].stop - s[0].start) > 60])

    for n in ('forest', 'room'):
        night = Image.open(os.path.join(RAW, n + '-night.png')).convert('RGB').resize((1672, 941), Image.LANCZOS)
        night.save(os.path.join(GAME, 'art', n + '-night.webp'), quality=80, method=6)

    with open(os.path.join(GAME, 'js', 'view', 'atlas.js'), 'w') as f:
        f.write('// Written by dev/art/export.py. Poses are [x, y, w, h, feet, height next to Mira]; props are [x, y, w, h].\n')
        f.write(f'export const MIRA2 = {mira};\nexport const LINNEA = {linnea};\nexport const PROPS = {props};\n')
