#!/usr/bin/env python3
"""make.py: raw/ music and voice takes (ElevenLabs) -> game-201/audio/*.mp3 and js/voices.js.   Needs ffmpeg, numpy, scipy.

A generated "seamless loop" is not one: it breathes in and out. So each track is searched for two moments that sound
alike (same chord, same beat), at least 60% of the track apart, and the piece between them is crossfaded into itself.
The file carries a little of the music on both sides of the loop, so an mp3's padding cannot be heard.
Voices: one take a girl, five lines with pauses; the pauses are found and each line's start and length are written down.
"""
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
from scipy.signal import stft

HERE = Path(__file__).resolve().parent
RAW, OUT, SR = HERE / 'raw', HERE.parent.parent / 'audio', 44100
OUT.mkdir(exist_ok=True)
PAD = .25


def load(name, ch=2):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(RAW / f'{name}.mp3'), '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).reshape(-1, ch).copy()


def save(name, a, rate, lufs):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(a.shape[1]), '-ar', str(SR), '-i', '-', '-af', f'volume={lufs}dB,alimiter=limit=0.95:level=false', '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', str(OUT / f'{name}.mp3')], input=a.astype(np.float32).tobytes(), check=True)


def gain(a, target):
    r = np.sqrt((a ** 2).mean())
    return round(20 * np.log10(target / max(r, 1e-6)), 2)


def loop(name):
    a = load(name)
    hop = 1024
    _, _, Z = stft(a.mean(axis=1), SR, nperseg=4096, noverlap=4096 - hop)
    S = np.log1p(200 * np.abs(Z[4:420])).T
    S = S - S.mean(axis=1, keepdims=True)
    fps, n, w = SR / hop, len(S), int(2.5 * SR / hop)
    loud = np.array([np.sqrt((a[i * hop:i * hop + hop * 8] ** 2).mean()) for i in range(n) if i * hop < len(a)])
    n = len(loud)
    best = (-1, 0, 0)
    for s in range(int(.4 * fps), int(9 * fps), 3):
        A = S[s:s + w]
        na = np.linalg.norm(A)
        for e in range(s + int(.6 * n), min(n, len(S)) - w - int(.6 * fps)):
            if loud[e:e + w].mean() < .6 * loud.mean() or loud[s:s + w].mean() < .6 * loud.mean():
                continue
            B = S[e:e + w]
            c = float((A * B).sum() / (na * np.linalg.norm(B)))
            if c > best[0]:
                best = (c, s, e)
    c, s, e = best
    # line the two up to the sample
    x, y = a[s * hop:s * hop + 8 * 4096].mean(axis=1), a[e * hop - 2048:e * hop + 8 * 4096 + 2048].mean(axis=1)
    k = int(np.argmax(np.correlate(y, x, 'valid')))
    s, e = s * hop, e * hop - 2048 + k
    f = int(.35 * SR)
    t = np.linspace(0, np.pi / 2, f)[:, None]
    body = a[s:e].copy()
    body[:f] = a[s:s + f] * np.sin(t) ** 2 + a[e:e + f] * np.cos(t) ** 2        # it comes in from its own end
    p = int(PAD * SR)
    out = np.vstack([body[-p:], body, body[:p]])
    save('bgm-' + name, out, '112k', gain(body, .11))
    print(f'{name}: alike {c:.2f}, loops {len(body) / SR:.2f} s', flush=True)
    return round(len(body) / SR, 4)


def voice(name):
    a = load('v-' + name, 1)
    env = np.sqrt(np.convolve(a[:, 0] ** 2, np.ones(882) / 882, 'same'))
    on = env > .012
    seg, i = [], 0
    while i < len(on):
        if on[i]:
            j = i
            gap = 0
            while j < len(on) and gap < .42 * SR:
                gap = 0 if on[j] else gap + 1
                j += 1
            if j - gap - i > .2 * SR:
                seg.append((max(0, i - 900), min(len(a), j - gap + 2600)))
            i = j
        else:
            i += 1
    while len(seg) > 5:                                       # a yelp and its words are one line: close the smallest pause
        k = min(range(len(seg) - 1), key=lambda i: seg[i + 1][0] - seg[i][1])
        seg[k:k + 2] = [(seg[k][0], seg[k + 1][1])]
    parts, at, cuts = [], 0, []
    for s, e in seg:
        p = a[s:e].copy()
        p[-1200:] *= np.linspace(1, 0, 1200)[:, None]
        p *= .16 / max(np.sqrt((p ** 2).mean()), 1e-6)
        cuts.append([round(at / SR, 3), round(len(p) / SR, 3)])
        parts += [np.clip(p, -.98, .98), np.zeros((int(.15 * SR), 1), np.float32)]
        at += len(p) + int(.15 * SR)
    save('v-' + name, np.vstack(parts), '72k', 0)
    print(name, len(cuts), 'lines', cuts, flush=True)
    return cuts


if __name__ == '__main__':
    what = sys.argv[1:]
    from multiprocessing import Pool
    girls = [p.stem[2:] for p in sorted(RAW.glob('v-*.mp3'))]
    V = {g: voice(g) for g in girls}
    keep = HERE / 'loops.json'
    L = json.loads(keep.read_text()) if keep.exists() else {}
    if 'voices' not in what:
        names = [n for n in ['title', 'day', 'battle', 'boss', 'carnival', 'battle2', 'boss2'] if not what or n in what]
        with Pool(3) as p:
            L.update(zip(names, p.map(loop, names)))
        if not what or 'gala' in what:
            g = load('gala')
            save('bgm-gala', g, '112k', gain(g, .12))
            L['gala'] = 0
        keep.write_text(json.dumps(L))
    (HERE.parent.parent / 'js' / 'voices.js').write_text(
        '// Written by dev/audio/make.py. LOOPS: seconds of each track that repeat (0 = plays once), after PAD seconds of lead-in.\n'
        '// VOICES: five lines a girl, [start, length]: her skill, two more for an Encore, being hurt, joining.\n'
        f'export const PAD = {PAD};\nexport const LOOPS = {json.dumps(L)};\nexport const VOICES = {{\n' + ''.join(f'    {k}: {json.dumps(v)},\n' for k, v in V.items()) + '};\n')
