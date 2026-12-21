"""Render 28-bar loops from the original ElevenLabs takes. Requires imageio-ffmpeg."""
from pathlib import Path
import subprocess
from imageio_ffmpeg import get_ffmpeg_exe

dev = Path(__file__).resolve().parents[1]
for name, bar in [('waltz', 3 * 60 / 100), ('battle', 4 * 60 / 132), ('victory', None)]:
    # Rotate the seam into the phrase: the last beat blends into the lead-in at 4s.
    filters = ''
    if bar:
        end = 4 + 28 * bar
        filters = (f'asplit[a][b];[a]atrim=start=4:end={end},asetpts=PTS-STARTPTS[body];'
                   '[b]atrim=start=3.6:end=4,asetpts=PTS-STARTPTS[head];'
                   '[body][head]acrossfade=d=0.4:c1=qsin:c2=qsin,')
    subprocess.run([get_ffmpeg_exe(), '-v', 'error', '-y', '-i', dev / 'raw' / (name + '.mp3'),
                    '-filter_complex', filters + 'loudnorm=I=-18:TP=-1.5:LRA=11,aresample=44100',
                    '-ac', '2', '-b:a', '96k', dev.parent / 'audio' / (name + '.mp3')], check=True)
