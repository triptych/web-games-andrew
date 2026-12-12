#!/usr/bin/env python3
"""Chrome Dragon Dice audio pipeline: raw ElevenLabs downloads -> game-172/audio/*.mp3 (needs ffmpeg).

    python3 -I game-172/dev/audio/process.py RAW_DIR

RAW_DIR holds music-*.mp3, sfx-*.mp3 and the dragon's voice take vo-dragon.mp3, named as in dev/audio/README.md.
The take holds fifteen lines separated by [long pause]. Its word timings came from an ElevenLabs transcription
(eleven_scribe_v1); each cut in CUTS sits in the gap between one line's last word and the next line's first (after
any audible tag such as a yawn or a roar), and snaps to the middle of the nearest detected silence within 0.8 s. Every
line is then trimmed, loudness-normalised and encoded mono. Adapted from game-171/dev/audio/process.py.
"""
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'audio'))
TAKES = {
    'vo-dragon': (['greet', 'wake1', 'wake2', 'fire1', 'fire2', 'sleep', 'hoard', 'big', 'streak', 'well', 'tray',
                   'offer', 'welcome', 'trophy', 'newdie'],
                  [8.0, 17.4, 23.35, 28.7, 34.7, 40.05, 46.5, 50.3, 54.0, 57.85, 61.9, 68.3, 76.7, 81.6]),
}
LOOP = {'title', 'play', 'fire'}
QUIET = {}                                  # loops that sit under everything (none here)


def ff(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def silences(path, db=-38, d=0.2):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', f'silencedetect=noise={db}dB:d={d}', '-f', 'null', '-'],
                       capture_output=True, text=True)
    st = [float(x) for x in re.findall(r'silence_start: ([0-9.]+)', r.stderr)]
    en = [float(x) for x in re.findall(r'silence_end: ([0-9.]+)', r.stderr)]
    return list(zip(st, en))


def duration(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                       capture_output=True, text=True)
    return float(r.stdout.strip())


def split(src, cuts):
    total = duration(src)
    sil = silences(src)
    snapped = []
    for c in cuts:
        near = [((s + e) / 2, abs((s + e) / 2 - c)) for s, e in sil if abs((s + e) / 2 - c) < 0.8]
        snapped.append(min(near, key=lambda x: x[1])[0] if near else c)
    edges = [0.0] + snapped + [total]
    return [(edges[i], edges[i + 1]) for i in range(len(edges) - 1)]


def voice(src, dst, a, b):
    ff('-i', src, '-ss', f'{a:.3f}', '-to', f'{b:.3f}', '-af',
       'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,'
       'areverse,loudnorm=I=-16:TP=-1.5,afade=t=in:d=0.02,areverse,afade=t=in:d=0.06,areverse',
       '-ac', '1', '-b:a', '64k', dst)


def main(raw):
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(raw, n)
    for f in sorted(os.listdir(raw)):
        if f.startswith('music-'):
            name = f[6:-4]
            d = duration(p(f))
            fade = 1.5 if name in LOOP else 0.6
            ff('-i', p(f), '-af', f'loudnorm=I=-18:TP=-1.5,afade=t=in:d=0.15,afade=t=out:st={d - fade:.2f}:d={fade}',
               '-ac', '2', '-b:a', '80k', os.path.join(OUT, f'music-{name}.mp3'))
        elif f.startswith('sfx-'):
            name = f[4:-4]
            if name in QUIET:            # loops keep their length and their ends; only the level changes
                ff('-i', p(f), '-af', f'loudnorm=I={QUIET[name]}:TP=-3', '-ac', '1', '-b:a', '64k',
                   os.path.join(OUT, f'sfx-{name}.mp3'))
                continue
            ff('-i', p(f), '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1,areverse,'
               'silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=0.04,areverse',
               '-ac', '1', '-b:a', '96k', os.path.join(OUT, f'sfx-{name}.mp3'))
    for take, (lines, cuts) in TAKES.items():
        src = p(take + '.mp3')
        if not os.path.exists(src):
            print('missing', src)
            continue
        parts = split(src, cuts)
        for name, (a, b) in zip(lines, parts):
            voice(src, os.path.join(OUT, f'vo-dragon-{name}.mp3'), a, b)
        print(take, [(n, round(a, 2), round(b - a, 2)) for n, (a, b) in zip(lines, parts)])
    print('wrote', OUT)


if __name__ == '__main__':
    main(sys.argv[1])
