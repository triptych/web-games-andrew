#!/usr/bin/env python3
"""Split each speaker's single voice take into one clip per line.

Each take was recorded as all of that speaker's lines joined with "[long pause]" (see lines.mjs). This finds the
N-1 longest interior silences, cuts at their middles, trims, and encodes each piece as 64 kbps mono MP3 named by
its voice key. It prints seconds-per-character for every clip, so a bad cut (one line far longer or shorter
than its text) stands out.

    python3 dev/audio/split-voices.py RAW_DIR OUT_DIR
RAW_DIR holds v-<who>.mp3; OUT_DIR gets <key>.mp3 (game-169/audio/voice).
"""
import json, re, subprocess, sys, os

raw, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
here = os.path.dirname(os.path.abspath(__file__))
lines = json.loads(subprocess.check_output(['node', os.path.join(here, 'lines.mjs')]))

def dur(f):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))

for who, items in lines.items():
    src = os.path.join(raw, f'v-{who}.mp3')
    total = dur(src)
    log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', src, '-af', 'silencedetect=noise=-42dB:d=0.25', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', log)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]
    sil = [(s, e) for s, e in zip(starts, ends) if s > 0.3 and e < total - 0.3]
    need = len(items) - 1
    if len(sil) < need:
        sys.exit(f'{who}: only {len(sil)} pauses for {need} cuts')
    cuts = sorted(sorted(sil, key=lambda p: p[1] - p[0], reverse=True)[:need])
    bounds = [0.0] + [(s + e) / 2 for s, e in cuts] + [total]
    for i, it in enumerate(items):
        a, b = bounds[i], bounds[i + 1]
        dst = os.path.join(out, it['key'] + '.mp3')
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{a:.3f}', '-to', f'{b:.3f}', '-i', src,
                        '-af', 'silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_threshold=-45dB:stop_duration=0.3,'
                               'afade=t=in:d=0.02,areverse,afade=t=in:d=0.05,areverse',
                        '-ac', '1', '-b:a', '64k', dst], check=True)
        d = dur(dst)
        print(f'{who:7} {i} {d:5.1f}s {len(it["text"]):4}ch {d / len(it["text"]) * 100:5.1f} s/100ch  {it["text"][:50]}')
