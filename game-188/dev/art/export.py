"""Cut the painted sheets into the game's art.

    python3 -I game-188/dev/art/export.py RAWDIR     # RAWDIR holds towers.png, map0.png, ... (see README.md)

Every sheet is a grid of figures on a transparent background. A blob of paint belongs to the cell its middle is in,
so a flung turnip or a wing that leans over the line stays with its owner. Writes art/**/*.webp and js/view/sprites.js:
the size of every picture and where its feet are (ax, measured from the left; the feet are the bottom edge).
"""
import json, sys
from multiprocessing import Pool
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

RAW = Path(sys.argv[1]); GAME = Path(__file__).resolve().parents[2]; ART = GAME / 'art'
SPR = {}

SHEETS = {
    # sheet: (folder, columns, rows, output pixels per cell, names, flipped)
    'towers': ('tower', 4, 4, 270, [f'{k}{p}' for k in ('turnip', 'mud', 'bees', 'harp', 'pie', 'zap', 'frog', 'drum') for p in (0, 1)], ()),
    'raiders': ('foe', 4, 4, 250, ['gnome', 'pixie', 'slime', 'hedge', 'farmhand', 'squire', 'taxman', 'bard', 'scarecrow', 'ghost', 'cat', 'troll', 'imp', 'dwarf', 'wizard', 'yeti'], ()),
    'bosses': ('foe', 2, 2, 440, ['unicorn', 'knight', 'witch', 'dragon'], ('knight', 'dragon')),
    'workers': ('worker', 4, 4, 230, [f'{k}{p}' for k in ('forager', 'woodcutter', 'fisher', 'baker', 'miner', 'tinkerer', 'merchant', 'storyteller') for p in (0, 1)], ()),
    'buildings': ('build', 4, 3, 360, [f'{k}1' for k in ('hearth', 'burrow', 'patch', 'stump', 'dock', 'bakery', 'mine', 'workshop', 'market', 'circle')] + ['plot', 'gate'], ()),
    'buildings2': ('build', 4, 3, 400, [f'{k}2' for k in ('hearth', 'burrow', 'patch', 'stump', 'dock', 'bakery', 'mine', 'workshop', 'market', 'circle')] + [None, 'gate2'], ()),
    'decos': ('deco', 4, 3, 300, ['lantern', 'bunting', 'flowers', 'bench', 'pond', 'swing', 'kettle', 'statue', 'pad1', 'pad0', 'pad2', 'pad3'], ()),
    'bits': ('icon', 5, 5, 128, ['shiny', 'shroom', 'wood', 'fish', 'ore', 'pie', 'trinket', 'turnip', 'mud', 'bee', 'piefly', 'frog', 'heart', 'broken', 'tea', 'moon', 'drum', 'bell', 'jar', 'hammer', 'star', 'note', 'bolt', 'splat', 'puff'], ()),
    'portraits': ('face', 4, 3, 300, ['granny', 'pip', 'guard', 'worker', 'gumboot', 'crustina', 'fizzwick', 'humbert', 'unicorn', 'knight', 'witch', 'dragon'], ()),
}

def blobs(mask):
    """4-connected labels of a small boolean mask: [(pixels, centre x, centre y, label)], label image."""
    h, w = mask.shape; lab = np.zeros((h, w), np.int32); out = []; n = 0
    for sy, sx in zip(*np.nonzero(mask)):
        if lab[sy, sx]: continue
        n += 1; q = deque([(sy, sx)]); lab[sy, sx] = n; c = x0 = y0 = 0
        while q:
            y, x = q.popleft(); c += 1; x0 += x; y0 += y
            for a, b in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= a < h and 0 <= b < w and mask[a, b] and not lab[a, b]: lab[a, b] = n; q.append((a, b))
        out.append((c, x0 / c, y0 / c, n))
    return out, lab

def cut(sheet):
    folder, cols, rows, px, names, flip = SHEETS[sheet]; SPR = {}
    im = Image.open(RAW / f'{sheet}.png').convert('RGBA'); W, H = im.size; cw, ch = W / cols, H / rows; D = 4
    small = np.asarray(im.getchannel('A').resize((W // D, H // D), Image.BOX)) > 10
    bl, lab = blobs(small)
    (ART / folder).mkdir(parents=True, exist_ok=True)
    for i, name in enumerate(names):
        if not name: continue
        c, r = i % cols, i // cols
        mine = [b[3] for b in bl if b[0] > 3 and int(b[1] * D / cw) == c and int(b[2] * D / ch) == r]
        m = np.isin(lab, mine)
        ys, xs = np.nonzero(m)
        box = (max(0, xs.min() * D - 4), max(0, ys.min() * D - 4), min(W, xs.max() * D + D + 4), min(H, ys.max() * D + D + 4))
        # keep only this figure's own paint
        keep = Image.fromarray((m * 255).astype(np.uint8)).resize((W // D * D, H // D * D), Image.NEAREST)
        a = np.asarray(im.crop(box)).copy()
        k = np.zeros((H, W), bool); kk = np.asarray(keep) > 0
        k[:kk.shape[0], :kk.shape[1]] = kk
        k = k[box[1]:box[3], box[0]:box[2]]
        g = k.copy()
        for _ in range(3): g[1:] |= g[:-1]; g[:-1] |= g[1:]; g[:, 1:] |= g[:, :-1]; g[:, :-1] |= g[:, 1:]
        a[..., 3] = np.where(g, a[..., 3], 0)
        f = Image.fromarray(a); s = px / cw
        size = (max(1, round(f.width * s)), max(1, round(f.height * s)))
        f = f.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
        ax = ((c + 0.5) * cw - box[0]) * s
        if name in flip: f = f.transpose(Image.FLIP_LEFT_RIGHT); ax = size[0] - ax
        f.save(ART / folder / f'{name}.webp', quality=86, method=6)
        SPR[f'{folder}/{name}'] = [size[0], size[1], round(ax)]
    return SPR

def flat(job):
    a, folder, b, w, h = job
    Image.open(RAW / f'{a}.png').convert('RGB').resize((w, h), Image.LANCZOS).save(ART / folder / f'{b}.webp', quality=80, method=6)

FLAT = [(a, 'map', b, 1600, 1200) for a, b in [('map0', 'road0'), ('map1', 'road1'), ('map2', 'road2'), ('map3', 'road3'), ('village', 'village0'), ('village2', 'village2'), ('village3', 'village3')]]
FLAT += [('key', 'scene', 'key', 1920, 1080), ('tall', 'scene', 'tall', 1080, 1920), ('ending', 'scene', 'ending', 1600, 900), ('smell', 'scene', 'smell', 1600, 900)]
(ART / 'map').mkdir(parents=True, exist_ok=True); (ART / 'scene').mkdir(exist_ok=True)
with Pool(4) as pool:
    for r in pool.map(cut, SHEETS): SPR.update(r)
    pool.map(flat, FLAT)

rows = ',\n'.join(f"    '{k}': {json.dumps(v)}" for k, v in SPR.items())
(GAME / 'js/view/sprites.js').write_text(f'// Written by dev/art/export.py: [width, height, where the middle of the figure is from the left] of art/<name>.webp\nexport const SPR = {{\n{rows},\n}};\n')
print(len(SPR), 'sprites', sum(p.stat().st_size for p in ART.rglob('*.webp')) // 1024, 'KB')
