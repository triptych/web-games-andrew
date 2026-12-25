/** preview.mjs: stages the 1200x630 share picture and writes garden/img/games/game-191.jpg.  node game-191/dev/preview.mjs [deck seed seconds] */
import { launch, openPage } from './harness.mjs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const [deck = 1, seed = 4, sec = 12] = process.argv.slice(2).map(Number), out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../garden/img/games/game-191.jpg');
const b = await launch(), p = await openPage(b, { width: 1200, height: 630 }, { query: '?debug=1&q=high' });
await p.evaluate(([d, s, t]) => { __bh.start(s); __bh.goto(d); __bh.G.P.assist = 0.05; __bh.ff(t); __bh.autoplay(true, 0.9); const st = document.createElement('style'); st.textContent = '#back-link,#h-tip,#tip,#toasts,#h-bark,#bark,#btn-pause{visibility:hidden!important}'; document.head.append(st); }, [deck, seed, sec]);
await p.waitForTimeout(3500); await p.screenshot({ path: out, type: 'jpeg', quality: 88 }); console.log(out, p.errors); await b.close();
