#!/usr/bin/env python3
"""Chrome Dragon Dice art pipeline: raw ElevenLabs image renders -> game-172/art/*.webp (Pillow + numpy).

    python3 -I game-172/dev/art/export.py RAW_DIR

RAW_DIR holds the renders named as in dev/art/README.md: title.png, dragon.png, dragon-sleep.png, floor-<tray>.png and
scene-<tray>.png for the seven trays. The two dragons were rendered on flat chroma green (the chrome reflects a
magenta sky, so a magenta key would eat the reflections). The key is measured from the border, the background
connected to the border is removed by region growing, and the green spill is unmixed: nothing in this art is meant to
be pure green, so each pixel's green excess (G above max(R, B)) measures how much key is mixed in. Both dragons are
cut to the same box, so the view can crossfade between them without the body jumping.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
TRAYS = ['velvet', 'arcade', 'grove', 'forge', 'cavern', 'void', 'lair']


def key_out(im, thr=120):
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    key = np.median(border, axis=0)
    dist = np.sqrt(((a - key) ** 2).sum(axis=2))
    near = dist < thr
    reach = np.zeros_like(near)
    reach[0], reach[-1], reach[:, 0], reach[:, -1] = near[0], near[-1], near[:, 0], near[:, -1]
    while True:
        grown = reach.copy()
        grown[1:] |= reach[:-1]; grown[:-1] |= reach[1:]; grown[:, 1:] |= reach[:, :-1]; grown[:, :-1] |= reach[:, 1:]
        grown &= near
        if (grown == reach).all():
            break
        reach = grown
    reach |= dist < 50                        # enclosed pockets of almost exactly the key (between wing and body)
    alpha = np.where(reach, 0.0, 255.0)
    rgb = a.copy()
    ex = np.clip(rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2]) - 12, 0, None)
    kex = max(1.0, key[1] - max(key[0], key[2]))
    f = np.clip(1 - ex / kex, 0.04, 1)
    for c in range(3):
        rgb[..., c] = np.clip((rgb[..., c] - (1 - f) * key[c]) / f, 0, 255)
    alpha = alpha * f
    alpha_im = Image.fromarray(alpha.astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).convert('RGBA')
    out.putalpha(alpha_im)
    return out


def fit(im, longest):
    im = im.copy()
    im.thumbnail((longest, longest), Image.LANCZOS)
    return im


def main(raw):
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(raw, n + '.png')
    save = lambda im, name, q=80: im.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=q, method=6)
    save(fit(Image.open(p('title')).convert('RGB'), 1920), 'title', 78)
    awake, asleep = key_out(Image.open(p('dragon'))), key_out(Image.open(p('dragon-sleep')))
    ba, bs = awake.getbbox(), asleep.getbbox()
    box = (min(ba[0], bs[0]), min(ba[1], bs[1]), max(ba[2], bs[2]), max(ba[3], bs[3]))
    save(fit(awake.crop(box), 640), 'dragon', 86)
    save(fit(asleep.crop(box), 640), 'dragon-sleep', 86)
    for t in TRAYS:
        save(fit(Image.open(p('floor-' + t)).convert('RGB'), 1024), 'floor-' + t, 80)
        save(fit(Image.open(p('scene-' + t)).convert('RGB'), 1376), 'scene-' + t, 74)
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print('wrote', OUT, len(os.listdir(OUT)), 'files', round(total / 1e6, 2), 'MB')


if __name__ == '__main__':
    main(sys.argv[1])
