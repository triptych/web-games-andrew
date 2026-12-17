# Download finished ElevenLabs generations by session id: python3 grab.py status.json raw/ <session>=<name> ...
# status.json is a saved creative_get_flow_run_status result. The signed links expire in a few hours.
import json, sys, subprocess, os
src, outdir = sys.argv[1], sys.argv[2]
names = dict(a.split('=') for a in sys.argv[3:])
d = json.load(open(src))
status = {g['id']: g['status'] for g in d.get('generations', [])}
for g in d['generation_links']:
    url = g['download_url']
    sess = url.split('/content_generation/')[1].split('/')[0]
    name = names.get(sess)
    if not name: continue
    ext = url.split('?')[0].rsplit('.', 1)[1]
    out = os.path.join(outdir, f'{name}.{ext}')
    r = subprocess.run(['curl', '-sfL', '-o', out, url])
    print(name, 'ok' if r.returncode == 0 else 'FAIL', os.path.getsize(out) if os.path.exists(out) else 0)
print('all_completed', d.get('all_completed'), 'failures', d.get('has_failures'))
