#!/usr/bin/env python3
"""WORLDBREAK audio pipeline: raw ElevenLabs downloads -> game-167/audio/*.mp3 (needs ffmpeg).

    python3 -I game-167/dev/audio/process.py RAW_DIR

RAW_DIR holds music-*.mp3, sfx-*.mp3 and announcer.mp3 (one take of every announcer line with pauses
between them; see README.md for the prompts).

- Music: normalised to -18 LUFS, stereo 80 kbps, a soft fade at both ends so the loop seam is quiet.
- Effects: silence trimmed at both ends, -16 LUFS, mono 96 kbps.
- Announcer: cut at the times in takes.json, -15 LUFS, mono 64 kbps, as vo-<line>.mp3.
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'audio'))
TAKES = {k: v for k, v in json.load(open(os.path.join(HERE, 'takes.json'))).items() if not k.startswith('_')}


def ff(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def duration(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                       capture_output=True, text=True)
    return float(r.stdout.strip())


def main(raw):
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(raw, n)
    for f in sorted(os.listdir(raw)):
        if f.startswith('music-') and f.endswith('.mp3'):
            d = duration(p(f))
            ff('-i', p(f), '-af', f'loudnorm=I=-18:TP=-1.5,afade=t=in:d=0.6,afade=t=out:st={d - 1.5:.2f}:d=1.5',
               '-ac', '2', '-b:a', '80k', os.path.join(OUT, f))
        elif f.startswith('sfx-') and f.endswith('.mp3'):
            ff('-i', p(f), '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1,areverse,'
               'silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=0.04,areverse',
               '-ac', '1', '-b:a', '96k', os.path.join(OUT, f))
    src = p('announcer.mp3')
    for name, (a, b) in TAKES.items():
        ff('-i', src, '-ss', f'{max(0, a - 0.04):.3f}', '-to', f'{b + 0.12:.3f}', '-af',
           'loudnorm=I=-15:TP=-1,afade=t=in:d=0.015,areverse,afade=t=in:d=0.06,areverse',
           '-ac', '1', '-b:a', '64k', os.path.join(OUT, f'vo-{name}.mp3'))
    print('wrote', OUT)


if __name__ == '__main__':
    main(sys.argv[1])
