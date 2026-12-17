# Encode raw ElevenLabs audio into game assets (run from dev/audio: python3 encode.py).
# Music 80 kbps stereo, effects 96 kbps mono, voices 64 kbps mono. Voice takes are cut into lines at the
# middle of the silences between them (cut points read from the generation's word timings).
import subprocess, os
OUT = '../../assets/audio'; os.makedirs(OUT, exist_ok=True)
def ff(*a): subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *a], check=True)
TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse'
for f in sorted(os.listdir('raw')):
    n = f[:-4]
    if n.startswith('music_'):
        ff('-i', f'raw/{f}', '-af', 'afade=t=in:d=0.3,loudnorm=I=-18:TP=-1.5', '-ac', '2', '-b:a', '80k', f'{OUT}/{n}.mp3')
    elif not n.startswith('vo_'):
        af = 'loudnorm=I=-16:TP=-1' if n in ('wind', 'hum') else f'{TRIM},loudnorm=I=-16:TP=-1'
        ff('-i', f'raw/{f}', '-af', af, '-ac', '1', '-b:a', '96k', f'{OUT}/sfx_{n}.mp3')
CUTS = {
    'okafor': [4.7, 10.35, 16.1, 19.04, 22.95, 27.66, 32.39],
    'sable': [5.23, 9.84, 12.72, 18.25, 21.89],
    'yuki': [3.26, 7.23, 9.99, 13.73, 17.47, 21.03, 24.59],
    'varga': [7.41, 12.31, 16.03, 21.42, 26.52],
}
for who, cuts in CUTS.items():
    src = f'raw/vo_{who}.mp3'
    if not cuts or not os.path.exists(src): continue
    edges = [0] + cuts + [999]
    for i in range(len(edges) - 1):
        ff('-ss', str(edges[i]), '-to', str(edges[i + 1]), '-i', src, '-af', f'{TRIM},afade=t=out:st=0:d=0.01,loudnorm=I=-16:TP=-1',
           '-ac', '1', '-b:a', '64k', f'{OUT}/vo_{who}_{i}.mp3')
print('ok')
