# Download ElevenLabs generations from a saved creative_get_flow_run_status result.
# Usage: python3 fetch.py <status.json|txt>   (links expire: run promptly)
import json, sys, subprocess, os
ids = json.load(open(os.path.join(os.path.dirname(__file__), 'gen_ids.json')))
raw = open(sys.argv[1]).read()
d = json.loads(raw[raw.index('{'):])
out = os.path.join(os.path.dirname(__file__), 'raw')
for g in d.get('generation_links', []):
    n = ids.get(g['generation_id'])
    if not n: print('unknown', g['generation_id']); continue
    f = f'{out}/{n}.mp3'
    if os.path.exists(f) and os.path.getsize(f) > 1000: continue
    for u in (g.get('download_url'), g.get('fallback_download_url')):
        if u and subprocess.run(['curl', '-sfL', '-o', f, u]).returncode == 0: print('got', n); break
    else: print('FAILED', n)
