"""python3 -I loop.py IN OUT LENGTH FADE LUFS CHANNELS KBPS: fold the end of a sound into its beginning, so it loops."""
import subprocess, sys
import numpy as np
src, out, length, fade, lufs, ch, kbps = sys.argv[1:]; SR = 44100; ch = int(ch)
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-af', f'loudnorm=I={lufs}:TP=-2', '-ar', str(SR), '-ac', str(ch), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
a = np.frombuffer(raw, np.float32).reshape(-1, ch)
n = min(len(a), int(float(length) * SR)); f = int(float(fade) * SR); a = a[:n]
t = np.linspace(0, np.pi / 2, f)[:, None]
b = a[f:].copy(); b[-f:] = a[n - f:] * np.cos(t) + a[:f] * np.sin(t)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-b:a', f'{kbps}k', out], input=b.tobytes(), check=True)
