/**
 * preview.mjs: the 1200x630 picture for the Garden's Library and share links: the title painting with its logo and no menu.
 *
 *   python3 -m http.server 8198 &  node game-198/dev/preview.mjs     writes garden/img/games/game-198.jpg
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../garden/img/games/game-198.jpg');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto(`${process.env.BASE ?? 'http://127.0.0.1:8198'}/game-198/index.html?debug=1`);
await p.waitForFunction(() => document.querySelector('#bg .pic.on'));
await p.addStyleTag({ content: '#title-menu, #version, #back-link { display: none !important; } .title-box { margin-left: 50px; } .logo { font-size: 74px; } .tag { font-size: 20px; } #title { align-items: center; }' });
await p.evaluate(() => { document.getAnimations().forEach((a) => a.finish()); return document.fonts.ready; });
await p.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
await b.close();
console.log('wrote', OUT);
