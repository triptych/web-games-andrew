"""Cut the painted sheets into the game's art.

    python3 -I game-190/dev/art/export.py RAWDIR     # RAWDIR holds trees.png, build1.png, ... (sh fetch.sh urls.txt RAWDIR)

A blob of paint belongs to the cell its middle is in, so a leaf or a flag that leans over the line stays with its
owner. Writes art/**/*.webp and js/view/sprites.js: [width, height, where the middle of the figure is from the left].
"""
import json, sys
from multiprocessing import Pool
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

RAW = Path(sys.argv[1]); GAME = Path(__file__).resolve().parents[2]; ART = GAME / 'art'
CAST = ['ines', 'pip', 'tamsin', 'idris', 'soren', 'oona', 'marisol', 'nao']
W = lambda s: s.split()
SHEETS = {
    # sheet: (folder, columns, rows, output pixels per cell, names)
    'trees': ('tree', 4, 3, 270, [f'{s}_{q}' for s in range(3) for q in range(4)]),
    'nature': ('nature', 4, 4, 170, W('berrybush bush tuft stump stone copper cobalt crystal geode scrap log flowers murk1 murk2 reeds crate')),
    'crops1': ('crop', 4, 4, 150, W('skyradish0 skyradish1 moonpea0 moonpea1 starberry0 starberry1 hullwheat0 hullwheat1 comettomato0 comettomato1 sunmelon0 sunmelon1 starcorn0 starcorn1 sprout seedling')),
    'crops2': ('crop', 4, 3, 150, W('embergourd0 embergourd1 rustroot0 rustroot1 plumlantern0 plumlantern1 frostcap0 frostcap1 glowkale0 glowkale1 aurorabean0 aurorabean1')),
    'build1': ('build', 3, 3, 640, W('cabin ship stall galley barn workshop lab pad observatory')),
    'build2': ('build', 3, 3, 520, W('home cottage0 cottage1 cottage2 fountain dome board scaffold arch')),
    'machines': ('place', 4, 4, 190, W('sprinkler raindrone scrubber scrubber2 harvester sawbot drill milker panel smelter churn jampot loom warmlamp lamp bench')),
    'animals': (None, 4, 4, 220, W('animal/cow0 animal/cow1 animal/cow2 animal/cow3 animal/hen0 animal/hen1 animal/hen2 animal/hen3 animal/fluff0 animal/fluff1 animal/fluff2 animal/fluff3 place/fence place/flowerbed place/windchime place/birdbath')),
    'extra': (None, 3, 3, 200, W('place/bunting place/statue place/path misc/float misc/capsule misc/campfire misc/lantern misc/hay misc/dock')),
    'items1': ('item', 5, 5, 104, W('wood fiber stone scrap copper cobalt crystal geode plate alloy moonberry pinkcap sunpetal copperleaf snowbell shell milk egg wool cheese jam cloth seed gift coin')),
    'items2': ('item', 5, 5, 104, W('skyradish moonpea starberry hullwheat comettomato sunmelon starcorn embergourd rustroot plumlantern frostcap glowkale aurorabean flatbread salad omelette chowder pie curry cocoa bouquet twinring heart bolt tool')),
    'items3': ('item', 4, 4, 104, W('pebblefin mintminnow lanternfish ringray coppertail icekoi sleepyeel cometcarp bag build lift map blossom leaf moon sun')),
}
for c in CAST: SHEETS['p_' + c] = ('face', 2, 2, 600, [f'{c}_{e}' for e in 'nhbs'])
for c in CAST + [f'look{i}' for i in range(4)]: SHEETS['w_' + c] = ('walk', 3, 3, 190, [f'{c}_{d}{f}' for d in 'sen' for f in range(3)])

def blobs(mask):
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
    folder, cols, rows, px, names = SHEETS[sheet]; SPR = {}
    im = Image.open(RAW / f'{sheet}.png').convert('RGBA'); W, H = im.size; cw, ch = W / cols, H / rows; D = 4
    small = np.asarray(im.getchannel('A').resize((W // D, H // D), Image.BOX)) > 10
    bl, lab = blobs(small)
    for i, name in enumerate(names):
        c, r = i % cols, i // cols
        mine = [b[3] for b in bl if b[0] > 3 and int(b[1] * D / cw) == c and int(b[2] * D / ch) == r]
        m = np.isin(lab, mine); ys, xs = np.nonzero(m)
        if not len(ys): print('EMPTY', sheet, name); continue
        box = (max(0, xs.min() * D - 4), max(0, ys.min() * D - 4), min(W, xs.max() * D + D + 4), min(H, ys.max() * D + D + 4))
        keep = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((W // D * D, H // D * D), Image.NEAREST)) > 0
        k = np.zeros((H, W), bool); k[:keep.shape[0], :keep.shape[1]] = keep; g = k[box[1]:box[3], box[0]:box[2]].copy()
        for _ in range(3): g[1:] |= g[:-1]; g[:-1] |= g[1:]; g[:, 1:] |= g[:, :-1]; g[:, :-1] |= g[:, 1:]
        a = np.asarray(im.crop(box)).copy(); a[..., 3] = np.where(g, a[..., 3], 0)
        f = Image.fromarray(a); s = px / cw; size = (max(1, round(f.width * s)), max(1, round(f.height * s)))
        f = f.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
        ax = size[0] / 2
        if folder == 'walk':        # steady on the head, so the steps do not make the body jump
            al = np.asarray(f.getchannel('A'))[:int(size[1] * 0.4)] > 60; ax = np.nonzero(al)[1].mean()
        key = f'{folder}/{name}' if folder else name
        p = ART / f'{key}.webp'; p.parent.mkdir(parents=True, exist_ok=True)
        f.save(p, quality=84, method=6); SPR[key] = [size[0], size[1], round(ax)]
    return SPR

def flat(job):
    a, b, w, h, q = job; p = ART / f'{b}.webp'; p.parent.mkdir(parents=True, exist_ok=True)
    Image.open(RAW / f'{a}.png').convert('RGB').resize((w, h), Image.LANCZOS).save(p, quality=q, method=6)

def ground(_):
    """Six painted squares made seamless: each edge fades into the picture shifted by half."""
    im = Image.open(RAW / 'ground.png').convert('RGB'); W, H = im.size; cw, ch = W / 3, H / 2; N = 384
    for i, n in enumerate(('grass', 'sand', 'rock', 'soil', 'cobble', 'water')):
        c, r = i % 3, i // 3; e = 0.06
        a = np.asarray(im.crop((int((c + e) * cw), int((r + e) * ch), int((c + 1 - e) * cw), int((r + 1 - e) * ch))).resize((N, N), Image.LANCZOS)).astype(float)
        low = np.asarray(Image.fromarray(a.astype(np.uint8)).resize((3, 3), Image.BOX).resize((N, N), Image.BICUBIC)).astype(float)
        a = np.clip(a - (low - a.mean((0, 1))) * 0.8, 0, 255)       # even out the big light and dark patches
        b = np.roll(a, (N // 2, N // 2), (0, 1)); t = np.abs(np.linspace(-1, 1, N)); d = np.maximum(t[:, None], t[None, :])
        k = np.clip((d - 0.62) / 0.3, 0, 1); k = (k * k * (3 - 2 * k))[..., None]
        p = ART / 'ground' / f'{n}.webp'; p.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray((a * (1 - k) + b * k).astype(np.uint8)).save(p, quality=82, method=6)

FLAT = [('key', 'scene/key', 1920, 1080, 78)] + [(f'bg_{b}', f'bg/{b}', 1280, 720, 76) for b in W('cabin farm lake workshop lab galley cliff stars wedding plaza barn wood')] + [(f'cg_{c}', f'cg/{c}', 1280, 720, 80) for c in CAST[2:]]
SPR = {}
with Pool(4) as pool:
    g = pool.map_async(ground, [0]); f = pool.map_async(flat, FLAT)
    for r in pool.map(cut, SHEETS, 1): SPR.update(r)
    g.get(); f.get()
rows = ',\n'.join(f"    '{k}': {json.dumps(v)}" for k, v in SPR.items())
(GAME / 'js/view/sprites.js').write_text(f'// Written by dev/art/export.py: [width, height, middle of the figure from the left] of art/<name>.webp\nexport const SPR = {{\n{rows},\n}};\n')
print(len(SPR), 'sprites', sum(p.stat().st_size for p in ART.rglob('*.webp')) // 1024, 'KB')
