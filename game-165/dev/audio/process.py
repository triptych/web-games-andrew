#!/usr/bin/env python3
"""LEXEUM audio pipeline: raw ElevenLabs downloads -> game-165/audio/*.mp3 (needs ffmpeg).

    python3 -I game-165/dev/audio/process.py RAW_DIR

RAW_DIR holds music-*.mp3 and sfx-*.mp3 named as in README.md. Music is loudness-normalised, faded at the loop
seam and encoded at 80 kbps stereo. Effects are trimmed of silence, normalised and encoded at 64 kbps mono. The
ambience loop is only normalised (trimming would break its seam).
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'audio'))
LOOP = {'title', 'explore'}


def ff(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def duration(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                       capture_output=True, text=True)
    return float(r.stdout.strip())


def main(raw):
    os.makedirs(OUT, exist_ok=True)
    for f in sorted(os.listdir(raw)):
        src = os.path.join(raw, f)
        dst = os.path.join(OUT, f)
        if f.startswith('music-'):
            name = f[6:-4]
            d = duration(src)
            fade = 1.5 if name in LOOP else 2.5
            ff('-i', src, '-af', f'loudnorm=I=-18:TP=-1.5,afade=t=in:d=0.15,afade=t=out:st={d - fade:.2f}:d={fade}',
               '-ac', '2', '-b:a', '80k', dst)
        elif f == 'sfx-ambience.mp3':
            ff('-i', src, '-af', 'loudnorm=I=-24:TP=-3', '-ac', '1', '-b:a', '64k', dst)
        elif f.startswith('sfx-'):
            ff('-i', src, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1,areverse,'
               'silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=0.04,areverse',
               '-ac', '1', '-b:a', '64k', dst)
        else:
            continue
        print(f, round(duration(dst), 2), os.path.getsize(dst) // 1024, 'KB')
    print('wrote', OUT)


if __name__ == '__main__':
    main(sys.argv[1])
