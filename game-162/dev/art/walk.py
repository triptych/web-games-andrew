"""The heroes' walk cycles (1.2.0): one sheet per class and look, from 26 fal images.

    python3 -I dev/art/walk.py RAW_DIR        # RAW_DIR holds fighter_m.png ... sagecaller_f.png (see README.md)

Each painting holds twelve figures on flat magenta: rows walking toward you, to the left and away, four steps each.
Writes art/walk-<id>.webp (4 x 3 equal cells, feet on the cell's floor, body on its middle) and js/view/walk-atlas.js
(each sheet's cell size in game pixels). The game loads only the sheet of the hero it is showing.
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(os.path.dirname(HERE))
RAW = sys.argv[1]
CLASSES = 'fighter knight thief ranger monk mage cleric druid spellblade paladin shadow warden sagecaller'.split()
TALL = 22   # a hero on foot is this many game pixels tall (standing, seen from the front)
HI = 6      # a sheet holds this many pixels per game pixel
# steps the model drew mirrored (the shield changed hands): (row, column)
MIRROR = {'knight_f': [(0, 2), (2, 3)]}


def figures(path):
    """The twelve figures as (mask, box), in reading order."""
    a = np.array(Image.open(path).convert('RGB'))
    r, g, b = (a[..., i].astype(int) for i in range(3))
    # violet robes are close to magenta: only what is nearly pure goes, then the pink rim it leaves
    fg = nd.binary_opening(~((r > 190) & (b > 190) & (g < 90)))
    rim = fg & ~nd.binary_erosion(fg, iterations=2)
    fg &= ~(rim & (r > 120) & (b > 120) & (g < 0.6 * np.minimum(r, b)) & (abs(r - b) < 45))
    lab, _ = nd.label(nd.binary_dilation(fg, iterations=2))
    found = []
    for i, sl in enumerate(nd.find_objects(lab)):
        m = (lab[sl] == i + 1) & fg[sl]
        if m.sum() > 3000:
            found.append((sl, m))
    assert len(found) == 12, (path, len(found))
    H = a.shape[0]
    found.sort(key=lambda f: (int((f[0][0].start + f[0][0].stop) / 2 / H * 3), f[0][1].start))
    return a, found


def sheet(hid):
    a, figs = figures(os.path.join(RAW, hid + '.png'))
    k = TALL * HI / (figs[1][0][0].stop - figs[1][0][0].start)
    cells = []
    for n, (sl, m) in enumerate(figs):
        row = n // 4
        floor = max(f[0][0].stop for f in figs[row * 4:row * 4 + 4])
        im = Image.fromarray(np.dstack([a[sl], (m * 255).astype(np.uint8)]), 'RGBA')
        h = m.shape[0]
        mid = np.median(np.nonzero(m[int(h * .25):int(h * .6)])[1])     # the body, not the cape or the staff
        if (row, n % 4) in MIRROR.get(hid, []):
            im, mid = im.transpose(Image.FLIP_LEFT_RIGHT), m.shape[1] - mid
        # premultiplied, so no magenta bleeds in from the edge
        p = np.array(im, np.float32)
        p[..., :3] *= p[..., 3:] / 255
        size = (max(1, round(im.width * k)), max(1, round(im.height * k)))
        q = np.dstack([np.array(Image.fromarray(p[..., i]).resize(size, Image.BOX)) for i in range(4)])
        al = q[..., 3:]
        q[..., :3] = np.where(al > 0, q[..., :3] * 255 / np.maximum(al, 1), 0)
        q[..., 3] = np.clip((q[..., 3] - 96) * 2.4, 0, 255)
        cells.append((Image.fromarray(np.clip(q, 0, 255).astype(np.uint8), 'RGBA'), mid * k, (floor - sl[0].stop) * k))
    half = max(max(mid, im.width - mid) for im, mid, _ in cells)
    cw = int(np.ceil(half / HI)) * 2 * HI + HI * 2
    ch = int(np.ceil(max(im.height + up for im, _, up in cells) / HI)) * HI + HI
    out = Image.new('RGBA', (cw * 4, ch * 3))
    for n, (im, mid, up) in enumerate(cells):
        out.paste(im, (n % 4 * cw + round(cw / 2 - mid), (n // 4 + 1) * ch - im.height - round(up)))
    out.save(os.path.join(GAME, 'art', f'walk-{hid}.webp'), quality=84, alpha_quality=90, method=6)
    return out, [cw // HI, ch // HI]


sizes, shots = {}, []
for c in CLASSES:
    for s in 'mf':
        im, sizes[f'{c}_{s}'] = sheet(f'{c}_{s}')
        shots.append(im.resize((im.width // 3, im.height // 3), Image.BOX))
with open(os.path.join(GAME, 'js', 'view', 'walk-atlas.js'), 'w') as f:
    f.write('// Written by dev/art/walk.py: the cell of each art/walk-<id>.webp in game pixels, [w, h]. A sheet is 4 steps across,\n'
            '// and toward you, to the left and away going down.\n')
    f.write('export const WALK = ' + json.dumps(sizes).replace('"', "'") + ';\n')
W = max(i.width for i in shots)
H = max(i.height for i in shots)
prev = Image.new('RGB', (W * 7, H * 4), (86, 120, 74))
for n, im in enumerate(shots):
    prev.paste(im, (n % 7 * W, n // 7 * H), im)
prev.save(os.path.join(HERE, 'walk-preview.png'), optimize=True)
