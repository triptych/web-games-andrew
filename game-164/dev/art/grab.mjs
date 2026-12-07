// grab.mjs — pull image URLs out of a saved fal wait_for_jobs result and download them by name (jobs.tsv maps request_id -> name).
//   node grab.mjs RESULT.txt
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const txt = fs.readFileSync(process.argv[2], 'utf8');
const data = JSON.parse(txt.slice(txt.indexOf('{')));
const names = Object.fromEntries(fs.readFileSync(new URL('jobs.tsv', import.meta.url), 'utf8').trim().split('\n').map((l) => l.split('\t').reverse()));
fs.mkdirSync(new URL('raw/', import.meta.url), { recursive: true });
for (const j of data.jobs) {
    const name = names[j.request_id];
    const url = j.result?.images?.[0]?.url;
    if (!url) { console.log('NO RESULT', name, j.status, j.error || ''); continue; }
    const ext = url.split('.').pop();
    const out = new URL(`raw/${name}.${ext}`, import.meta.url).pathname;
    if (!fs.existsSync(out)) execFileSync('curl', ['-sS', '-o', out, url]);
    fs.appendFileSync(new URL('urls.tsv', import.meta.url), `${name}\t${url}\n`);
    console.log('ok', name);
}
