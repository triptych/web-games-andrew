#!/usr/bin/env python3
"""The art under the clear plastics that fill a board's gaps. python3 game-197/dev/art/plastic.py <folder of png>   → art/plastic/<id>.webp"""
import sys, os
from PIL import Image
out = os.path.join(os.path.dirname(__file__), '../../art/plastic'); os.makedirs(out, exist_ok=True)
for k, (x0, y0, x1, y1) in dict(sunny=(.05, .05, .95, .95), camp=(.03, .03, .97, .97), koi=(.03, .03, .97, .97), rink=(.2, .2, .78, .78), snow=(.12, .1, .92, .9), deep=(.1, .06, .9, .86), tea=(.2, .1, .92, .82), moon=(.03, .03, .97, .97), dragon=(.06, .06, .94, .94), lucky=(.17, .18, .77, .78)).items():
    im = Image.open(f'{sys.argv[1]}/{k}.png').convert('RGB'); w, h = im.size; im.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h))).resize((560, 560), Image.LANCZOS).save(f'{out}/{k}.webp', quality=80)
