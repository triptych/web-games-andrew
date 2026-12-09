#!/usr/bin/env python3
"""Cut the fal Nano Banana 3 pose sheets into per-fighter pose atlases.

usage: python3 -I dev/art/poses.py RAW_DIR [PREVIEW_DIR]

RAW_DIR holds <key>.png (or the lossless <key>.webp kept in dev/art/poses-raw), one sheet per
fighter as it came from fal (2720x1530, transparent):
six frames in a 3x2 grid, IDLE PUNCH KICK / SPECIAL GUARD HURT, all facing right.

For each sheet it finds the gap between the rows and the two gaps in each row, takes every shape in
a cell as that frame, scales the sheet so the IDLE frame's body is SPRITE_H px tall (the height of
the fighter's own sprite), and writes
  art/fighters/poses/<key>.webp   PUNCH KICK SPECIAL GUARD HURT side by side, at POSE_SCALE
  js/view/posemeta.js             each frame's rectangle in that file and its foot point
The IDLE frame is only the yardstick: the game keeps the fighter's own sprite for standing.

Frames the model drew facing left are mirrored: those named in poses-flip.json, as
{"<key>": [frame numbers 1-5]}, after a look at the preview sheets.
PREVIEW_DIR, if given, gets contact sheets: every fighter's sprite then its five frames, on one
foot line, at game scale, each with its number and key.
"""
import json, sys, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, '..', '..'))
SPRITE_H = 440
POSE_SCALE = 0.6      # the pose atlases are stored at 60% of sprite size; the view scales them back
NAMES = ['idle', 'punch', 'kick', 'special', 'guard', 'hurt']
FLIP = json.load(open(os.path.join(HERE, 'poses-flip.json'))) if os.path.exists(os.path.join(HERE, 'poses-flip.json')) else {}
DROP = json.load(open(os.path.join(HERE, 'poses-drop.json'))) if os.path.exists(os.path.join(HERE, 'poses-drop.json')) else []


def gap(prof, lo, hi, target):
    """The middle of the empty run nearest target in prof[lo:hi], else its lowest point."""
    seg = prof[lo:hi]
    z = np.nonzero(seg == 0)[0]
    if len(z):
        runs = np.split(z, np.nonzero(np.diff(z) > 1)[0] + 1)
        best = min(runs, key=lambda r: abs(lo + (r[0] + r[-1]) / 2 - target))
        return lo + int((best[0] + best[-1]) / 2), True
    return lo + int(np.argmin(seg)), False


def cut(path):
    a = np.array(Image.open(path).convert('RGBA'))
    h, w = a.shape[:2]
    fg = a[..., 3] > 40
    fg = ndi.binary_opening(fg, iterations=1)
    lab, n = ndi.label(fg, structure=np.ones((3, 3)))
    if n:
        areas = ndi.sum(fg, lab, range(1, n + 1))
        keep = np.zeros(n + 1, bool)
        keep[1:] = areas >= 150
        fg = keep[lab]
    notes = []
    yc, clean = gap(fg.sum(1), int(h * 0.3), int(h * 0.7), h / 2)
    if not clean:
        notes.append('rows touch')
    frames = []
    for r, (y0, y1) in enumerate([(0, yc), (yc, h)]):
        band = fg[y0:y1]
        prof = band.sum(0)
        cuts = [0]
        for c in (1, 2):
            x, ok = gap(prof, int(w * (c / 3 - 0.14)), int(w * (c / 3 + 0.14)), w * c / 3)
            if not ok:
                notes.append(f'row {r + 1} cells touch')
            cuts.append(x)
        cuts.append(w)
        for c in range(3):
            x0, x1 = cuts[c], cuts[c + 1]
            m = band[:, x0:x1].copy()
            if not m.any():
                frames.append(None)
                notes.append(f'frame {r * 3 + c + 1} empty')
                continue
            l2, n2 = ndi.label(m, structure=np.ones((3, 3)))
            ar = ndi.sum(m, l2, range(1, n2 + 1))
            main = int(np.argmax(ar)) + 1
            # drop crumbs: shapes under 1% of the main one that sit away from it
            near = ndi.distance_transform_edt(l2 != main) <= 40
            touched = set(np.unique(l2[near]).tolist())
            crumbs = [li for li in range(1, n2 + 1)
                      if li != main and ar[li - 1] < ar[main - 1] * 0.01 and li not in touched]
            if crumbs:
                m[np.isin(l2, crumbs)] = False
            ys, xs = np.nonzero(m)
            by0, by1, bx0, bx1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            mm = (l2 == main)[by0:by1, bx0:bx1]
            mys = np.nonzero(mm.any(1))[0]
            top, bot = mys.min(), mys.max() + 1
            # foot point: middle of the main shape's lowest 8% of rows
            f0 = int(bot - (bot - top) * 0.08)
            fx_on = np.nonzero(mm[f0:bot].any(0))[0]
            fx = (fx_on.min() + fx_on.max()) / 2
            img = a[y0 + by0:y0 + by1, x0 + bx0:x0 + bx1].copy()
            img[..., 3] = np.where(m[by0:by1, bx0:bx1], img[..., 3], 0)
            frames.append(dict(img=img, top=top, bot=bot, fx=fx, w=bx1 - bx0, h=by1 - by0))
    return frames, notes


def main():
    raw = sys.argv[1]
    prev = sys.argv[2] if len(sys.argv) > 2 else None
    sys.path.insert(0, HERE)
    meta_js = open(os.path.join(GAME, 'js', 'view', 'spritemeta.js')).read()
    sprites = json.loads(meta_js.split('export const SPRITES = ')[1].rstrip().rstrip(';'))
    out_dir = os.path.join(GAME, 'art', 'fighters', 'poses')
    os.makedirs(out_dir, exist_ok=True)
    poses = {}
    report = []
    for key in sprites:
        path = next((p for p in (os.path.join(raw, key + e) for e in ('.png', '.webp')) if os.path.exists(p)), None)
        if path is None or key in DROP:
            report.append((key, 'no sheet'))
            continue
        frames, notes = cut(path)
        idle = frames[0]
        if idle is None or any(f is None for f in frames[1:]):
            report.append((key, 'missing frames ' + ', '.join(notes)))
            continue
        sc = SPRITE_H / (idle['bot'] - idle['top'])
        flips = set(FLIP.get(key, []))
        cells = []
        for i, f in enumerate(frames[1:], 1):
            im = Image.fromarray(f['img'], 'RGBA')
            W, H = max(1, round(f['w'] * sc * POSE_SCALE)), max(1, round(f['h'] * sc * POSE_SCALE))
            im = im.resize((W, H), Image.LANCZOS)
            fx = f['fx'] * sc * POSE_SCALE
            if i in flips:
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
                fx = W - fx
            cells.append((im, fx, f['bot'] * sc * POSE_SCALE, f))
        # one row, 2 px apart; frame rects are [x, y, w, h, fx, fy] in atlas px
        AW = sum(c[0].width for c in cells) + 2 * (len(cells) - 1)
        AH = max(c[0].height for c in cells)
        atlas = Image.new('RGBA', (AW, AH), (0, 0, 0, 0))
        rects, x = [], 0
        for im, fx, fy, f in cells:
            atlas.paste(im, (x, 0))
            rects.append([x, 0, im.width, im.height, round(fx), round(fy)])
            x += im.width + 2
        atlas.save(os.path.join(out_dir, key + '.webp'), 'WEBP', quality=75, method=4)
        poses[key] = rects
        # facing check: a punch, kick or special should reach further forward than back
        warn = []
        for i, (im, fx, fy, f) in enumerate(cells, 1):
            front, back = im.width - fx, fx
            if i in (1, 2, 3) and back > front * 1.2:
                warn.append(f'{NAMES[i]} reaches back')
        report.append((key, '; '.join(notes + warn) or 'ok', round(sc, 3)))
        if prev:
            cells_prev = [(Image.open(os.path.join(GAME, 'art', 'fighters', key + '.webp')), sprites[key]['fx'], sprites[key]['fy'], 1.0)]
            for im, fx, fy, f in cells:
                cells_prev.append((im, fx, fy, POSE_SCALE))
            poses.setdefault('_prev', []).append((key, cells_prev))
    js = ('// Generated by dev/art/poses.py: the pose frames in art/fighters/poses/<key>.webp.\n'
          '// Frames: ' + ', '.join(NAMES[1:]) + '. Each is [x, y, w, h, fx, fy] in atlas px; the atlas is\n'
          f'// stored at POSE_SCALE of sprite size. Fighters missing here keep their single sprite.\n'
          f"export const POSE_SCALE = {POSE_SCALE};\n"
          f"export const POSE_NAMES = {json.dumps(NAMES[1:])};\n"
          'export const POSES = ' + json.dumps({k: v for k, v in poses.items() if k != '_prev'}, separators=(',', ':')) + ';\n')
    open(os.path.join(GAME, 'js', 'view', 'posemeta.js'), 'w').write(js)
    for r in report:
        if r[1] != 'ok':
            print(*r)
    print(len([k for k in poses if k != '_prev']), 'pose atlases')
    if prev:
        os.makedirs(prev, exist_ok=True)
        rows = poses['_prev']
        per = 10
        th = 130          # body height in the preview
        cw = 150
        for p in range(0, len(rows), per):
            chunk = rows[p:p + per]
            P = Image.new('RGB', (cw * 6, len(chunk) * (th + 70)), (60, 62, 72))
            d = ImageDraw.Draw(P)
            for ri, (key, cells_prev) in enumerate(chunk):
                gy = ri * (th + 70) + th + 50
                d.line([(0, gy), (cw * 6, gy)], fill=(90, 92, 105))
                for ci, (im, fx, fy, s) in enumerate(cells_prev):
                    k = th / SPRITE_H / s
                    t = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
                    ox = ci * cw + cw // 2 - round(fx * k)
                    oy = gy - round(fy * k)
                    P.paste(t, (ox, oy), t)
                d.text((4, ri * (th + 70) + 2), key, fill=(255, 255, 0))
            P.save(os.path.join(prev, f'poses-{p // per:02d}.jpg'), quality=82)


if __name__ == '__main__':
    main()
