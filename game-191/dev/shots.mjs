// Many screenshots from one page: node dev/shots.mjs prefix w h [touch] < lines of "name | js". Faster than one browser each.
import { launch, openPage, OUT } from './harness.mjs';
import path from 'node:path'; import fs from 'node:fs';
const [pre, w, h, touch] = process.argv.slice(2), b = await launch(), p = await openPage(b, { width: +w, height: +h }, { touch: touch === 'touch', query: `?debug=1&q=${process.env.Q || 'high'}` });
for (const l of fs.readFileSync(0, 'utf8').split('\n').filter((x) => x.includes('|'))) {
    const [n, ...r] = l.split('|'), v = await p.evaluate(`(async () => { const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), B = __bh; ${r.join('|')} })()`).catch((e) => 'EVAL ' + e.message);
    if (v !== undefined) console.log(n.trim(), JSON.stringify(v)); await p.screenshot({ path: path.join(OUT, `${pre}${n.trim()}.png`) });
}
if (p.errors.length) console.log(p.errors.slice(0, 8).join('\n').slice(0, 3000)); await b.close();
