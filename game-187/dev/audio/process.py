#!/usr/bin/env python3
"""AETHERIAL GENESIS audio pipeline: raw ElevenLabs downloads -> game-187/audio/*.mp3 (needs ffmpeg).

    python3 -I game-187/dev/audio/process.py RAW_DIR

RAW_DIR holds the music (<theme>.mp3), sfx-*.mp3 and vo-*.mp3 as named in dev/audio/README.md. A voice take with
several lines has them separated by long pauses: the longest pauses are found with ffmpeg's silencedetect and the take
is cut there (adapted from game-126).
"""
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'audio'))
# each voice take holds these lines in order, separated by long pauses
TAKES = {
    'narrator': ['intro', 'world', 'mortals', 'level', 'rifts', 'march', 'victory', 'defeat'],
    'warrior': ['join', 'cry', 'win'], 'mage': ['join', 'cry', 'win'], 'cleric': ['join', 'cry', 'win'], 'rogue': ['join', 'cry', 'win'],
    'lord': ['appear', 'phase2', 'phase3', 'defeat'],
    'guard': ['plea', 'raid'],
    'stag': [''], 'phoenix': [''], 'dragon': [''], 'owl': [''], 'farmer': [''], 'healer': [''], 'elder': [''],
}
LOOPS = {'march'}                  # effects that loop: no fades, no trimming


def ff(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def silences(path, db=-40, d=0.45):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', f'silencedetect=noise={db}dB:d={d}', '-f', 'null', '-'], capture_output=True, text=True)
    st = [float(x) for x in re.findall(r'silence_start: ([0-9.]+)', r.stderr)]
    en = [float(x) for x in re.findall(r'silence_end: ([0-9.]+)', r.stderr)]
    return list(zip(st, en))


def duration(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True)
    return float(r.stdout.strip())


def voice(src, dst, a, b):
    # trim, normalise loudness, mono 64 kbps, a few ms of fade so cuts never click
    ff('-i', src, '-ss', f'{a:.3f}', '-to', f'{b:.3f}', '-af', 'loudnorm=I=-16:TP=-1.5,afade=t=in:d=0.02,areverse,afade=t=in:d=0.04,areverse,silenceremove=start_periods=1:start_threshold=-45dB',
       '-ac', '1', '-b:a', '64k', dst)


def split(src, n):
    """Cut a take into n lines at its n-1 longest pauses."""
    sil = sorted(silences(src), key=lambda s: s[1] - s[0], reverse=True)[:n - 1]
    cuts = sorted(sil)
    bounds, t = [], 0.0
    for s, e in cuts:
        bounds.append((t, s + 0.08))
        t = max(0.0, e - 0.08)
    bounds.append((t, duration(src)))
    return bounds


def main(raw):
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(raw, n)
    for f in sorted(os.listdir(raw)):
        name = f[:-4]
        if f.startswith('sfx-'):
            name = name[4:]
            af = 'loudnorm=I=-16:TP=-1' if name in LOOPS else 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1,areverse,silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=0.05,areverse'
            ff('-i', p(f), '-af', af, '-ac', '1', '-b:a', '96k', os.path.join(OUT, f'sfx-{name}.mp3'))
        elif f.endswith('.mp3') and not f.startswith('vo-'):
            d = duration(p(f))
            fade = 0.4 if name == 'victory' else 1.5
            ff('-i', p(f), '-af', f'loudnorm=I=-18:TP=-1.5,afade=t=in:d=0.25,afade=t=out:st={d - fade:.2f}:d={fade}', '-ac', '2', '-b:a', '80k', os.path.join(OUT, f'music-{name}.mp3'))
    for who, lines in TAKES.items():
        src = p(f'vo-{who}.mp3')
        if not os.path.exists(src):
            print('missing', src); continue
        parts = split(src, len(lines)) if len(lines) > 1 else [(0, duration(src))]
        for line, (a, b) in zip(lines, parts):
            voice(src, os.path.join(OUT, f'vo-{who}{"-" + line if line else ""}.mp3'), a, b)
        print(who, [(round(a, 2), round(b, 2)) for a, b in parts])
    print('wrote', OUT)


if __name__ == '__main__':
    main(sys.argv[1])
