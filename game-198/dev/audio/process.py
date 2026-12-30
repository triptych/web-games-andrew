#!/usr/bin/env python3
"""raw ElevenLabs downloads -> game-198/audio/ and js/voices.js.    python3 game-198/dev/audio/process.py [music] [sfx] [vo]

music-<id>.mp3   levelled, trimmed of silence at both ends (the player crossfades the loop) -> audio/music/, 96 kbps stereo
sfx-<id>.mp3     trimmed, levelled by peak, faded out                                       -> audio/sfx/, mono
vo-<take>.mp3    levelled as a whole, so a whisper stays a whisper, then cut into the lines of takes.json -> audio/vo/

Cutting: the pauses in a take are found with ffmpeg silencedetect, then n-1 of them are chosen by dynamic programming,
preferring long pauses and pieces whose length suits their text. Taking the longest pauses alone goes wrong where an
actor pauses for effect inside a line. Pieces that still look odd are listed at the end: listen to those.
Needs ffmpeg and numpy.
"""
import json, math, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
RAW, OUT, GAME = HERE / 'raw', HERE.parent.parent / 'audio', HERE.parent.parent
TAKES = json.loads((HERE / 'takes.json').read_text())


# effects that came back with more in them than was asked for: keep only the first bit (seconds)
KEEP = {'click': 0.13, 'close': 0.45, 'drum': 0.6, 'pour': 2.8}


def ff(*a): subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *map(str, a)], check=True)
def log(*a): return subprocess.run(['ffmpeg', '-hide_banner', *map(str, a), '-f', 'null', '-'], capture_output=True, text=True).stderr
def length(p): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(p)], capture_output=True, text=True).stdout)


def pauses(path, noise=-38, least=0.28):
    s = log('-i', path, '-af', f'silencedetect=noise={noise}dB:d={least}')
    pairs = list(zip([float(x) for x in re.findall(r'silence_start: (-?[\d.]+)', s)], [float(x) for x in re.findall(r'silence_end: ([\d.]+)', s)]))
    out = []
    for a, b in pairs:                       # a breath in the middle of a long pause does not make it two
        if out and a - out[-1][1] < 0.16: out[-1] = (out[-1][0], b)
        else: out.append((a, b))
    return out


def expected(text): return 0.35 + len(text) / 15.5 + 0.28 * len(re.findall(r'[.!?;,:]', text[:-1]))


def cut_points(lines, gaps, total):
    """Choose len(lines)-1 of the gaps. Returns the chosen gaps, in order."""
    n, exp = len(lines), [expected(l['say']) for l in lines]
    pts = [(0.0, 0.0)] + [g for g in gaps if g[0] > 0.15 and g[1] < total - 0.15] + [(total, total)]
    pace = (total - sum(sorted((b - a for a, b in pts[1:-1]), reverse=True)[:n - 1])) / sum(exp)
    INF = 1e9
    best = [[INF] * len(pts) for _ in range(n + 1)]; back = [[0] * len(pts) for _ in range(n + 1)]
    best[0][0] = 0
    for k in range(1, n + 1):
        for j in range(k, len(pts)):
            if (k == n) != (j == len(pts) - 1): continue
            for i in range(k - 1, j):
                if best[k - 1][i] >= INF: continue
                dur = pts[j][0] - pts[i][1]
                if dur < 0.12: continue
                c = best[k - 1][i] + 1.1 * math.log(dur / (exp[k - 1] * pace)) ** 2 - (0 if k == n else 1.6 * min(1.6, pts[j][1] - pts[j][0]))
                if c < best[k][j]: best[k][j], back[k][j] = c, i
    j, chosen = len(pts) - 1, []
    if best[n][j] >= INF: raise SystemExit(f'cannot cut {n} lines from {len(gaps)} pauses')
    for k in range(n, 0, -1):
        i = back[k][j]
        if i: chosen.append(pts[i])
        j = i
    return chosen[::-1], pace


def voice(take):
    src, lines = RAW / f'vo-{take}.mp3', TAKES[take]
    lev = RAW / f'lev-{take}.wav'
    ff('-i', src, '-af', 'loudnorm=I=-18:TP=-1.5:LRA=11,aresample=44100', '-ac', 1, lev)
    total = length(lev); gaps = pauses(lev); chosen, pace = cut_points(lines, gaps, total)
    edges = [0.0] + [x for g in chosen for x in g] + [total]
    rows = []
    for i, l in enumerate(lines):
        a, b = max(0, edges[2 * i] - 0.06), min(total, edges[2 * i + 1] + 0.12)
        ff('-ss', f'{a:.3f}', '-to', f'{b:.3f}', '-i', lev, '-af', f'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,afade=t=out:st={max(0, b - a - 0.09):.3f}:d=0.09', '-b:a', '56k', OUT / 'vo' / f"{l['key']}.mp3")
        rows.append((take, i, b - a - 0.18, expected(l['say']) * pace, l['say'], l['key']))
    lev.unlink()
    weakest = min((g[1] - g[0] for g in chosen), default=9)
    unused = max((g[1] - g[0] for g in gaps if g not in chosen), default=0)
    return rows, f'{take:10s} {len(lines):2d} lines {total:6.1f}s  shortest cut pause {weakest:.2f}s, longest pause kept inside a line {unused:.2f}s'


def main():
    want = set(sys.argv[1:]) or {'music', 'sfx', 'vo'}
    for d in ('music', 'sfx', 'vo'): (OUT / d).mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(4) as ex:
        if 'music' in want:
            def music(f):
                ff('-i', f, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse,loudnorm=I=-19:TP=-2:LRA=9,aresample=44100', '-ac', 2, '-b:a', '96k', OUT / 'music' / f.name[6:])
                return f'{f.name[6:]:12s} {length(OUT / "music" / f.name[6:]):.1f}s'
            for r in ex.map(music, sorted(RAW.glob('music-*.mp3'))): print(r)
        if 'sfx' in want:
            def sfx(f):
                peak = float(re.search(r'max_volume: (-?[\d.]+)', log('-i', f, '-af', 'volumedetect'))[1])
                if peak < -30: return f'{f.stem} is almost silent ({peak} dB): make it again'
                name = f.stem[4:]; k = KEEP.get(name); cap = f'atrim=0:{k},afade=t=out:st={k - 0.05:.2f}:d=0.05,' if k else ''
                tail = '' if name == 'pour' else 'areverse,silenceremove=start_periods=1:start_threshold=-48dB,afade=t=in:d=0.05,areverse,'
                ff('-i', f, '-af', f'volume={-3 - peak:.1f}dB,silenceremove=start_periods=1:start_threshold=-40dB,{tail}{cap}anull', '-ac', 1, '-b:a', '96k', OUT / 'sfx' / f'{name}.mp3')
                return f'{name:8s} {length(OUT / "sfx" / (name + ".mp3")):.2f}s'
            for r in ex.map(sfx, sorted(RAW.glob('sfx-*.mp3'))): print(r)
        if 'vo' in want:
            for f in (OUT / 'vo').glob('*.mp3'): f.unlink()
            odd = []
            for rows, line in ex.map(voice, TAKES):
                print(line); odd += [r for r in rows if not 0.55 < r[2] / r[3] < 1.75]
            keys = sorted(p.stem for p in (OUT / 'vo').glob('*.mp3'))
            (GAME / 'js' / 'voices.js').write_text('// Written by dev/audio/process.py: the lines that have a recording (audio/vo/<key>.mp3; see voice-key.js).\n\nexport const VOICED = new Set(' + json.dumps(keys, separators=(',', ':')) + ');\n')
            print(len(keys), 'lines;', len(odd), 'to listen to:')
            for t, i, d, e, s, k in odd: print(f'  {t}#{i} {d:.2f}s, expected {e:.2f}s  {s[:70]}  {k}')


if __name__ == '__main__': main()
