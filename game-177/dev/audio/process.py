#!/usr/bin/env python3
"""WYRM ROM audio pipeline: raw ElevenLabs downloads -> game-177/audio/*.mp3 (needs ffmpeg).

    python3 -I game-177/dev/audio/process.py RAW_DIR

RAW_DIR holds music-*.mp3, sfx-*.mp3 and dot-all.mp3 (Old Dot's twelve lines in one take, separated by
[long pause]), named as in dev/audio/README.md.

- Music is loudness-normalised, given a short fade in and a fade out (long for the loops so the seam is soft), and
  encoded at 80 kbps stereo.
- Effects lose their leading and trailing silence, are normalised and encoded at 96 kbps mono.
- Old Dot's take is cut at its long pauses: every silence of at least 0.9 s is a line break (the [long pause] tags
  come out at 0.95-1.25 s; the pauses inside a line, at commas and an ellipsis, stay under 0.8 s). The script
  refuses to write the voice lines unless it finds exactly LINES - 1 such breaks. Each line is trimmed, normalised and
  encoded at 64 kbps mono.
"""
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'audio'))
# the order of the lines in the take, as the vo names in DOT (js/sim/data.js)
LINES = ['meet', 'folk', 'castle', 'boss1', 'boss2', 'boss3', 'floppy', 'boss4', 'final', 'ending', 'kingdom', 'hungry']
LOOP = {'desktop', 'dungeon', 'boss', 'deep'}


def ff(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def silences(path, db=-38, d=0.9):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', f'silencedetect=noise={db}dB:d={d}',
                        '-f', 'null', '-'], capture_output=True, text=True)
    st = [float(x) for x in re.findall(r'silence_start: ([0-9.]+)', r.stderr)]
    en = [float(x) for x in re.findall(r'silence_end: ([0-9.]+)', r.stderr)]
    return list(zip(st, en))


def duration(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                       capture_output=True, text=True)
    return float(r.stdout.strip())


def main(raw):
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(raw, n)
    for f in sorted(os.listdir(raw)):
        if f.startswith('music-'):
            name = f[6:-4]
            d = duration(p(f))
            fade = 2.0 if name in LOOP else 3.0
            ff('-i', p(f), '-af', f'loudnorm=I=-18:TP=-1.5,afade=t=in:d=0.2,afade=t=out:st={d - fade:.2f}:d={fade}',
               '-ac', '2', '-b:a', '80k', os.path.join(OUT, f'music-{name}.mp3'))
        elif f.startswith('sfx-'):
            ff('-i', p(f), '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1,areverse,'
               'silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=0.04,areverse',
               '-ac', '1', '-b:a', '96k', os.path.join(OUT, f))

    src = p('dot-all.mp3')
    if os.path.exists(src):
        gaps = silences(src)
        if len(gaps) != len(LINES) - 1:
            sys.exit(f'dot-all.mp3: expected {len(LINES) - 1} long pauses, found {len(gaps)}: {gaps}')
        edges = [0.0] + [(s + e) / 2 for s, e in gaps] + [duration(src)]
        for i, name in enumerate(LINES):
            a, b = edges[i], edges[i + 1]
            ff('-i', src, '-ss', f'{a:.3f}', '-to', f'{b:.3f}', '-af',
               'silenceremove=start_periods=1:start_threshold=-45dB,areverse,'
               'silenceremove=start_periods=1:start_threshold=-45dB,areverse,'
               'loudnorm=I=-16:TP=-1.5,afade=t=in:d=0.02,areverse,afade=t=in:d=0.06,areverse',
               '-ac', '1', '-b:a', '64k', os.path.join(OUT, f'vo-dot-{name}.mp3'))
            print(f'vo-dot-{name}: {a:6.2f} .. {b:6.2f}')
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print('wrote', len(os.listdir(OUT)), 'files,', total // 1024, 'KB, to', OUT)


if __name__ == '__main__':
    main(sys.argv[1])
