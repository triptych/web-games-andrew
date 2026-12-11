/**
 * preview.mjs — the Garden's 1200×630 preview of The Trapped Apprentice: Cinder, just freed from her cold furnace
 * in the Athanor, recognising the apprentice ("You look like me.").
 *
 *   python3 -m http.server 8170                     # repo root
 *   node game-170/dev/preview.mjs                    # writes garden/img/games/game-170.jpg
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8170';
const OUT = path.join(HERE, '../../garden/img/games/game-170.jpg');
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-170/index.html?debug=1`);
await page.waitForFunction(() => window.__ta && __ta.mode === 'title', null, { timeout: 60000 });
const line = await page.evaluate(() => {
    __ta.start(3, 'Rowan');
    // the bot plays until Cinder's seal breaks
    for (let i = 0; i < 4000 && __ta.G.scene?.id !== 'free:cinder'; i++) __ta.run(1);
    // then on to her smug line
    for (let i = 0; i < 20 && __ta.G.scene?.cur?.expr !== 'smug'; i++) __ta.send({ t: 'next' });
    __ta.ui.finishTyping();
    document.getElementById('toasts').innerHTML = '';
    return __ta.G.scene?.cur;
});
console.log(line);
await page.waitForTimeout(2500);   // the crossfade and the sharp files
await page.evaluate(() => { __ta.ui.finishTyping(); document.getElementById('toasts').innerHTML = ''; });
await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
console.log('wrote', path.relative(process.cwd(), OUT));
await browser.close();
