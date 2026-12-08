#!/usr/bin/env python3
"""LEXEUM art pipeline: raw ElevenLabs downloads -> game-165/art/*.webp (needs Pillow with WebP).

    python3 -I game-165/dev/art/export.py RAW_DIR [SQUARES_OUT]

Room scenes and the ending are written 1280x714 at quality 80; the title picture 1600x893. With SQUARES_OUT,
the 16:9 avatar and icon paintings are centre-cropped to squares there as game-165.png (avatar/ and icon/
subfolders) for dev/make-avatars.py --src and dev/make-icons.py --src, and the sprite turnaround is copied
as sprite/game-165.webp for dev/make-sprites.py --src.
"""
import os
import shutil
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
SCENES = ['rotunda', 'hall', 'shop', 'security', 'basement', 'egypt', 'gallery', 'gallery-empty', 'clock',
          'observatory', 'observatory-open', 'ending']


def scene(src, dst, w):
    im = Image.open(src).convert('RGB')
    h = round(w * im.height / im.width)
    im.resize((w, h), Image.LANCZOS).save(dst, 'WEBP', quality=80, method=6)
    print(os.path.basename(dst), w, h, os.path.getsize(dst) // 1024, 'KB')


def square(src, dst, size=1024):
    im = Image.open(src).convert('RGB')
    s = min(im.size)
    x, y = (im.width - s) // 2, (im.height - s) // 2
    im.crop((x, y, x + s, y + s)).resize((size, size), Image.LANCZOS).save(dst)
    print(dst)


def main(raw, squares=None):
    os.makedirs(OUT, exist_ok=True)
    for n in SCENES:
        scene(os.path.join(raw, n + '.png'), os.path.join(OUT, n + '.webp'), 1280)
    scene(os.path.join(raw, 'title.png'), os.path.join(OUT, 'title.webp'), 1600)
    if squares:
        for sub in ('avatar', 'icon', 'sprite'):
            os.makedirs(os.path.join(squares, sub), exist_ok=True)
        square(os.path.join(raw, 'avatar.png'), os.path.join(squares, 'avatar', 'game-165.png'))
        square(os.path.join(raw, 'icon.png'), os.path.join(squares, 'icon', 'game-165.png'))
        shutil.copy(os.path.join(raw, 'sprite.webp'), os.path.join(squares, 'sprite', 'game-165.webp'))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
