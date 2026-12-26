// Open the game, run a snippet with ?debug=1, take a picture. node dev/play.mjs name "js" [waitMs] [w h] [touch]
import { launch, openPage, OUT } from './harness.mjs';
import path from 'node:path';
const [name = 'shot', code = '', wait = '900', w = '1280', h = '760', touch = ''] = process.argv.slice(2), b = await launch(), p = await openPage(b, { width: +w, height: +h }, { touch: touch === 'touch', query: '?debug=1' + (process.env.Q || '') });
if (code) { const r = await p.evaluate(`(async () => { ${code} })()`); if (r !== undefined) console.log(JSON.stringify(r)); }
await p.waitForTimeout(+wait); await p.screenshot({ path: path.join(OUT, name + '.png') }); console.log(p.errors.join('\n') || 'no errors', path.join(OUT, name + '.png')); await b.close();
