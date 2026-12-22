"""Cut the designed-voice takes into one file per line.

    python3 -I game-188/dev/audio/voices.py RAWDIR     # RAWDIR holds granny.mp3, pip.mp3, ...

Every character was made with one ElevenLabs voice-design call that reads all their lines with long pauses
between them (see README.md). The cuts are the longest silences of the take, or fixed times where a character
pauses longer inside a line than between two (the dragon).
"""
import re, subprocess, sys
from pathlib import Path

RAW = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[2] / 'audio' / 'voice'
LINES = {
    'granny': ['intro1', 'intro2', 'intro3', 'friend_unicorn', 'friend_knight', 'friend_witch', 'friend_dragon', 'ending', 'lost', 'back'],
    'pip': ['raid1', 'raid2', 'bell', 'boss', 'home', 'won', 'perfect', 'stole', 'rally'],
    'guard': ['turnip', 'mud', 'bees', 'harp', 'pie', 'zap', 'frog', 'drum', 'train', 'master'],
    'worker': ['forager', 'woodcutter', 'fisher', 'baker', 'miner', 'tinkerer', 'merchant', 'storyteller', 'built'],
    'unicorn': ['arrive', 'beaten', 'friend'], 'knight': ['arrive', 'beaten', 'friend'],
    'witch': ['arrive', 'beaten', 'friend'], 'dragon': ['arrive', 'beaten', 'friend'],
    'gumboot': ['hello'], 'crustina': ['hello'], 'fizzwick': ['hello'], 'humbert': ['hello'],
}
FIXED = {'dragon': [6.1, 14.3]}

def ff(*a):
    return subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-y', *map(str, a)], capture_output=True, text=True, check=True).stderr

OUT.mkdir(parents=True, exist_ok=True)
for who, names in LINES.items():
    src = RAW / f'{who}.mp3'
    log = ff('-i', src, '-af', 'silencedetect=noise=-38dB:d=0.35', '-f', 'null', '-')
    h, m, s = re.search(r'Duration: (\d+):(\d+):([\d.]+)', log).groups()
    end = int(h) * 3600 + int(m) * 60 + float(s)
    if who in FIXED:
        cuts = FIXED[who]
    else:
        gaps = [(float(d), float(e) - float(d) / 2) for e, d in re.findall(r'silence_end: ([\d.]+) \| silence_duration: ([\d.]+)', log)]
        cuts = sorted(t for _, t in sorted(gaps, reverse=True)[:len(names) - 1])
    assert len(cuts) == len(names) - 1, (who, cuts)
    edges = [0, *cuts, end]
    for i, name in enumerate(names):
        trim = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse'
        ff('-ss', edges[i], '-to', edges[i + 1], '-i', src, '-af', f'{trim},loudnorm=I=-17:TP=-1.5,adelay=20,apad=pad_dur=0.08',
           '-ac', 1, '-ar', 44100, '-map_metadata', -1, '-b:a', '64k', OUT / f'{who}_{name}.mp3')
print(len(list(OUT.glob('*.mp3'))), 'files')
