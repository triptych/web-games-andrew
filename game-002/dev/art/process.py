"""Turns the raw ElevenLabs images into game-002/art/*.webp (needs Pillow and numpy).

    python3 -I game-002/dev/art/process.py RAW      # RAW holds sheet-mascot.png sheet-gems.png bg-*.png title.png as downloaded

* sheet-mascot.png  2x2 poses of Jewel on flat magenta  -> art/jewel-idle|cheer|sad|hint.webp (transparent, ~420 px tall)
* sheet-gems.png    3x2 gems on flat magenta            -> art/gem-0..5.webp (transparent, 160 px, longest side)
* bg-*.png          world backgrounds                   -> art/bg-*.webp (1024 px wide)
* title.png         key art                             -> art/title.webp (1280 px wide)
"""
import sys, os
import numpy as np
from PIL import Image

RAW = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art')
os.makedirs(OUT, exist_ok=True)
BG = np.array([255, 0, 255], dtype=np.float32)


def key(im):
    """Flat magenta -> alpha, with the magenta spill taken back out of soft edges."""
    a = np.asarray(im.convert('RGB'), dtype=np.float32)
    d = np.sqrt(((a - BG) ** 2).sum(axis=2))
    alpha = np.clip((d - 45) / 80.0, 0, 1)
    out = np.zeros(a.shape[:2] + (4,), dtype=np.float32)
    safe = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.clip((a - (1 - alpha)[..., None] * BG) / safe, 0, 255)
    out[..., :3] = rgb
    out[..., 3] = alpha * 255
    return Image.fromarray(out.astype(np.uint8), 'RGBA')


def trim(im, pad=6):
    bbox = im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()
    if not bbox:
        return im
    l, t, r, b = bbox
    return im.crop((max(0, l - pad), max(0, t - pad), min(im.width, r + pad), min(im.height, b + pad)))


def cells(im, cols, rows):
    w, h = im.size
    for r in range(rows):
        for c in range(cols):
            yield im.crop((c * w // cols, r * h // rows, (c + 1) * w // cols, (r + 1) * h // rows))


def save(im, name, q=88):
    p = os.path.join(OUT, name)
    im.save(p, 'WEBP', quality=q, method=6)
    print(name, im.size, os.path.getsize(p) // 1024, 'KB')


sheet = os.path.join(RAW, 'sheet-mascot.png')
if os.path.exists(sheet):
    for name, cell in zip(['idle', 'cheer', 'sad', 'hint'], cells(Image.open(sheet), 2, 2)):
        im = trim(key(cell))
        s = 420 / im.height
        save(im.resize((round(im.width * s), 420), Image.LANCZOS), f'jewel-{name}.webp')

sheet = os.path.join(RAW, 'sheet-gems.png')
if os.path.exists(sheet):
    for i, cell in enumerate(cells(Image.open(sheet), 3, 2)):
        im = trim(key(cell), 2)
        s = 160 / max(im.size)
        im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
        sq = Image.new('RGBA', (160, 160), (0, 0, 0, 0))
        sq.paste(im, ((160 - im.width) // 2, (160 - im.height) // 2), im)
        save(sq, f'gem-{i}.webp', 90)

for n in ['garden', 'cavern', 'forge', 'peaks', 'aurora']:
    p = os.path.join(RAW, f'bg-{n}.png')
    if os.path.exists(p):
        im = Image.open(p).convert('RGB')
        save(im.resize((1024, round(1024 * im.height / im.width)), Image.LANCZOS), f'bg-{n}.webp', 70)

p = os.path.join(RAW, 'title.png')
if os.path.exists(p):
    im = Image.open(p).convert('RGB')
    save(im.resize((1280, round(1280 * im.height / im.width)), Image.LANCZOS), 'title.webp', 80)
