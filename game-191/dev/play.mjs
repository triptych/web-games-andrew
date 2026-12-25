// One or more screenshots after a snippet: node dev/play.mjs out "js" [w h touch] ; the snippet runs in the page with __bh ready.
import { launch, openPage, OUT } from './harness.mjs';
import path from 'node:path';
const [out = 'shot', js = '', w = 1280, h = 720, touch] = process.argv.slice(2);
const b = await launch(), p = await openPage(b, { width: +w, height: +h }, { touch: touch === 'touch', query: `?debug=1&q=${process.env.Q || 'high'}` });
const r = await p.evaluate(`(async () => { const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)); ${js} })()`).catch((e) => 'EVAL ' + e.message);
if (r !== undefined) console.log(JSON.stringify(r)); await p.screenshot({ path: path.join(OUT, `${out}.png`) }); if (p.errors.length) console.log(p.errors.slice(0, 8).join('\n').slice(0, 3000)); await b.close();
