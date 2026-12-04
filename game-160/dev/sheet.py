"""Tile dev/shots/<prefix>-*.png into one contact sheet: python3 dev/sheet.py <prefix> [out.png] [cols]"""
import sys, glob, os
from PIL import Image, ImageDraw
prefix = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else f'dev/shots/{prefix}-sheet.png'; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 3
order = ['tower', 'oak', 'forest', 'ford', 'cove', 'cragside', 'garden', 'vista', 'cave']
files = [f'dev/shots/{prefix}-{n}.png' for n in order if os.path.exists(f'dev/shots/{prefix}-{n}.png')]
w, h = 640, 380
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (cols * w, rows * h), 'black')
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB').resize((w, h))
    ImageDraw.Draw(im).text((8, 6), os.path.basename(f)[len(prefix) + 1:-4], fill='white')
    sheet.paste(im, ((i % cols) * w, (i // cols) * h))
sheet.save(out); print(out)
