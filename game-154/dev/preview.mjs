/**
 * preview.mjs — the 1200×630 picture the Garden's Library and share links show: Bixie by a Golden Ruby
 * chest mid-collection, gasping at a Prismatic find rising out of it, set up through the debug hooks.
 *   node game-154/dev/preview.mjs   (server on 8154)
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../../garden/img/games/game-154.jpg');
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
await page.goto('http://127.0.0.1:8154/game-154/index.html?debug=1');
await page.waitForFunction(() => window.__tt);
const got = await page.evaluate(async () => {
    __tt.start(21);
    __tt.scenes(false);
    __tt.ui.sceneEnd();
    __tt.ff(800);
    // a legendary item in its Prismatic finish, waiting on the card
    const C = await import('./js/sim/data/catalog.js');
    const it = C.BY_ID['phoenix-reliquary'];
    __tt.G.pending = null;
    __tt.act({ t: 'open' });
    __tt.G.pending = { uid: C.uidOf(it.i, 5), isNew: true, lucky: false };
    __tt.view.onEvents(__tt.G, [{ type: 'open', uid: C.uidOf(it.i, 5), isNew: true, lucky: false, rarity: 4, color: 5 }], 0);
    __tt.ui.refresh(__tt.G);
    __tt.ui.say('Is that... LEGENDARY?!', { force: true, ms: 9000 });
    __tt.view.pose('wow', 10);
    document.getElementById('toasts').hidden = true;
    document.getElementById('reveal').style.visibility = 'hidden';   // the picture is about the chest
    return [__tt.G.tier, __tt.G.opens];
});
await page.waitForTimeout(2200);
await page.evaluate(() => { document.getElementById('back-link').style.visibility = 'hidden'; });
await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
console.log('wrote', OUT, got);
await browser.close();
