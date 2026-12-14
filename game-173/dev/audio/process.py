#!/usr/bin/env python3
"""Raw ElevenLabs audio -> game-173/audio/.      python3 -I game-173/dev/audio/process.py RAW_DIR

  m-<id>.mp3  music    -> audio/music/<id>.mp3   80 kbps stereo, loudness -21 LUFS, 1.5 s fade in, 3 s fade out
                          (audio.js loops a track by crossfading it into itself, so its ends must be soft)
  s-<id>.mp3  effects  -> audio/sfx/<id>.mp3     96 kbps mono, loudness -17 LUFS, silence trimmed, 40 ms fade out

Needs ffmpeg.
"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'audio'))

def dur(f):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))

def run(src, dst, af, ch, kbps):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-af', af, '-ac', str(ch), '-ar', '44100',
                    '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', dst], check=True)

TRIM = 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse'

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    raw = sys.argv[1]
    for d in ('music', 'sfx'): os.makedirs(os.path.join(OUT, d), exist_ok=True)
    for f in sorted(os.listdir(raw)):
        src = os.path.join(raw, f)
        if f.startswith('m-') and f.endswith('.mp3'):
            t = dur(src)
            run(src, os.path.join(OUT, 'music', f[2:]),
                f'loudnorm=I=-21:TP=-1.5:LRA=11,afade=t=in:d=1.5,afade=t=out:st={t - 3:.2f}:d=3', 2, 80)
            print('  music', f[2:-4], f'{t:.0f}s')
        elif f.startswith('s-') and f.endswith('.mp3'):
            tmp = os.path.join(OUT, 'sfx', '_tmp.wav')
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-af', f'{TRIM},loudnorm=I=-17:TP=-1:LRA=11', tmp], check=True)
            t = dur(tmp)
            run(tmp, os.path.join(OUT, 'sfx', f[2:]), f'afade=t=out:st={max(0, t - 0.04):.3f}:d=0.04', 1, 96)
            os.remove(tmp)
            print('  sfx', f[2:-4], f'{t:.2f}s')

if __name__ == '__main__':
    main()
