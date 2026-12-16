"""Download every url in urls.json into raw/<name>.png (skips ones already there)."""
import json, os, subprocess
for n, u in json.load(open('urls.json')).items():
    out = f'raw/{n}.png'
    if os.path.exists(out) and os.path.getsize(out) > 1000: continue
    subprocess.run(['curl', '-sSfL', '-o', out, u], check=False)
    print(n, os.path.getsize(out) if os.path.exists(out) else 'FAILED')
