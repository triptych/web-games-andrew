// The 1200×630 picture used by the launcher and link previews: node game-036/dev/preview.mjs
import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch, openPage, goTo } from './harness.mjs';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../garden/img/games/game-036.jpg');
const b = await launch(), p = await openPage(b, { seed: process.env.SEED || 'juniper', width: 1200, height: 630, query: '&sharp=1' });
await p.addStyleTag({ content: '.fade,#debug{display:none!important}' });
await goTo(p, { trail: 6, f: 0.3, hour: 15 }); await p.waitForTimeout(1500); await p.screenshot({ path: process.env.OUT || out, type: 'jpeg', quality: 86 }); await b.close(); console.log(out);
