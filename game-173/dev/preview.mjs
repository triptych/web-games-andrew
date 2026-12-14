/**
 * preview.mjs — the Garden's 1200×630 preview of Moss & Marigold: an afternoon in the shop, a villager at the
 * counter asking for flowers, the answers on screen.
 *
 *   python3 -m http.server 8173                     # repo root
 *   node game-173/dev/preview.mjs                    # writes garden/img/games/game-173.jpg
 *
 * WHO=pip picks the customer (default cinnabar).
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8173';
const WHO = process.env.WHO ?? 'cinnabar';
const OUT = path.join(HERE, '../../garden/img/games/game-173.jpg');
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-173/index.html?debug=1`);
await page.waitForFunction(() => window.__mm && __mm.mode === 'title', null, { timeout: 60000 });
const found = await page.evaluate((who) => {
    __mm.start(3, 'Fern');
    __mm.ff(6);
    // the bot plays on until the customer we want stands at the counter asking to buy, with the answers up
    const ok = __mm.stepUntil((G) => G.mode === 'shop' && G.visit?.who === who && G.visit.kind === 'buy' && !G.visit.done && (G.inv[G.visit.item] || 0) >= 2
        && G.visit.i === G.visit.lines.length - 1, 20000);
    __mm.ui.finishTyping();
    return ok && __mm.G.visit.lines.at(-1);
}, WHO);
console.log(found);
await page.waitForTimeout(2500);   // the crossfade and the sharp files
await page.evaluate(() => { __mm.ui.finishTyping(); document.getElementById('toasts').innerHTML = ''; });
await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
console.log('wrote', path.relative(process.cwd(), OUT));
await browser.close();
