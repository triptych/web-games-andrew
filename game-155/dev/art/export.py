"""export.py RAW: cut the generated sheets into the art the game loads (needs Pillow and numpy; run with python3 -I).

RAW holds room.png stairs.png hall.png hypnos.png and sheet1.png .. sheet7.png as downloaded from ElevenLabs.
Each sheet is a 3x2 grid of portraits on near-black gutters; the cells are found from the gutters, not guessed.
Writes art/room.webp, stairs.webp, hall.webp, hypnos.webp and art/portraits/<id>.webp (384 px) in cast order."""
import re, sys, pathlib
import numpy as np
from PIL import Image

RAW = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parents[2] / 'art'
cast = re.findall(r"^\s*\{ id: '([a-z]+)'", (pathlib.Path(__file__).resolve().parents[2] / 'js/sim/data/cast.js').read_text(), re.M)
assert len(cast) == 42, len(cast)

def runs(profile, n, margin):
    """Split an axis into n cells: the n longest stretches whose mean brightness is above the gutter level."""
    lit = profile > 22
    segs, start = [], None
    for i, v in enumerate(lit):
        if v and start is None: start = i
        if (not v or i == len(lit) - 1) and start is not None:
            segs.append((start, i if not v else i + 1)); start = None
    segs = sorted(sorted(segs, key=lambda s: s[0] - s[1])[:n])
    assert len(segs) == n, segs
    return [(a + margin, b - margin) for a, b in segs]

(OUT / 'portraits').mkdir(parents=True, exist_ok=True)
for s in range(7):
    im = Image.open(RAW / f'sheet{s + 1}.png').convert('RGB')
    g = np.asarray(im.convert('L'), dtype=float)
    cols = runs(g.mean(axis=0), 3, 6)
    rows = runs(g.mean(axis=1), 2, 6)
    for i in range(6):
        x0, x1 = cols[i % 3]; y0, y1 = rows[i // 3]
        w = min(x1 - x0, y1 - y0)                       # square, centred in the cell
        cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
        cell = im.crop((cx - w // 2, cy - w // 2, cx + w // 2, cy + w // 2)).resize((384, 384), Image.LANCZOS)
        cell.save(OUT / 'portraits' / f'{cast[s * 6 + i]}.webp', quality=82, method=6)
    print('sheet', s + 1, cols, rows)

for name, size in (('room', (1600, 894)), ('stairs', (1600, 894)), ('hall', (1600, 894)), ('hypnos', (512, 512))):
    Image.open(RAW / f'{name}.png').convert('RGB').resize(size, Image.LANCZOS).save(OUT / f'{name}.webp', quality=80, method=6)
print('done')
