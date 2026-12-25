#!/usr/bin/env python3
"""BULKHEAD art pipeline: raw fal pictures (dev/art/raw/*.png) -> game-191/art/.

    python3 -I game-191/dev/art/export.py [pictures|sheets|textures]

- pictures: portraits, backdrops, bosses -> webp. A pale painted border is cropped off.
- sheets: icons on a magenta key are cut out cell by cell and packed into one webp atlas per sheet (128 px cells), plus
  the nine codex creatures (256 px).
- textures: made to tile by cross-fading the picture with itself shifted half way, evened out, and given a normal map
  derived from its brightness. Needs Pillow and numpy only.
"""
import os
import sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'art'))
os.makedirs(OUT, exist_ok=True)
only = set(sys.argv[1:])
want = lambda k: not only or k in only
load = lambda n: Image.open(os.path.join(RAW, n + '.png')).convert('RGB')


def save(im, name, q=82):
    p = os.path.join(OUT, name + '.webp')
    im.save(p, quality=q, method=6)
    print(f'{name}.webp {im.size} {os.path.getsize(p) // 1024} KB')


def key_out(im):
    """RGBA from a picture on a magenta key: alpha from 'magentaness', then the key's tint taken out of the edge."""
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    ring = np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3), a[:, :8].reshape(-1, 3), a[:, -8:].reshape(-1, 3)])
    bg = np.median(ring, axis=0)
    base = min(bg[0], bg[2]) - bg[1]
    m = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]                # 0 for neutral, warm and teal colours; high for the key
    alpha = 1 - np.clip((m / max(base, 1) - 0.22) / 0.55, 0, 1)
    c = (a - bg * (1 - alpha[..., None])) / np.maximum(alpha[..., None], 0.05)
    spill = np.maximum(np.minimum(c[..., 0], c[..., 2]) - np.maximum(c[..., 1], 0) - 24, 0) * (alpha < 0.98)
    c[..., 0] -= spill; c[..., 2] -= spill
    return np.dstack([np.clip(c, 0, 255), alpha * 255]).astype(np.uint8)


def sheet(name, cols, rows, cell, out, violet=(), inset=0):
    im = load(name)
    W, H = im.size
    atlas = Image.new('RGBA', (cols * cell, rows * cell))
    for r in range(rows):
        for c in range(cols):
            box = (round(c * W / cols) + inset, round(r * H / rows) + inset, round((c + 1) * W / cols) - inset, round((r + 1) * H / rows) - inset)
            rgba = key_out(im.crop(box))
            al = rgba[..., 3]
            al[al < 26] = 0
            ys, xs = np.nonzero(al > 60)
            fig = Image.fromarray(rgba).crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
            k = (cell - 6) / max(fig.size)
            fig = fig.resize((max(1, round(fig.width * k)), max(1, round(fig.height * k))), Image.LANCZOS)
            atlas.paste(fig, (c * cell + (cell - fig.width) // 2, r * cell + (cell - fig.height) // 2), fig)
    save(atlas, out, 86)


if want('pictures'):
    for n in ['oda', 'quill', 'rivet', 'varga', 'dolly']:
        im = load('por-' + n)
        save(im.resize((480, round(480 * im.height / im.width)), Image.LANCZOS), 'por-' + n, 84)
    save(load('title').resize((1920, 1072), Image.LANCZOS), 'title', 80)
    for n in ['bg-habitat', 'bg-foundry', 'bg-labs', 'bg-hive', 'bg-lost', 'bg-won', 'bg-topside', 'boss-broodguard', 'boss-slagmaw', 'boss-choir', 'boss-matriarch']:
        im = load(n)
        if n == 'bg-habitat':
            im = im.crop((26, 26, im.width - 26, im.height - 26))
        save(im.resize((1280, 714), Image.LANCZOS), n, 78)
if want('sheets'):
    sheet('sheet-items1', 4, 4, 128, 'items1'); sheet('sheet-items2', 4, 4, 128, 'items2')
    sheet('sheet-perks', 4, 4, 128, 'perks'); sheet('sheet-upgrades', 4, 4, 128, 'upgrades')
    sheet('sheet-perks2', 4, 4, 128, 'perks2', inset=6); sheet('sheet-extras', 4, 2, 160, 'extras', inset=12)
    sheet('sheet-guns', 4, 3, 160, 'guns'); sheet('sheet-codex', 3, 3, 256, 'codex')
if want('textures'):
    def tileable(im, n):
        a = np.asarray(im.resize((n, n), Image.LANCZOS)).astype(np.float32)
        low = np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(n / 6))).astype(np.float32)
        a = a - (low - low.mean(axis=(0, 1))) * 0.7
        s = np.roll(a, (n // 2, n // 2), (0, 1))
        t = np.abs(np.linspace(-1, 1, n))
        edge = np.clip((np.maximum(t[None, :], t[:, None]) - 0.86) / 0.12, 0, 1)[..., None]
        edge = edge * edge * (3 - 2 * edge)
        return np.clip(a * (1 - edge) + s * edge, 0, 255)

    def normal(a, k):
        l = a.mean(axis=2) / 255
        l = np.asarray(Image.fromarray((l * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
        dx = (np.roll(l, -1, 1) - np.roll(l, 1, 1)) * k
        dy = (np.roll(l, -1, 0) - np.roll(l, 1, 0)) * k
        n = np.dstack([-dx, dy, np.ones_like(l)])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        return Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8))

    for i in range(4):
        for kind in ('floor', 'wall'):
            a = tileable(load(f'tex-{kind}{i}'), 1024 if kind == 'floor' else 512)
            save(Image.fromarray(a.astype(np.uint8)), f'{kind}{i}', 76)
            save(normal(a, 3.2), f'{kind}{i}n', 74)
    c = load('tex-crates'); h = c.width // 2
    atlas = Image.new('RGB', (1024, 256))
    for i, (x, y) in enumerate([(0, 0), (h, 0), (0, h), (h, h)]):
        atlas.paste(c.crop((x + 5, y + 5, x + h - 5, y + h - 5)).resize((256, 256), Image.LANCZOS), (i * 256, 0))
    save(atlas, 'crates', 82)
    p = load('posters'); atlas = Image.new('RGB', (1024, 256)); w, hh = p.width / 4, p.height / 2
    for i in range(8):
        x, y = (i % 4) * w, (i // 4) * hh
        atlas.paste(p.crop((round(x + 22), round(y + 14), round(x + w - 22), round(y + hh - 14))).resize((128, 128), Image.LANCZOS), (i * 128, 0))
    save(atlas.crop((0, 0, 1024, 128)), 'posters', 82)
