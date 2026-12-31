#!/usr/bin/env python3
"""sprite.py OUT_DIR - bigger eyes and one broad stripe on raw/sprite.png, so Pip still has a face at 32 x 40 px.
Writes OUT_DIR/game-199.png for dev/make-sprites.py --src OUT_DIR --only game-199."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
im = Image.open(Path(__file__).resolve().parent / 'raw' / 'sprite.png').convert('RGB')
d = ImageDraw.Draw(im)
INK, WHITE, PINK, RED = (30, 20, 40), (255, 255, 255), (255, 150, 150), (225, 30, 35)
def eye(x): d.rectangle((x, 226, x + 29, 276), fill=INK); d.rectangle((x + 4, 230, x + 15, 243), fill=WHITE)
d.rectangle((126, 214, 224, 310), fill=WHITE); eye(130); eye(191); d.rectangle((160, 288, 190, 298), fill=(150, 60, 70))
d.rectangle((414, 214, 496, 310), fill=WHITE); eye(422); eye(473); d.rectangle((452, 288, 478, 298), fill=(150, 60, 70))
d.rectangle((690, 214, 752, 310), fill=WHITE); eye(718)
for x0, x1 in ((130, 220), (412, 496), (662, 748), (906, 996), (1176, 1272)): d.rectangle((x0, 322, x1, 372), fill=RED)
im.save(Path(sys.argv[1]) / 'game-199.png')
