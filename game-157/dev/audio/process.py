"""process.py — encode the raw ElevenLabs downloads (dev/audio/raw, not in git) into assets/audio.

    python3 game-157/dev/audio/process.py

Music: 80 kbps stereo, a short fade at the loop seam. Effects: 96 kbps mono, trimmed of trailing silence.
Ambience loops: 64 kbps mono. Voices: each character spoke all their lines in one take; ElevenLabs returned word
timings, so each line is cut at its first and last word (CUTS below, seconds) and saved as 64 kbps mono.
"""
import os
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
OUT = os.path.join(HERE, '..', '..', 'assets', 'audio')
os.makedirs(os.path.join(OUT, 'voice'), exist_ok=True)


def ff(*args):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *args], check=True)


def dur(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                         capture_output=True, text=True).stdout.strip()
    return float(out or 0)


MUSIC = ['title', 'road', 'battle', 'boss', 'camp', 'ebb', 'fen', 'coast', 'ending']
for m in MUSIC:
    src = os.path.join(RAW, f'music-{m}.mp3')
    d = dur(src)
    fade = 2.5 if m != 'ending' else 5
    ff('-i', src, '-af', f'afade=t=in:d=0.4,afade=t=out:st={d - fade:.2f}:d={fade}', '-ac', '2', '-b:a', '80k',
       os.path.join(OUT, f'music-{m}.mp3'))

SFX = ['slash', 'arrow', 'blunt', 'fire', 'frost', 'storm', 'light', 'water', 'heal', 'crack', 'break', 'restore',
       'ko', 'victory', 'ebb', 'ui', 'bell', 'gift']
for s in SFX:
    ff('-i', os.path.join(RAW, f'sfx-{s}.mp3'), '-af', 'silenceremove=stop_periods=-1:stop_duration=0.3:stop_threshold=-50dB',
       '-ac', '1', '-b:a', '96k', os.path.join(OUT, f'sfx-{s}.mp3'))
for a in ['fire', 'sea']:
    ff('-i', os.path.join(RAW, f'amb-{a}.mp3'), '-ac', '1', '-b:a', '64k', os.path.join(OUT, f'amb-{a}.mp3'))

# (take, line id, start, end) from the word timings ElevenLabs returned with each take
CUTS = [
    ('narrator', 'n_open', 0.09, 4.69), ('narrator', 'n_sea', 5.77, 8.45), ('narrator', 'n_end', 9.77, 19.81),
    ('narrator', 'n_claim', 21.10, 26.09),
    ('corwen', 'c_hurry', 0.24, 2.72), ('corwen', 'c_wyrm', 4.32, 11.36), ('corwen', 'c_names', 12.64, 18.12),
    ('corwen', 'c_no', 19.76, 21.16), ('corwen', 'b_corwen1', 22.50, 23.52), ('corwen', 'b_corwen2', 24.56, 27.28),
    ('vaskhar', 'v_hello', 0.16, 5.32), ('vaskhar', 'v_curse', 6.48, 18.11), ('vaskhar', 'e_echo', 19.04, 26.64),
    ('wennick', 'w_wennick', 1.92, 11.92),
    ('gubb', 'g_gubb', 0.24, 6.88),
    ('pell', 'p_meet', 0.16, 6.20), ('pell', 'p_cause', 7.20, 14.28), ('pell', 'b_pell', 15.36, 16.32),
    ('ilo', 'i_bell', 0.16, 4.16), ('ilo', 'i_end', 5.20, 8.24), ('ilo', 'b_ilo', 9.60, 11.28),
    ('kestrel', 'k_hound', 0.08, 6.20), ('kestrel', 'k_end', 7.36, 14.36), ('kestrel', 'k_yours', 15.43, 15.94),
    ('kestrel', 'b_kestrel', 16.97, 17.93),
]
MARISOL = os.path.join(HERE, 'marisol-cuts.txt')   # written once the re-cast take's timings are known
if os.path.exists(MARISOL):
    for line in open(MARISOL):
        if line.strip():
            i, a, b = line.split()
            CUTS.append(('marisol', i, float(a), float(b)))

for take, lid, a, b in CUTS:
    a = max(0, a - 0.06)
    b = b + 0.28
    ff('-i', os.path.join(RAW, f'take-{take}.mp3'), '-ss', f'{a:.2f}', '-to', f'{b:.2f}',
       '-af', 'afade=t=in:d=0.03,afade=t=out:st=%.2f:d=0.12' % (b - a - 0.12), '-ac', '1', '-b:a', '64k',
       os.path.join(OUT, 'voice', f'{lid}.mp3'))

total = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs)
print(f'assets/audio: {total / 1e6:.1f} MB')
