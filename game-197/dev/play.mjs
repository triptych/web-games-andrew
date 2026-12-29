// Open the game, run a snippet with ?debug=1, take pictures. node dev/play.mjs name "js" [waitMs] [w h] [touch]
// SHOTS=4 EVERY=400 takes a series (name-0.png ...). TOYS=1 opens the toy gallery instead. Q='&q=low' adds URL parameters.
import { launch, openPage, OUT } from './harness.mjs';
import path from 'node:path';
const [name = 'shot', code = '', wait = '900', w = '1280', h = '760', touch = ''] = process.argv.slice(2), toys = process.env.TOYS, b = await launch();
const p = await openPage(b, { width: +w, height: +h }, { touch: touch === 'touch', query: (toys ? '?' : '?debug=1') + (process.env.Q || ''), ...(toys ? { file: 'dev/toys.html', ready: () => !!window.__toys } : {}) });
if (code) { const r = await p.evaluate(`(async () => { ${code} })()`); if (r !== undefined) console.log(JSON.stringify(r)); }
await p.waitForTimeout(+wait); const n = +(process.env.SHOTS || 1);
for (let i = 0; i < n; i++) { if (i) await p.waitForTimeout(+(process.env.EVERY || 400)); await p.screenshot({ path: path.join(OUT, n > 1 ? `${name}-${i}.png` : `${name}.png`) }); }
console.log(p.errors.join('\n') || 'no errors', path.join(OUT, name + '.png')); await b.close();
