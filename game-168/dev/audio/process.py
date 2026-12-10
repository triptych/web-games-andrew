#!/usr/bin/env python3
"""Broadside Bay audio pipeline: raw ElevenLabs downloads -> game-168/audio/*.mp3 (needs ffmpeg).

    python3 -I game-168/dev/audio/process.py RAW_DIR

RAW_DIR holds mus-*.mp3 and sfx-*.mp3 as named in dev/audio/README.md (adapted from game-126's pipeline).
Music is loudness-normalised to -18 LUFS, 80 kbps stereo; effects to -16 LUFS, 96 kbps mono with their leading
and trailing silence cut; the ambience bed sits lower, at -26 LUFS.
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'audio'))
STINGS = {'win', 'lose'}              # short one-shots: a quick fade, not a long one
AMBIENT = {'waves'}                   # a quiet loop under the battle music


def ff(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def duration(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True)
    return float(r.stdout.strip())


def main(raw):
    os.makedirs(OUT, exist_ok=True)
    for f in sorted(os.listdir(raw)):
        src = os.path.join(raw, f)
        if f.startswith('mus-'):
            name = f[4:-4]
            d = duration(src)
            fade = 0.3 if name in STINGS else 1.0
            ff('-i', src, '-af', f'loudnorm=I=-18:TP=-1.5,afade=t=in:d=0.05,afade=t=out:st={d - fade:.2f}:d={fade}',
               '-ac', '2', '-b:a', '80k', os.path.join(OUT, f'music-{name}.mp3'))
        elif f.startswith('sfx-'):
            name = f[4:-4]
            if name in AMBIENT:
                d = duration(src)
                ff('-i', src, '-af', f'loudnorm=I=-26:TP=-6,afade=t=in:d=0.5,afade=t=out:st={d - 0.5:.2f}:d=0.5',
                   '-ac', '1', '-b:a', '64k', os.path.join(OUT, f'amb-{name}.mp3'))
                continue
            ff('-i', src, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1,areverse,'
               'silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=0.05,areverse',
               '-ac', '1', '-b:a', '96k', os.path.join(OUT, f'sfx-{name}.mp3'))
        else:
            continue
        print(f)
    print('wrote', OUT)


if __name__ == '__main__':
    main(sys.argv[1])
