#!/usr/bin/env python3
"""Process MIDWAY MORTIS's raw ElevenLabs downloads into game-175/audio/.

    node game-175/dev/audio/voices.mjs > /tmp/takes.json
    python3 -I game-175/dev/audio/process.py RAW /tmp/takes.json

RAW holds music-*.mp3, sfx-*.mp3 and vo-<who>.mp3 as downloaded. Needs ffmpeg.

- music: loudness-normalised, a short fade at the loop seam, 80 kbps stereo  -> audio/music/<name>.mp3
- sfx:   leading/trailing silence trimmed, capped in length, 96 kbps mono    -> audio/sfx/<name>.mp3
- voices: each take is cut into its N lines (N = the number of lines in the take) at N-1 of its inner silences,
          chosen by dynamic programming so every clip's length best fits its text (a dramatic pause inside a line,
          "So. ...", loses to the real gap between lines); named by voice id, 64 kbps mono -> audio/vo/<id>.mp3
Prints each clip's length against its text length so a bad split stands out (a ratio far from the others).
"""
import json, os, re, subprocess, sys

RAW, TAKES = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio')
for d in ('music', 'sfx', 'vo'):
    os.makedirs(os.path.join(OUT, d), exist_ok=True)

# trim very long effects: a "half second" warp came back 3 s
SFX_MAX = {'pop': 0.3, 'hit': 0.3, 'kill-s': 0.6, 'kill-l': 1.4, 'ticket': 0.4, 'cascade': 2.5, 'drop': 0.6, 'legs': 0.9, 'hurt': 0.7, 'die': 2.0, 'bell': 1.5, 'clear': 2.5,
           'buy': 1.2, 'hammer': 0.9, 'fire': 0.8, 'laugh': 2.5, 'souls': 3.0, 'roar': 2.5, 'prize': 1.2, 'zap': 0.8, 'ring': 0.6}


def run(args):
    return subprocess.run(args, capture_output=True, text=True)


def duration(f):
    return float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).stdout)


def silences(f, noise='-38dB', d=0.35):
    err = run(['ffmpeg', '-i', f, '-af', f'silencedetect=noise={noise}:d={d}', '-f', 'null', '-']).stderr
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', err)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', err)]
    return list(zip(starts, ends))


def pick_cuts(sil, chars, dur, base=1.0, reward=1.5):
    """Choose len(chars)-1 of the silences as cuts. A line's expected length is base + chars / rate, with the rate
    fitted to the take; each segment is scored by how far its length is from that (log ratio squared), and each cut is
    rewarded by the length of its silence. The longest-silence rule alone cuts at an ellipsis or a dramatic "So."
    whenever that pause beats a real gap between lines."""
    import math
    n = len(chars)
    if len(sil) < n - 1:
        return None
    rate = sum(chars) / max(1.0, dur - base * n)
    exp = [base + c / rate for c in chars]
    pts = [(a + b) / 2 for a, b in sil]
    lens = [b - a for a, b in sil]
    INF = float('inf')
    # best[k][j]: the score of the first k lines when line k ends at candidate j
    best = [[INF] * len(pts) for _ in range(n)]
    back = [[-1] * len(pts) for _ in range(n)]
    seg = lambda d, e: math.log(max(d, 0.05) / e) ** 2
    for j in range(len(pts)):
        best[1][j] = seg(pts[j], exp[0]) - reward * lens[j] if n > 1 else INF
    for k in range(2, n):
        for j in range(len(pts)):
            for i in range(j):
                if best[k - 1][i] == INF:
                    continue
                v = best[k - 1][i] + seg(pts[j] - pts[i], exp[k - 1]) - reward * lens[j]
                if v < best[k][j]:
                    best[k][j], back[k][j] = v, i
    if n == 1:
        return []
    end, score = -1, INF
    for j in range(len(pts)):
        if best[n - 1][j] == INF:
            continue
        v = best[n - 1][j] + seg(dur - pts[j], exp[n - 1])
        if v < score:
            score, end = v, j
    if end < 0:
        return None
    cuts, k, j = [], n - 1, end
    while k >= 1:
        cuts.append(sil[j])
        j = back[k][j]
        k -= 1
    return sorted(cuts)


takes = json.load(open(TAKES))
total = 0

for f in sorted(os.listdir(RAW)):
    src = os.path.join(RAW, f)
    name = f[:-4]
    if name.startswith('music-'):
        dur = duration(src)
        dst = os.path.join(OUT, 'music', name[6:] + '.mp3')
        run(['ffmpeg', '-y', '-i', src, '-af', f'loudnorm=I=-16:TP=-1.5,afade=t=in:d=0.05,afade=t=out:st={dur - 1.2:.2f}:d=1.2',
             '-ac', '2', '-b:a', '80k', dst])
    elif name.startswith('sfx-'):
        key = name[4:]
        cap = SFX_MAX.get(key, 4.0)
        dst = os.path.join(OUT, 'sfx', key + '.mp3')
        run(['ffmpeg', '-y', '-i', src, '-af',
             f'silenceremove=start_periods=1:start_threshold=-50dB,atrim=0:{cap},loudnorm=I=-14:TP=-1,afade=t=out:st={max(0.05, cap - 0.15):.2f}:d=0.15',
             '-ac', '1', '-b:a', '96k', dst])
    elif name.startswith('vo-'):
        who = name[3:]
        t = takes[who]
        ids = t['ids']
        texts = [s.strip() for s in t['text'].split('[long pause]')]
        dur = duration(src)
        sil = [s for s in silences(src, d=0.2) if s[0] > 0.3 and s[1] < dur - 0.3]
        chars = [len(re.sub(r'\[[^\]]*\]', '', x).strip()) for x in texts]
        cuts = pick_cuts(sil, chars, dur)
        if cuts is None:
            print(f'!! {who}: found {len(sil)} pauses, need {len(ids) - 1}')
            continue
        bounds = [0.0] + [(a + b) / 2 for a, b in cuts] + [dur]
        for i, vid in enumerate(ids):
            a, b = bounds[i], bounds[i + 1]
            dst = os.path.join(OUT, 'vo', vid + '.mp3')
            run(['ffmpeg', '-y', '-i', src, '-ss', f'{a:.3f}', '-to', f'{b:.3f}', '-af',
                 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5',
                 '-ac', '1', '-b:a', '64k', dst])
            d = duration(dst)
            print(f'  {vid:28s} {d:5.2f}s {chars[i]:3d} ch  {chars[i] / max(d, 0.1):5.1f} ch/s')
        continue
    else:
        continue
    total += os.path.getsize(dst)
    print(f'{name:20s} -> {os.path.relpath(dst, OUT)} {duration(dst):5.2f}s {os.path.getsize(dst) // 1024} KB')

size = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs)
print(f'audio/ total {size / 1e6:.1f} MB')
