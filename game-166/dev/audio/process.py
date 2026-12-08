#!/usr/bin/env python3
"""Lanterns of the Deepwood audio pipeline: raw ElevenLabs downloads -> game-166/audio/*.mp3 (needs ffmpeg).

    python3 -I game-166/dev/audio/process.py RAW_DIR            # everything
    python3 -I game-166/dev/audio/process.py RAW_DIR intro      # only the opening talk's lines

RAW_DIR holds music-*.mp3, sfx-*.mp3, the three voice takes vo-fennick.mp3, vo-brun.mp3, vo-pip.mp3, and the
opening talk's lines intro-<who>-<n>.mp3 (one clip per line)
(see dev/audio/README.md and dev/art/prompts.mjs for every prompt).

Each voice take holds four lines with long pauses between them. takes.json gives each line's [start, end] in
seconds, copied from the word timings ElevenLabs returns with the take, so the cut never depends on guessing
silences. Each line is trimmed, loudness-normalised and encoded mono at 64 kbps as vo-<who>-<n>.mp3.
Music is normalised to -18 LUFS and encoded stereo at 80 kbps; looping tracks get a soft fade at both ends so the
seam is quiet. Sound effects are trimmed, normalised to -16 LUFS and encoded mono at 96 kbps.
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'audio'))
TAKES = json.load(open(os.path.join(HERE, 'takes.json')))
STINGERS = {'victory'}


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
        if f.startswith('music-'):
            name = f[6:-4]
            d = duration(p(f))
            fade = 0.4 if name in STINGERS else 2.0
            fin = 0.05 if name in STINGERS else 0.8
            ff('-i', p(f), '-af', f'loudnorm=I=-18:TP=-1.5,afade=t=in:d={fin},afade=t=out:st={d - fade:.2f}:d={fade}',
               '-ac', '2', '-b:a', '80k', os.path.join(OUT, f'music-{name}.mp3'))
        elif f.startswith('sfx-'):
            name = f[4:-4]
            ff('-i', p(f), '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1,areverse,'
               'silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=0.04,areverse',
               '-ac', '1', '-b:a', '96k', os.path.join(OUT, f'sfx-{name}.mp3'))
    for who, lines in TAKES.items():
        src = p(f'vo-{who}.mp3')
        if not os.path.exists(src):
            print('missing', src)
            continue
        for i, (a, b) in enumerate(lines):
            ff('-i', src, '-ss', f'{max(0, a - 0.05):.3f}', '-to', f'{b + 0.18:.3f}', '-af',
               'loudnorm=I=-16:TP=-1.5,afade=t=in:d=0.02,areverse,afade=t=in:d=0.06,areverse',
               '-ac', '1', '-b:a', '64k', os.path.join(OUT, f'vo-{who}-{i}.mp3'))
        print(who, [round(b - a, 2) for a, b in lines])
    intro(raw)
    print('wrote', OUT)


def intro(raw):
    """The opening talk: one clip per line, trimmed of silence at both ends like the effects."""
    for f in sorted(os.listdir(raw)):
        if not (f.startswith('intro-') and f.endswith('.mp3')):
            continue
        ff('-i', os.path.join(raw, f), '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5,areverse,'
           'silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=0.06,areverse,afade=t=in:d=0.02',
           '-ac', '1', '-b:a', '64k', os.path.join(OUT, f))
        print('intro', f)


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[2] == 'intro':
        intro(sys.argv[1])
    else:
        main(sys.argv[1])
