#!/usr/bin/env python3
"""cut.py - the trailer: raw/ (see get.sh and capture.mjs) -> ../../trailer/trailer.mp4, captions.vtt, poster.webp. Needs ffmpeg and Pillow."""
import subprocess
from pathlib import Path
from PIL import Image, ImageFilter, ImageEnhance

HERE = Path(__file__).resolve().parent
RAW, ART, OUT = HERE / 'raw', HERE.parent.parent / 'art', HERE.parent.parent / 'trailer'
OUT.mkdir(exist_ok=True)
W, H, FPS = 1280, 720, 24
def ff(*a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, a)], check=True)

# clip, in point, length. The music's big hit is at 8.5 s: the ball meets the glass 0.45 s into its shot.
CUTS = [('shot-row', 1.3, 5.0), ('shot-hero', 0.3, 3.1), ('shot-smash', 0, 2.5), ('play-neon', 0, 1.9), ('play-ice', 0, 1.9), ('play-temple', 0, 2.0),
        ('shot-yard', 0.3, 4.8), ('play-yard', 0, 2.0), ('shot-moon', 0.5, 4.2), ('play-moon', 0, 1.75), ('end', 0, 5.75)]
# voice: file, start, speed, caption (split where he pauses)
VOICE = [('vo-1', 0.2, 1.0, [(0, 2.95, 'For eleven years, I stood in the back row...'), (3.4, 4.75, 'and got knocked down.')]),
         ('vo-2', 5.05, 1.08, [(0, 3.1, 'Then I asked who was in charge of knocking things down.')]),
         ('vo-3', 10.9, 1.0, [(0, 1.3, 'Thirty walls.'), (1.4, 3.0, 'Five balls each.')]),
         ('vo-4', 16.45, 1.0, [(0, 1.7, 'There is some dynamite.'), (2.0, 3.6, 'I filled in a form.')]),
         ('vo-5', 23.7, 1.0, [(0, 2.6, 'And six of them are on the moon.')]),
         ('vo-6', 30.4, 1.0, [(0, 1.4, 'Strikebreak.'), (1.85, 3.3, 'Mind the rubble.')])]
at, starts = 0, {}
for n, _, d in CUTS: starts[n] = at; at += d
TOTAL = at
# effects: file, in point, length, start, gain. Shots bring their own sound; real play borrows a crash and a blast from them.
FX = [('shot-row', 1.3, 5.0, 0, 1.6), ('shot-hero', 0.3, 3.1, starts['shot-hero'], 1.0), ('shot-smash', 0, 2.5, starts['shot-smash'], 0.85),
      ('shot-yard', 0.3, 4.8, starts['shot-yard'], 0.75), ('shot-moon', 0.5, 4.2, starts['shot-moon'], 1.5)]
FX += [('shot-smash', 0.45, 1.2, starts[n] + d, g) for n, d, g in (('play-neon', 0.25, 0.5), ('play-ice', 0.25, 0.4), ('play-moon', 0.3, 0.2))]
FX += [('shot-yard', 2.0, 1.6, starts[n] + d, g) for n, d, g in (('play-temple', 0.25, 0.5), ('play-yard', 0.25, 0.5), ('play-moon', 0.3, 0.4))]

# the end card: the game's own logo and Pip, over its neon hall
end = RAW / 'f-end'; end.mkdir(exist_ok=True)
back = Image.open(ART / 'back-neon.webp').convert('RGB').resize((1434, 800), Image.LANCZOS).filter(ImageFilter.GaussianBlur(5)); back = ImageEnhance.Brightness(back).enhance(0.62)
logo, pip = Image.open(ART / 'logo.webp').convert('RGBA'), Image.open(ART / 'pip-cheer.webp').convert('RGBA')
n = round(CUTS[-1][2] * FPS)
for i in range(n):
    t = i / FPS; f = back.crop((round(77 - 6 * t), 40, round(77 - 6 * t) + W, 40 + H)).convert('RGBA')
    k = min(1, t / 0.28); s = (1.6 - 0.6 * (1 - (1 - k) ** 3)) * (1 + 0.006 * t); w = round(720 * s); l = logo.resize((w, round(w * logo.height / logo.width)), Image.LANCZOS)
    f.alpha_composite(l, (max(0, round(500 - w / 2)), max(0, round(350 - l.height / 2))))
    u = min(1, max(0, (t - 0.35) / 0.4)); hop = abs(__import__('math').sin(max(0, t - 0.75) * 5)) * 26 * max(0, 1 - (t - 0.75) / 2.6)
    if u: p = pip.resize((300, round(300 * pip.height / pip.width)), Image.LANCZOS); f.alpha_composite(p, (910, max(0, round(H + 20 - (H - 170) * (1 - (1 - u) ** 3) - hop))))
    f.convert('RGB').save(end / f'{i:03d}.jpg', quality=94)
ff('-framerate', FPS, '-i', end / '%03d.jpg', '-c:v', 'libx264', '-crf', 14, '-pix_fmt', 'yuv420p', RAW / 'end.mp4')

inputs, vf = [], []
for i, (name, a, d) in enumerate(CUTS):
    inputs += ['-ss', a, '-t', d, '-i', RAW / f'{name}.mp4']
    vf.append(f'[{i}:v]fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=1,trim=duration={d},setpts=PTS-STARTPTS[v{i}]')
vf.append(''.join(f'[v{i}]' for i in range(len(CUTS))) + f'concat=n={len(CUTS)}:v=1:a=0,fade=t=in:d=0.4,fade=t=out:st={TOTAL - 0.5}:d=0.5[v]')
k = len(CUTS); af = []
inputs += ['-i', RAW / 'music.mp3']; af.append(f'[{k}:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.62,atrim=duration={TOTAL},afade=t=out:st={TOTAL - 0.6}:d=0.6[m]'); k += 1
for j, (name, s, speed, _) in enumerate(VOICE):
    inputs += ['-i', RAW / f'{name}.mp3']; af.append(f'[{k}:a]aresample=48000,aformat=channel_layouts=stereo,atempo={speed},volume=1.5,adelay={round(s * 1000)}:all=1[o{j}]'); k += 1
af.append(''.join(f'[o{j}]' for j in range(len(VOICE))) + f'amix=inputs={len(VOICE)}:normalize=0,apad=whole_dur={TOTAL},asplit=3[vo][key][key2]')
for j, (name, a, d, s, g) in enumerate(FX):
    inputs += ['-ss', a, '-t', d, '-vn', '-i', RAW / f'{name}.mp4']; af.append(f'[{k}:a]aresample=48000,aformat=channel_layouts=stereo,volume={g},afade=t=in:d=0.02,afade=t=out:st={d - 0.25}:d=0.25,adelay={round(s * 1000)}:all=1[x{j}]'); k += 1
af.append(''.join(f'[x{j}]' for j in range(len(FX))) + f'amix=inputs={len(FX)}:normalize=0,apad=whole_dur={TOTAL}[fx]')
af.append('[m][key]sidechaincompress=threshold=0.03:ratio=7:attack=15:release=300[md];[fx][key2]sidechaincompress=threshold=0.03:ratio=4:attack=10:release=250[fd]')
af.append(f'[md][fd][vo]amix=inputs=3:normalize=0,atrim=duration={TOTAL},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]')
ff(*inputs, '-filter_complex', ';'.join(vf + af), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', 25, '-maxrate', '2600k', '-bufsize', '5200k', '-g', 48,
   '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-map_metadata', -1, OUT / 'trailer.mp4')

stamp = lambda t: f'{int(t // 60):02d}:{t % 60:06.3f}'
(OUT / 'captions.vtt').write_text('WEBVTT\n\n' + '\n'.join(f'{stamp(s + a)} --> {stamp(s + b)}\n{text}\n' for _, s, _, c in VOICE for a, b, text in c))
Image.open(RAW / 'key-hero.png').convert('RGB').resize((960, 536), Image.LANCZOS).save(OUT / 'poster.webp', quality=80, method=6)
print(f'{TOTAL:.1f} s', *(f'{p.name} {p.stat().st_size // 1024} KB' for p in sorted(OUT.iterdir())))
