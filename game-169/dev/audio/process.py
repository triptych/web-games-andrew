#!/usr/bin/env python3
"""Raw ElevenLabs audio -> game-169/audio/.      python3 -I game-169/dev/audio/process.py RAW_DIR

  m-<id>.mp3  music     -> audio/music/<id>.mp3   96 kbps stereo, loudness -20 LUFS, 1.5 s fade in, 3 s fade out
                           (the player loops a track by fading it out and in again, so its ends must be soft)
  s-<id>.mp3  effects   -> audio/sfx/<id>.mp3     96 kbps mono, loudness -16 LUFS, a 40 ms fade out
  v-<who>.mp3 voices    -> audio/voice/<key>.mp3  split-voices.py does these: one clip per line, named by voiceKey()

Needs ffmpeg and node.
"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'audio'))

def dur(f):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))

def run(src, dst, af, ch, kbps):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-af', af, '-ac', str(ch), '-ar', '44100',
                    '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', dst], check=True)

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    raw = sys.argv[1]
    for d in ('music', 'sfx'): os.makedirs(os.path.join(OUT, d), exist_ok=True)
    for f in sorted(os.listdir(raw)):
        src = os.path.join(raw, f)
        if f.startswith('m-') and f.endswith('.mp3'):
            t = dur(src)
            run(src, os.path.join(OUT, 'music', f[2:]),
                f'loudnorm=I=-20:TP=-1.5:LRA=11,afade=t=in:d=1.5,afade=t=out:st={t - 3:.2f}:d=3', 2, 96)
            print('  music', f[2:-4], f'{t:.0f}s')
        elif f.startswith('s-') and f.endswith('.mp3'):
            t = dur(src)
            run(src, os.path.join(OUT, 'sfx', f[2:]),
                f'loudnorm=I=-16:TP=-1:LRA=11,afade=t=out:st={max(0, t - 0.04):.2f}:d=0.04', 1, 96)
            print('  sfx', f[2:-4], f'{t:.1f}s')
    subprocess.run([sys.executable, '-I', os.path.join(HERE, 'split-voices.py'), raw, os.path.join(OUT, 'voice')], check=True)

if __name__ == '__main__':
    main()
