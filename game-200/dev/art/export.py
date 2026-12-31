#!/usr/bin/env python3
"""export.py: put the painted patrons into game-200/index.html.

raw/<curio id>.png holds one painting per patron: three panels, cross, calm and warm (see README.md).
Each panel is found by its white gutters, trimmed, cropped to 12:13 from the top so hats stay on, and the three are
packed into one WebP strip. The strips go into the page as data URIs, in <script id="patron-art">, so the game is
still one file.

    sh get.sh                 # download raw/ (while the fal links last)
    python3 export.py         # writes index.html and raw/contact.jpg
"""
import base64
import io
import json
import re
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
PAGE = HERE.parent.parent / 'index.html'
IDS = ['lamp', 'apiary', 'pendant', 'mooncat', 'theodolite', 'astrolabe', 'locket', 'musicbox', 'reliquary', 'talisman', 'watch', 'vesper']
W, H = 360, 390


def panel(im, i):
    """The i-th third, without its gutter: drop rows and columns that are mostly white, then the drawn border."""
    t = im.width / 3
    p = im.crop((round(i * t), 0, round((i + 1) * t), im.height))
    g = p.convert('L').point(lambda v: 255 if v > 235 else 0)
    cols = [x for x in range(p.width) if sum(g.crop((x, 0, x + 1, p.height)).tobytes()) < 255 * p.height * .6]
    rows = [y for y in range(p.height) if sum(g.crop((0, y, p.width, y + 1)).tobytes()) < 255 * p.width * .6]
    # a sliver of the next panel can sit beyond the gutter: keep the longest run
    def run(v):
        best, start = (0, 0), 0
        for k in range(1, len(v) + 1):
            if k == len(v) or v[k] != v[k - 1] + 1:
                if v[k - 1] - v[start] > best[1] - best[0]:
                    best = (v[start], v[k - 1])
                start = k
        return best
    (x0, x1), (y0, y1) = run(cols), run(rows)
    p = p.crop((x0 + 9, y0 + 7, x1 - 8, y1 - 7))
    w = min(p.width, p.height * W / H)
    h = w * H / W
    x = (p.width - w) / 2
    return p.crop((round(x), 0, round(x + w), round(h))).resize((W, H), Image.LANCZOS)


out, sheet = {}, Image.new('RGB', (W * 6, H * 6))
for n, i in enumerate(IDS):
    im = Image.open(HERE / 'raw' / f'{i}.png').convert('RGB')
    strip = Image.new('RGB', (W * 3, H))
    for k in range(3):
        strip.paste(panel(im, k), (W * k, 0))
    buf = io.BytesIO()
    strip.save(buf, 'WEBP', quality=74, method=6)
    out[i] = 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
    sheet.paste(strip, (W * 3 * (n % 2), H * (n // 2)))
sheet.save(HERE / 'raw' / 'contact.jpg', quality=85)

block = '<script type="application/json" id="patron-art">\n' + json.dumps(out, indent=0) + '\n</script>'
s = PAGE.read_text(encoding='utf8')
s, count = re.subn(r'<script type="application/json" id="patron-art">.*?</script>', lambda m: block, s, flags=re.S)
assert count == 1, 'index.html has no patron-art block'
PAGE.write_text(s, encoding='utf8')
print(f'{len(out)} patrons, {len(block) // 1024} KB')
