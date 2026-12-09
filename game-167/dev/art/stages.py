#!/usr/bin/env python3
"""Stage backdrops: raw 3168x1344 (21:9) ElevenLabs renders -> art/stages/<key>.webp at 2400 px wide.

usage: python3 -I dev/art/stages.py RAW_DIR      (RAW_DIR holds stage-<key>.png)
The floor line of each stage (where the fighters' feet go, as a fraction of the image height) is in
js/view/stages.js; the prompts are in dev/art/README.md.
"""
import os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'art', 'stages'))
KEYS = 'neon hangar deepwood crypt castle arcade harbor candy village library roost void'.split()

os.makedirs(OUT, exist_ok=True)
for k in KEYS:
    im = Image.open(os.path.join(sys.argv[1], f'stage-{k}.png')).convert('RGB')
    im = im.resize((2400, round(2400 * im.height / im.width)), Image.LANCZOS)
    im.save(os.path.join(OUT, k + '.webp'), 'WEBP', quality=76, method=5)
    print(k, im.size, os.path.getsize(os.path.join(OUT, k + '.webp')) // 1024, 'KB')
