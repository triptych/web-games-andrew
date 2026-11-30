"""Turns the raw ElevenLabs audio into game-002/audio/*.mp3 (needs ffmpeg, numpy).

    python3 -I game-002/dev/audio/process.py RAW     # RAW holds music-*.mp3, sfx-*.mp3, voice-*.mp3 as downloaded

* music-*  made to loop: the last 2.5 s is crossfaded (equal power) into the first 2.5 s and the head dropped.
* sfx-* / voice-*  trimmed of silence at both ends, short fade-out, peak-normalised to about -3 dB, mono.
"""
import sys, os, subprocess, glob
import numpy as np

RAW = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio')
os.makedirs(OUT, exist_ok=True)
SR = 44100


def decode(path, ch):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, dtype=np.float32)
    return a.reshape(-1, ch)


def encode(a, path, kbps):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(a.shape[1]), '-ar', str(SR), '-i', '-', '-b:a', f'{kbps}k', path], input=a.astype(np.float32).tobytes(), check=True)
    print(os.path.basename(path), f'{len(a) / SR:.1f}s', os.path.getsize(path) // 1024, 'KB')


for p in sorted(glob.glob(os.path.join(RAW, 'music-*.mp3'))):
    a = decode(p, 2)
    f = int(2.5 * SR)
    n = len(a)
    t = np.linspace(0, np.pi / 2, f)[:, None]
    tail = a[n - f:] * np.cos(t) + a[:f] * np.sin(t)
    loop = np.concatenate([a[f:n - f], tail])
    loop *= 0.9 / max(1e-4, np.abs(loop).max())
    encode(loop, os.path.join(OUT, os.path.basename(p)), 96)

for p in sorted(glob.glob(os.path.join(RAW, 'sfx-*.mp3')) + glob.glob(os.path.join(RAW, 'voice-*.mp3'))):
    a = decode(p, 1).copy()
    env = np.abs(a[:, 0])
    thr = max(0.004, env.max() * 0.02)
    idx = np.where(env > thr)[0]
    if len(idx):
        a = a[max(0, idx[0] - int(0.01 * SR)): min(len(a), idx[-1] + int(0.06 * SR))]
    fo = min(len(a), int(0.04 * SR))
    a[-fo:] *= np.linspace(1, 0, fo)[:, None]
    a *= 0.7 / max(1e-4, np.abs(a).max())
    encode(a, os.path.join(OUT, os.path.basename(p)), 64)
