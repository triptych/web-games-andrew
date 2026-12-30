/**
 * A strip of pictures, one after each step, with the clock moved by hand: effects can be caught half way through.
 *   node game-197/dev/film.mjs name w h touch|no "setup js" "step js" ["step js" ...]     → dev/shots/name-0.png ... and name.jpg, all of them side by side
 * Each step is the body of an async function with window.__lt in reach (see README); return a value to print it. Lessons are off unless LESSONS=1.
 *   node game-197/dev/film.mjs swap 480 760 no "__lt.start('camp',5); await __lt.ready(); __lt.calm()" "__lt.act({t:'swap',...__lt.best()}); __lt.tick(.4)" "__lt.tick(.3)"
 */
import { launch, openPage, OUT } from './harness.mjs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
const [name, w, h, touch, setup, ...steps] = process.argv.slice(2), b = await launch(), p = await openPage(b, { width: +w, height: +h }, { touch: touch === 'touch', query: '?debug=1' + (process.env.Q || '') }), F = [];
const ev = (c) => p.evaluate(`(async () => { ${c} })()`).catch((e) => { console.log(p.errors.join('\n')); throw e; }); await ev((process.env.LESSONS ? '' : "__lt.settings.taught = 'swap,plunge,flip,bumper,toy,fire,shot,trick,turn,magnet,belt,ice,boo,egg,up';") + '__lt.halt();' + setup);
for (let i = 0; i < steps.length; i++) { const r = await ev(steps[i]); if (r !== undefined) console.log(i, JSON.stringify(r)); const f = path.join(OUT, `${name}-${i}.png`); await p.screenshot({ path: f }); F.push(f); }
console.log(p.errors.join('\n') || 'no errors'); await b.close();
execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nI=[Image.open(f).convert("RGB") for f in sys.argv[2:]]\no=Image.new("RGB",(sum(i.width for i in I),I[0].height));x=0\nfor i in I:\n o.paste(i,(x,0));x+=i.width\no.save(sys.argv[1],quality=88)', path.join(OUT, `${name}.jpg`), ...F]); console.log(path.join(OUT, `${name}.jpg`));
