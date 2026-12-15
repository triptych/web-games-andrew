#!/usr/bin/env python3
"""Raw ElevenLabs images -> game-174/art/.     python3 -I game-174/dev/art/export.py RAW_DIR

  i-title.png    2752x1536 key art                       -> art/title-<w>.webp, w in WIDTHS (srcset), q74
  i-ivy.png      1024x1024 Ivy at the radio              -> art/ivy-<w>.webp, w in POR (square), q80
  i-worried.png  1376x768, the same portrait edited       -> art/ivy-worried-<w>.webp (centre square crop)
  i-captive.png  1376x768, Ivy held in the Choir          -> art/ivy-captive-<w>.webp (centre square crop)

The two edits are 16:9 with Ivy in the middle, so their centre square lines up with the first portrait closely
enough that the radio panel can swap looks without a jump. Needs Pillow.
"""
import os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
WIDTHS = (960, 1600)
POR = (192, 384)

def square(im):
    s = min(im.size)
    x, y = (im.width - s) // 2, (im.height - s) // 2
    return im.crop((x, y, x + s, y + s))

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    raw = sys.argv[1]
    os.makedirs(ART, exist_ok=True)
    im = Image.open(os.path.join(raw, 'i-title.png')).convert('RGB')
    for w in WIDTHS:
        im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(os.path.join(ART, f'title-{w}.webp'), quality=74, method=6)
    for src, name in (('i-ivy', 'ivy'), ('i-worried', 'ivy-worried'), ('i-captive', 'ivy-captive')):
        sq = square(Image.open(os.path.join(raw, src + '.png')).convert('RGB'))
        for w in POR:
            sq.resize((w, w), Image.LANCZOS).save(os.path.join(ART, f'{name}-{w}.webp'), quality=80, method=6)
    for f in sorted(os.listdir(ART)): print(f'  {f:28s} {os.path.getsize(os.path.join(ART, f)) // 1024} KB')

if __name__ == '__main__':
    main()
