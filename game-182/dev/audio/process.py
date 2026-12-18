#!/usr/bin/env python3
"""DOTWAVE audio pipeline: raw ElevenLabs downloads -> game-182/audio/*.mp3 (needs ffmpeg and numpy).

    python3 -I game-182/dev/audio/process.py RAW_DIR

RAW_DIR holds music-main.mp3, music-overdrive.mp3 and sfx-*.mp3 as downloaded (prompts in prompts.json).

Music: ElevenLabs tracks end with a fade-out, so each loop is cut from before the fade. The tempo comes from the
autocorrelation of the onset envelope; the loop is a whole number of bars from START, nudged so the onsets before
its end match those before START. Its last FADE seconds are crossfaded into the start, which makes the file loop
without a seam when played with AudioBufferSourceNode.loop. Normalised to -18 LUFS with one fixed gain (two-pass), 96 kbps stereo.
Effects: silence trimmed from both ends, normalised to -16 LUFS, 96 kbps mono.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'audio'))
SR = 48000
FADE = 2.0   # crossfade length, seconds
START = 8.0  # loop start: skip the opening bars, which are thinner than the body
WINDOW = 8.0  # seconds of onset envelope compared to place the loop end
# Where each track's fade-out begins (measured from RMS in 0.5 s windows).
FADE_OUT = {'main': 115.4, 'overdrive': 44.8}


def ff(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def envelope(path):
    """Onset strength at 100 Hz: positive change of the 10 ms RMS."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    hop = SR // 100
    rms = np.sqrt(np.mean(x[:len(x) // hop * hop].reshape(-1, hop) ** 2, axis=1))
    return np.maximum(np.diff(rms, prepend=rms[0]), 0)


def loop_end(env, start, latest):
    """The loop end E <= latest: E - start is a whole number of bars, then nudged within +-0.1 s so that the 8 s
    before E best match the 8 s before start (the onset envelope repeats with period E - start)."""
    lo, hi = 30, 100  # beat between 0.3 and 1.0 s
    e = env[int(start * 100):int(latest * 100)] - env[int(start * 100):int(latest * 100)].mean()
    beat = (lo + int(np.argmax([e[:-k] @ e[k:] for k in range(lo, hi)]))) / 100
    bar = 4 * beat
    guess = start + int((latest - 0.1 - start) / bar) * bar
    w, s = int(WINDOW * 100), int(start * 100)
    ref = env[s - w:s] - env[s - w:s].mean()
    best, score = guess, -2
    for end in range(int(guess * 100) - 10, int(guess * 100) + 11):
        seg = env[end - w:end] - env[end - w:end].mean()
        c = float(ref @ seg / (np.linalg.norm(ref) * np.linalg.norm(seg) + 1e-9))
        if c > score:
            best, score = end / 100, c
    return best, score, bar


def measure(path, target):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', f'loudnorm={target}:print_format=json',
                          '-f', 'null', '-'], capture_output=True, text=True).stderr
    return json.loads(err[err.rindex('{'):err.rindex('}') + 1])


def music(src, name):
    end, score, bar = loop_end(envelope(src), START, FADE_OUT[name])
    # body = [START+FADE, end]; its last FADE seconds blend into [START, START+FADE], where the file begins again.
    tmp = tempfile.mkdtemp()
    body, head, wav = (os.path.join(tmp, n) for n in ('body.wav', 'head.wav', 'loop.wav'))
    ff('-ss', f'{START + FADE}', '-to', f'{end}', '-i', src, body)
    ff('-ss', f'{START}', '-to', f'{START + FADE}', '-i', src, head)
    ff('-i', body, '-i', head, '-filter_complex', f'[0][1]acrossfade=d={FADE}:c1=qsin:c2=qsin', wav)
    # Two-pass linear loudnorm: one fixed gain for the whole loop, so the seam has no level jump.
    m = measure(wav, 'I=-18:TP=-1.5')
    ff('-i', wav, '-af', f'loudnorm=I=-18:TP=-1.5:linear=true:measured_I={m["input_i"]}:measured_TP={m["input_tp"]}:'
       f'measured_LRA={m["input_lra"]}:measured_thresh={m["input_thresh"]},aresample={SR}',
       '-ac', '2', '-b:a', '96k', os.path.join(OUT, f'music-{name}.mp3'))
    shutil.rmtree(tmp)
    print(f'music-{name}: bar {bar:.2f}s, loop {START + FADE:.2f}-{end:.2f}s ({end - START - FADE:.2f}s), match {score:.2f}')


def main(raw):
    os.makedirs(OUT, exist_ok=True)
    for f in sorted(os.listdir(raw)):
        src = os.path.join(raw, f)
        if f.startswith('music-'):
            music(src, f[6:-4])
        elif f.startswith('sfx-'):
            ff('-i', src, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1,areverse,'
               'silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=0.03,areverse',
               '-ac', '1', '-b:a', '96k', os.path.join(OUT, f))
            print(f)
    print('wrote', OUT)


if __name__ == '__main__':
    main(sys.argv[1])
