"""Cut the painted sheets into the game's art.

    python3 -I game-189/dev/art/export.py RAWDIR      # RAWDIR holds icons.png, misc.png, st0.png ... (see README.md)

Each sheet is a grid of figures on a transparent background. Every cell is trimmed to its paint, centred in a square
and saved as WebP, so the page can size any picture by its box alone.
"""
import sys
from pathlib import Path
from PIL import Image

RAW = Path(sys.argv[1]); ART = Path(__file__).resolve().parents[2] / 'art'
SHEETS = [
    ('icons', 'icon', 4, 4, 192, 'calendar gemjar moon punch clock wheel scratch slots wrap plinko capsule boxes safe trophy ads tag'),
    ('misc', 'icon', 5, 5, 176, 'coin gem ticket bolt gift piggy balloon freeze flame book tv pass button hammer rocket cherry star crown clover heart crescent medal lock check up'),
    ('machines', 'fair', 4, 3, 224, 'm1 m2 m3 m4 m5 m6 m7 m8 m9 m10 m11 plot'),
    ('chests', 'icon', 4, 2, 288, 'c1a c2a c3a c4a c1b c2b c3b c4b'),
    ('robots', 'robot', 4, 3, 128, ' '.join(f'r{i}' for i in range(12))),
    ('months', 'sticker', 4, 3, 224, ' '.join(f'month{i + 1}' for i in range(12))),
    ('dot', 'dot', 3, 2, 420, 'wave joy wow wink sleep point'),
] + [(f'st{n}', 'sticker', 4, 4, 224, ' '.join(f's{2 * n + i // 8}{i % 8}' for i in range(16))) for n in range(3)]

for sheet, folder, cols, rows, px, names in SHEETS:
    im = Image.open(RAW / f'{sheet}.png').convert('RGBA'); cw, ch = im.width / cols, im.height / rows
    (ART / folder).mkdir(parents=True, exist_ok=True)
    for i, name in enumerate(names.split()):
        c, r = i % cols, i // cols
        cell = im.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch)))
        box = cell.getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox()
        fig = cell.crop(box); n = max(fig.size) + 8
        sq = Image.new('RGBA', (n, n)); sq.paste(fig, ((n - fig.width) // 2, (n - fig.height) // 2))
        sq.convert('RGBa').resize((px, px), Image.LANCZOS).convert('RGBA').save(ART / folder / f'{name}.webp', quality=86, method=6)

coin = Image.open(RAW / 'bigcoin.png').convert('RGBA'); coin = coin.crop(coin.getchannel('A').getbbox())
coin.convert('RGBa').resize((640, 640), Image.LANCZOS).convert('RGBA').save(ART / 'bigcoin.webp', quality=88, method=6)
Image.open(RAW / 'key.png').convert('RGB').resize((1400, 1400), Image.LANCZOS).save(ART / 'key.webp', quality=82, method=6)
Image.open(RAW / 'lobby.png').convert('RGB').resize((1350, 1800), Image.LANCZOS).save(ART / 'lobby.webp', quality=80, method=6)
ads = Image.open(RAW / 'ads.png').convert('RGB'); W, H = ads.size
for i in range(6):                                  # inside the white rules the painter left between the pictures
    x, y = (i % 3) * W / 3, (i // 3) * H / 2
    ads.crop((round(x + W * .012), round(y + H * .022), round(x + W * .321), round(y + H * .478))).resize((640, 640), Image.LANCZOS).save(ART / f'ad{i}.webp', quality=80, method=6)
files = list(ART.rglob('*.webp')); print(len(files), 'pictures', sum(f.stat().st_size for f in files) // 1024, 'KB')
