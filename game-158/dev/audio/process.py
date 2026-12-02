"""process.py — encode the raw ElevenLabs downloads (dev/audio/raw, not in git) into assets/audio.

    python3 game-158/dev/audio/process.py

Effects: 96 kbps mono, trimmed of leading/trailing silence. Music: 80 kbps stereo with a short fade at each end.
"""
import os
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
OUT = os.path.join(HERE, '..', '..', 'assets', 'audio')
os.makedirs(OUT, exist_ok=True)


def ff(*args):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *args], check=True)


def dur(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                         capture_output=True, text=True).stdout.strip()
    return float(out or 0)


SFX = ['modem', 'carrier', 'key', 'beep', 'chime', 'hit', 'loot', 'levelup', 'quest', 'defeat', 'rest', 'hangup', 'boss', 'recruit', 'equip']
for s in SFX:
    src = os.path.join(RAW, f'{s}.mp3')
    af = 'silenceremove=start_periods=1:start_threshold=-50dB:stop_periods=-1:stop_duration=0.4:stop_threshold=-50dB'
    ff('-i', src, '-af', af, '-ac', '1', '-b:a', '96k', os.path.join(OUT, f'sfx-{s}.mp3'))
for m in ['bbs', 'quest']:
    src = os.path.join(RAW, f'music-{m}.mp3')
    d = dur(src)
    ff('-i', src, '-af', f'afade=t=in:d=0.3,afade=t=out:st={d - 2:.2f}:d=2', '-ac', '2', '-b:a', '80k',
       os.path.join(OUT, f'music-{m}.mp3'))
for f in sorted(os.listdir(OUT)):
    print(f, round(dur(os.path.join(OUT, f)), 2), 's', os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
