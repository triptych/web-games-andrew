// grab.mjs — download ElevenLabs results named by sessions.tsv (name<TAB>session_id) from a saved
// creative_get_flow_run_status result (ElevenLabs links expire after a few hours: grab them straight away).
//   node grab.mjs RESULT.json RAW_DIR
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const [file, raw] = process.argv.slice(2);
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const byS = Object.fromEntries(fs.readFileSync(new URL('sessions.tsv', import.meta.url), 'utf8').trim().split('\n')
    .map((l) => l.split('\t').reverse()));
fs.mkdirSync(raw, { recursive: true });
for (const g of data.generations || []) {
    const m = (g.content_url || '').match(/content_generation\/([^/]+)\//);
    const name = m && byS[m[1]];
    if (!name) { console.log('unknown', g.id, g.status); continue; }
    if (g.status !== 'completed') { console.log('not done', name, g.status); continue; }
    execFileSync('curl', ['-sS', '-o', `${raw}/${name}.mp3`, g.content_url]);
    console.log('ok', name, g.duration_secs);
}
