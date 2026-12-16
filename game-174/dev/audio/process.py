#!/usr/bin/env python3
"""Raw ElevenLabs audio -> game-174/audio/.      python3 -I game-174/dev/audio/process.py RAW_DIR [WORDS_DIR]

  m-<id>.mp3       music    -> audio/music/<id>.mp3   80 kbps stereo, -21 LUFS, 1.5 s fade in, 3 s fade out
                               (audio.js loops a track by crossfading it into itself, so its ends must be soft)
  s-<id>.mp3       effects  -> audio/sfx/<id>.mp3     96 kbps mono, -17 LUFS, silence trimmed, 40 ms fade out
  s-rain, s-wind   beds     -> audio/sfx/<id>.mp3     64 kbps mono, -26 LUFS, untrimmed, 1 s fades (looped by crossfade)
  v<n>.mp3         voices   -> audio/voice/<line>.mp3 64 kbps mono, -18 LUFS, one file per line of js/sim/data/story.js
  l-<id>.mp3       a line   -> audio/voice/<id>.mp3   as the voices, for a line read on its own (no batch to split)
  r-<id>.mp3       radio    -> audio/radio/<id>.mp3   64 kbps mono, -19 LUFS, trimmed; one clip per line of js/stations.js
                               (num_* get a far, echoing numbers-station voice; choir_* get CANTOR's machine filter)

Each v<n>.mp3 is one take of several lines read with "[long pause]" between them; voice-batches.json says which
lines, in order. Silence alone can't split them (Ivy pauses inside a line about as long as between lines), so
WORDS_DIR holds v<n>.json, the word timings ElevenLabs returned for that take ([{text, start, end}, ...]),
in which each [long pause] is two timed tokens; the cuts go there. CANTOR's lines (who: cantor) are pitched down and
run through a comb filter and a bit-crush so he sounds like a machine wearing a man's voice.

Needs ffmpeg.
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'audio'))
BEDS = {'s-rain.mp3', 's-wind.mp3'}

def dur(f):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))

def run(src, dst, af, ch, kbps, extra=()):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', *extra, '-i', src, '-af', af, '-ac', str(ch), '-ar', '44100',
                    '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', dst], check=True)

TRIM = 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse'
NUMBERS = 'asetrate=44100*0.94,aresample=44100,aecho=0.8:0.7:90|170:0.35|0.2,highpass=f=280,lowpass=f=3200'
MAXLEN = {'s-tune.mp3': 1.8,             # the tuning sweep: only its first sweep through the static
          's-skid.mp3': 1.4, 's-pothole.mp3': 1.2}   # a squeal and a thump, not the whole slide or the rattle after
CANTOR = 'asetrate=44100*0.88,aresample=44100,atempo=1.06,aecho=0.8:0.6:14|22:0.45|0.3,acrusher=bits=10:mix=0.25,highpass=f=90'

def silences(src):
    """[(start, end)] of every quiet stretch over 0.12 s in a file."""
    log = subprocess.run(['ffmpeg', '-v', 'info', '-i', src, '-af', 'silencedetect=n=-38dB:d=0.12', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', log)]
    en = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]
    return list(zip(st, en))

def segments(words, n, src):
    """(start, end) of each of n lines in a take. The alignment marks every [long pause] with two timed tokens,
    "[long" and "pause]"; each cut goes in the middle of the real silence that overlaps that stretch most, so a
    line never keeps the first syllable of the next."""
    total = dur(src)
    quiet = silences(src)
    pauses = [j for j in range(len(words) - 1) if words[j]['text'] == '[long' and words[j + 1]['text'].startswith('pause]')]
    if len(pauses) != n - 1: raise SystemExit(f'expected {n - 1} pauses, found {len(pauses)}')
    cuts = []
    for j in pauses:
        lo, hi = words[j - 1]['end'], words[j + 2]['start']
        best = max(quiet, key=lambda q: min(q[1], hi + 0.3) - max(q[0], lo - 0.3), default=None)
        if best and min(best[1], hi + 0.3) - max(best[0], lo - 0.3) > 0.1: cuts.append((best[0] + best[1]) / 2)
        else: cuts.append((lo + hi) / 2)
    edges = [0.0] + cuts + [total]
    return [(edges[k], edges[k + 1]) for k in range(n)]

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    raw = sys.argv[1]
    wdir = sys.argv[2] if len(sys.argv) > 2 else None
    for d in ('music', 'sfx', 'voice', 'radio'): os.makedirs(os.path.join(OUT, d), exist_ok=True)
    for f in sorted(os.listdir(raw)):
        src = os.path.join(raw, f)
        if f.startswith('m-') and f.endswith('.mp3'):
            t = dur(src)
            run(src, os.path.join(OUT, 'music', f[2:]),
                f'loudnorm=I=-21:TP=-1.5:LRA=11,afade=t=in:d=1.5,afade=t=out:st={t - 3:.2f}:d=3', 2, 80)
            print('  music', f[2:-4], f'{t:.0f}s')
        elif f in BEDS:
            t = dur(src)
            run(src, os.path.join(OUT, 'sfx', f[2:]), f'loudnorm=I=-26:TP=-3:LRA=11,afade=t=in:d=1,afade=t=out:st={t - 1:.2f}:d=1', 1, 64)
            print('  bed', f[2:-4], f'{t:.1f}s')
        elif f.startswith('s-') and f.endswith('.mp3'):
            tmp = os.path.join(OUT, 'sfx', '_tmp.wav')
            cut = ['-t', str(MAXLEN[f])] if f in MAXLEN else []
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, *cut, '-af', f'{TRIM},loudnorm=I=-17:TP=-1:LRA=11', tmp], check=True)
            t = dur(tmp)
            fo = 0.3 if f in MAXLEN else 0.04
            run(tmp, os.path.join(OUT, 'sfx', f[2:]), f'afade=t=out:st={max(0, t - fo):.3f}:d={fo}', 1, 96)
            os.remove(tmp)
            print('  sfx', f[2:-4], f'{t:.2f}s')
        elif f.startswith('r-') and f.endswith('.mp3'):
            cid = f[2:-4]
            af = TRIM + (',' + NUMBERS if cid.startswith('num_') else ',' + CANTOR if cid.startswith('choir_') else '')
            tmp = os.path.join(OUT, 'radio', '_tmp.wav')
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-af', af + ',loudnorm=I=-19:TP=-1.5:LRA=11', tmp], check=True)
            t = dur(tmp)
            run(tmp, os.path.join(OUT, 'radio', cid + '.mp3'), f'afade=t=in:d=0.02,afade=t=out:st={max(0, t - 0.1):.3f}:d=0.1', 1, 64)
            os.remove(tmp)
            print('  radio', cid, f'{t:.1f}s')
        elif f.startswith('l-') and f.endswith('.mp3'):
            # one line read on its own (no batch to split): Ivy's voice, as the batches get it
            lid = f[2:-4]
            dst = os.path.join(OUT, 'voice', lid + '.mp3')
            tmp = dst + '.wav'
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-af', TRIM + ',loudnorm=I=-18:TP=-1.5:LRA=11', tmp], check=True)
            d = dur(tmp)
            run(tmp, dst, f'afade=t=in:d=0.02,afade=t=out:st={max(0, d - 0.08):.3f}:d=0.08', 1, 64)
            os.remove(tmp)
            print(f'  voice {lid:16s} {d:.1f}s (single)')
    if not wdir: return
    # ---- voices
    batches = json.load(open(os.path.join(HERE, 'voice-batches.json')))
    for b in batches:
        src = os.path.join(raw, b['name'] + '.mp3')
        words = json.load(open(os.path.join(wdir, b['name'] + '.json')))
        segs = segments(words, len(b['ids']), src)
        for k, lid in enumerate(b['ids']):
            a, z = segs[k]
            af = TRIM + ',loudnorm=I=-18:TP=-1.5:LRA=11'
            if b['who'] == 'cantor': af = TRIM + ',' + CANTOR + ',loudnorm=I=-18:TP=-1.5:LRA=11'
            dst = os.path.join(OUT, 'voice', lid + '.mp3')
            tmp = dst + '.wav'
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{a:.3f}', '-to', f'{z:.3f}', '-i', src, '-af', af, tmp], check=True)
            d = dur(tmp)
            run(tmp, dst, f'afade=t=in:d=0.02,afade=t=out:st={max(0, d - 0.08):.3f}:d=0.08', 1, 64)
            os.remove(tmp)
            print(f'  voice {lid:16s} {a:6.2f}–{z:6.2f}  {d:.1f}s')

if __name__ == '__main__':
    main()
