#!/usr/bin/env python3
"""cut.py: the opening film. raw/ (see get.sh and capture.mjs) -> ../../trailer/trailer.mp4, captions.vtt, poster.webp.

    python3 game-201/dev/trailer/cut.py            # needs ffmpeg and Pillow; OUT=/some/folder writes elsewhere,
                                                   # DRAFT=1 encodes quickly, FRESH=1 redraws the moving stills

Every animated shot falls back to a slow move over its still, so the edit can be watched as an animatic before (or
without) the clips. The cuts sit on the music: lights at 7.5 s, the charge at 14.7 s, the logo at 28.65 s.
"""
import math
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
RAW, ART, OUT = HERE / 'raw', HERE.parent.parent / 'art', Path(os.environ.get('OUT') or HERE.parent.parent / 'trailer')
OUT.mkdir(parents=True, exist_ok=True)
W, H, FPS = 1280, 720, 24
LIGHTS, LOGO = 7.5, 28.65
HOLD = {'lantern': 1.3}            # the first frame waits this long, so the clip's lights land on the music's


def ff(*a):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, a)], check=True)


# shot, in point, length, the still's move (zoom from, zoom to, centre x, centre y)
CUTS = [('lantern', 0, 10.9, (1.0, 1.22, .72, .42)), ('slimes', 1.15, 3.8, (1.0, 1.16, .5, .62)), ('charge', .4, 2.4, (1.22, 1.0, .45, .45)), ('hoop', 1.5, 2.4, (1.02, 1.2, .6, .6)),
        ('play-battle', .1, 1.8, None), ('die', .8, 2.4, (1.0, 1.18, .62, .4)), ('midway', .4, 2.4, (1.2, 1.02, .4, .55)), ('play-night', .5, 1.9, None), ('finale', 0, 6.0, (1.1, 1.0, .5, .6))]
# voice.mp3 is one take: from, to, where it goes, and its captions (seconds into the take)
VOICE = [(0.02, 4.42, 1.3, [(.16, 1.8, 'When the sun goes down...'), (2.0, 4.4, 'somebody has to light the first lantern.')]),
         (5.12, 9.05, 7.95, [(5.2, 7.25, 'Ladies! Gentlemen!'), (7.35, 9.05, 'And... slimes.')]),
         (10.15, 12.5, 14.85, [(10.3, 12.5, 'By day, we clear the road!')]),
         (12.97, 14.35, 21.9, [(13.2, 14.35, 'With style!')]),
         (15.2, 17.85, 23.9, [(15.2, 17.85, 'And by night... we put on a show.')]),
         (18.7, 22.99, 28.35, [(18.7, 20.25, 'Twilight Midway!'), (21.0, 22.99, 'Come on. Open the gates!')])]
at, starts = 0, {}
for n, _, d, _ in CUTS:
    starts[n] = at
    at += d
TOTAL = at

# ---------------------------------------------------------------- shots that have no clip yet
def still(name, d, move):
    z0, z1, cx, cy = move
    a = Image.open(RAW / f'key-{name}.png').convert('RGB').resize((2560, 1440), Image.LANCZOS)
    b = Image.open(RAW / 'key-lit.png').convert('RGB').resize((2560, 1440), Image.LANCZOS) if name == 'lantern' else None
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', str(RAW / f'still-{name}.mp4')], stdin=subprocess.PIPE)
    for i in range(round(d * FPS)):
        t = i / FPS
        k = t / d
        z = z0 + (z1 - z0) * (k * k * (3 - 2 * k))
        im = a
        if b is not None:
            m = min(1, max(0, (t - LIGHTS + .08) / .35))
            im = a if m == 0 else b if m == 1 else Image.blend(a, b, m)
        w, h = 2560 / z, 1440 / z
        x, y = (2560 - w) * cx, (1440 - h) * cy
        p.stdin.write(im.resize((W, H), Image.BICUBIC, box=(x, y, x + w, y + h)).tobytes())
    p.stdin.close()
    p.wait()


files, holds = [], [HOLD.get(n, 0) if (RAW / f'shot-{n}.mp4').exists() else 0 for n, *_ in CUTS]
need = [(n, d, m) for n, _, d, m in CUTS if m and not (RAW / f'shot-{n}.mp4').exists()]
with ThreadPoolExecutor(4) as pool:                     # Pillow and ffmpeg both let go of the lock
    list(pool.map(lambda q: still(*q), [q for q in need if not (RAW / f'still-{q[0]}.mp4').exists() or os.environ.get('FRESH')]))
for name, a, d, move in CUTS:
    f = RAW / (f'{name}.mp4' if move is None else f'shot-{name}.mp4')
    if not f.exists():
        f, a = RAW / f'still-{name}.mp4', 0
    files.append((f, a, d))
real = {n: f.name.startswith('shot-') for (n, *_), (f, *_) in zip(CUTS, files)}

# ---------------------------------------------------------------- the logo drops into the empty sky
logo = Image.open(ART / 'logo.webp').convert('RGBA')
frames = RAW / 'f-logo'
frames.mkdir(exist_ok=True)
L0 = LOGO - starts['finale']
for i in range(round(CUTS[-1][2] * FPS)):
    t = i / FPS - L0 + .1
    f = Image.new('RGBA', (W, H))
    if t > 0:
        k = min(1, t / .26)
        s = 1.9 - .9 * (1 - (1 - k) ** 3)
        if t > .26:
            s = 1 + .07 * math.exp(-(t - .26) * 7) * math.cos((t - .26) * 26)
        w = round(500 * s)
        l = logo.resize((w, round(w * logo.height / logo.width)), Image.LANCZOS)
        if k < 1:
            l.putalpha(l.getchannel('A').point(lambda v: round(v * k)))
        f.alpha_composite(l, (round((W - w) / 2), max(0, round(150 - l.height / 2 + 3 * math.sin(t * 1.6)))))
    f.save(frames / f'{i:03d}.png', compress_level=1)

# ---------------------------------------------------------------- picture
inputs, graph = [], []
ZOOM = {}                             # e.g. {'play-battle': 1.3} goes in closer on a shot; mind the words at the edges
for i, (f, a, d) in enumerate(files):
    inputs += ['-ss', a, '-t', d, '-i', f]
    z = ZOOM.get(CUTS[i][0], 1)
    graph.append(f'[{i}:v]fps={FPS},crop=iw/{z}:ih/{z}:(iw-ow)*0.5:(ih-oh)*0.82,scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},setsar=1,format=yuv420p,tpad=start_mode=clone:start_duration={holds[i]}:stop_mode=clone:stop_duration=2,trim=duration={d},setpts=PTS-STARTPTS[v{i}]')
k = len(files)
inputs += ['-framerate', FPS, '-i', frames / '%03d.png']
graph.append(f'[v{k - 1}][{k}:v]overlay=0:0:format=auto,format=yuv420p[vend]')
graph.append(''.join(f'[v{i}]' for i in range(k - 1)) + f'[vend]concat=n={k}:v=1:a=0,fade=t=in:d=0.8,fade=t=out:st={TOTAL - .7}:d=0.7[v]')
k += 1

# ---------------------------------------------------------------- sound
fmt = 'aresample=48000,aformat=channel_layouts=stereo'
inputs += ['-i', RAW / 'music.mp3']
graph.append(f'[{k}:a]{fmt},volume=0.7,atrim=duration={TOTAL},afade=t=out:st={TOTAL - .8}:d=0.8[m]')
k += 1
for j, (a, b, s, _) in enumerate(VOICE):
    inputs += ['-ss', a, '-t', b - a, '-i', RAW / 'voice.mp3']
    graph.append(f'[{k}:a]{fmt},volume=1.55,afade=t=in:d=0.02,afade=t=out:st={b - a - .05}:d=0.05,adelay={round(s * 1000)}:all=1[o{j}]')
    k += 1
graph.append(''.join(f'[o{j}]' for j in range(len(VOICE))) + f'amix=inputs={len(VOICE)}:normalize=0,apad=whole_dur={TOTAL},asplit=2[vo][key]')
GAIN = dict(lantern=1.6, slimes=1.0, charge=.9, hoop=1.1, die=1.2, midway=1.3, finale=.7)
fx = [(f, a, d - h, starts[n] + h, GAIN[n]) for (n, *_), (f, a, d), h in zip(CUTS, files, holds) if real[n]]
mix, pre = '[md][vo]', '[m][key]sidechaincompress=threshold=0.03:ratio=5:attack=20:release=320[md]'
for j, (f, a, d, s, g) in enumerate(fx):
    inputs += ['-ss', a, '-t', d, '-vn', '-i', f]
    graph.append(f'[{k}:a]{fmt},volume={g},afade=t=in:d=0.03,afade=t=out:st={d - .2}:d=0.2,adelay={round(s * 1000)}:all=1[x{j}]')
    k += 1
if fx:
    graph.append(''.join(f'[x{j}]' for j in range(len(fx))) + f'amix=inputs={len(fx)}:normalize=0,apad=whole_dur={TOTAL}[fx]')
    mix = '[md][vo][fx]'
graph += [pre, f'{mix}amix=inputs={3 if fx else 2}:normalize=0,atrim=duration={TOTAL},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]']
ff(*inputs, '-filter_complex', ';'.join(graph), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryfast' if os.environ.get('DRAFT') else 'slow', '-crf', 23, '-maxrate', '2150k', '-bufsize', '4300k',
   '-g', 48, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-map_metadata', -1, OUT / 'trailer.mp4')


def stamp(t):
    return f'{int(t // 60):02d}:{t % 60:06.3f}'


(OUT / 'captions.vtt').write_text('WEBVTT\n\n' + '\n'.join(f'{stamp(s + a - v0)} --> {stamp(s + b - v0)}\n{text}\n' for v0, _, s, caps in VOICE for a, b, text in caps))
Image.open(RAW / 'key-finale.png').convert('RGB').resize((960, 536), Image.LANCZOS).save(OUT / 'poster.webp', quality=80, method=6)
print(f'{TOTAL:.1f} s; animated: {[n for n in real if real[n]] or "none yet"};', *(f'{p.name} {p.stat().st_size // 1024} KB' for p in sorted(OUT.iterdir())))
