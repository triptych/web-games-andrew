#!/usr/bin/env python3
"""Rebuild art/heads.webp from the exported sprites in art/fighters/.

usage: python3 dev/art/heads.py [PREVIEW.png]

export.py centres each head crop on the full width of the top rows, so a staff or a
raised weapon drags it off the face. This finds the head as the densest column band
in the top third of the sprite (heads are solid, staffs are thin), then crops a
square from the first solid row of that band. Slots and cell size come from
js/view/spritemeta.js, so nothing else changes.
"""
import json, os, re, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, '..', '..'))
HEAD, COLS, SPRITE_H = 96, 16, 440

src = open(os.path.join(GAME, 'js', 'view', 'spritemeta.js')).read()
meta = json.loads(re.search(r'SPRITES = (\{.*\});', src).group(1))
hs = SPRITE_H * 0.30            # crop size: 30% of the body, as in export.py
band = int(hs * 0.5)            # the column band that has to be mostly head
rows = (len(meta) + COLS - 1) // COLS
atlas = Image.new('RGBA', (COLS * HEAD, rows * HEAD), (0, 0, 0, 0))
for k, m in meta.items():
    img = Image.open(os.path.join(GAME, 'art', 'fighters', k + '.webp')).convert('RGBA')
    a = np.asarray(img)[..., 3] > 128
    top = m['top']
    region = a[top: top + int(SPRITE_H * 0.34)]
    cs = region.sum(0).astype(float)
    # weight towards the body centre so a big prop beside the head does not win
    xs = np.arange(len(cs))
    cs *= np.exp(-((xs - m['cx']) / (m['bw'] * 0.55)) ** 2)
    win = np.convolve(cs, np.ones(band), 'valid')
    hx = int(np.argmax(win)) + band // 2
    cols = a[:, max(0, hx - band // 2): hx + band // 2]
    solid = np.nonzero(cols.sum(1) > band * 0.3)[0]
    hy = int(solid[0]) if len(solid) else top
    x0, y0 = hx - hs / 2, hy - hs * 0.10
    head = img.crop((round(x0), round(y0), round(x0 + hs), round(y0 + hs))).resize((HEAD, HEAD), Image.LANCZOS)
    s = m['slot']
    atlas.paste(head, ((s % COLS) * HEAD, (s // COLS) * HEAD))
atlas.save(os.path.join(GAME, 'art', 'heads.webp'), 'WEBP', quality=82, method=4)
if len(sys.argv) > 1:
    bg = Image.new('RGBA', atlas.size, (40, 30, 70, 255))
    bg.alpha_composite(atlas)
    bg.convert('RGB').save(sys.argv[1])
print('heads.webp:', len(meta), 'heads')
