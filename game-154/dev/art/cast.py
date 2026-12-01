#!/usr/bin/env python3
"""cast.py - cut Bixie and the story cast out of the painted sheets.

    python3 game-154/dev/art/cast.py [opaline.png]

Input (dev/art/gen/, ElevenLabs, see README.md):
  bixie-poses.png     Bixie full body, 7 figures (idle, cheer, wow, wow again, think, sad, wave)
  bixie-busts.png     8 head-and-shoulders (asked for 3 x 2, painted 4 x 2): happy, excited, determined,
                      worried, worried again, proud, proud again, crowned
  cast-portraits.png  2 x 2: Queen Grizzlewort kind and stern, Vex smug and sulky
  coronation.png      the coronation scene (16:9)
and Opaline's fal portrait (the first argument, default dev/art/gen/opaline.png).
Output: art/cast/*.webp. Poses share one scale (a cheer with her arms up is taller, not smaller).
"""
import os, sys
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harvest import keyed, biggest_in_cell  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'art', 'cast'))
os.makedirs(OUT, exist_ok=True)


def trim(im):
    bb = im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()
    return im.crop(bb) if bb else im


def fit(im, size, box):
    im = trim(im)
    k = min(box / im.width, box / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    can = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    can.paste(im, ((size - im.width) // 2, size - im.height), im)   # bottom-aligned: busts sit on the box
    return can


def blobs(im, min_frac=0.03):
    """Bounding boxes of the big opaque parts, in reading order (rows, then left to right)."""
    a = im.getchannel('A').point(lambda v: 255 if v > 40 else 0)
    small = a.resize((a.width // 4, a.height // 4))
    w, h = small.size
    px = small.load()
    seen = set()
    boxes = []
    for y in range(h):
        for x in range(w):
            if not px[x, y] or (x, y) in seen: continue
            q = [(x, y)]; seen.add((x, y)); pts = []
            while q:
                cx, cy = q.pop(); pts.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny] and (nx, ny) not in seen:
                        seen.add((nx, ny)); q.append((nx, ny))
            boxes.append((len(pts), min(p[0] for p in pts) * 4, min(p[1] for p in pts) * 4, (max(p[0] for p in pts) + 1) * 4, (max(p[1] for p in pts) + 1) * 4))
    big = max(b[0] for b in boxes)
    boxes = [b[1:] for b in boxes if b[0] > big * min_frac]
    boxes.sort(key=lambda b: ((b[1] + b[3]) / 2 > im.height / 2, b[0]))
    return boxes


def main():
    # full-body poses, one shared scale
    im, _ = keyed('bixie-poses')
    boxes = blobs(im)
    names = ['idle', 'cheer', 'wow', None, 'think', 'sad', 'wave']
    assert len(boxes) == 7, f'expected 7 figures, found {len(boxes)}'
    idle = boxes[0]
    k = 300 / (idle[3] - idle[1])
    for name, b in zip(names, boxes):
        if not name: continue
        pad = 6
        cr = trim(im.crop((max(0, b[0] - pad), max(0, b[1] - pad), min(im.width, b[2] + pad), min(im.height, b[3] + pad))))
        cr = cr.resize((round(cr.width * k), round(cr.height * k)), Image.LANCZOS)
        cr.save(os.path.join(OUT, f'bixie-{name}.webp'), 'WEBP', quality=86, method=6)
        print('pose', name, cr.size)
    # dialogue portraits
    im, _ = keyed('bixie-busts')
    boxes = blobs(im)
    assert len(boxes) == 8, f'expected 8 portraits, found {len(boxes)}'
    for mood, b in zip(['happy', 'excited', 'determined', 'worried', None, 'proud', None, 'crowned'], boxes):
        if mood: fit(im.crop((max(0, b[0] - 6), max(0, b[1] - 6), b[2] + 6, b[3] + 6)), 320, 300).save(os.path.join(OUT, f'bixie-{mood}.webp'), 'WEBP', quality=86, method=6)
    im, _ = keyed('cast-portraits')
    for i, name in enumerate(['queen-kind', 'queen-stern', 'vex-smug', 'vex-sulky']):
        fit(biggest_in_cell(im, 2, 2, i), 320, 300).save(os.path.join(OUT, f'{name}.webp'), 'WEBP', quality=86, method=6)
    # Opaline's portrait is a painting with its own background: a rounded square
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'gen', 'opaline.png')
    op = Image.open(src).convert('RGBA').resize((300, 300), Image.LANCZOS)
    m = Image.new('L', op.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, 299, 299], 46, fill=255)
    op.putalpha(m)
    can = Image.new('RGBA', (320, 320), (0, 0, 0, 0)); can.paste(op, (10, 20), op)
    can.save(os.path.join(OUT, 'opaline.webp'), 'WEBP', quality=86, method=6)
    cg = Image.open(os.path.join(HERE, 'gen', 'coronation.png')).convert('RGB')
    cg.resize((1280, round(1280 * cg.height / cg.width)), Image.LANCZOS).save(os.path.join(OUT, 'coronation.webp'), 'WEBP', quality=80, method=6)
    print('cast written to', OUT)


if __name__ == '__main__':
    main()
