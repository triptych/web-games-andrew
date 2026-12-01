/**
 * preview.mjs: the 1200x630 picture the Garden's Library and share links use (garden/img/games/game-155.jpg).
 * Sets up a moment through the debug hooks: the third shift, the undead prince in the portal, his Mark read.
 *
 *   python3 -m http.server 8155    # repo root
 *   node game-155/dev/preview.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../..');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8155';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
await page.goto(`${BASE}/game-155/index.html?debug=1`);
await page.waitForFunction(() => window.__th && __th.ready, null, { timeout: 60000 });
await page.evaluate(() => {
    __th.start(5);
    __th.bot({ chain: false });
    __th.until((g) => g.phase === 'brief' && g.day === 2);
    __th.cmd({ t: 'begin' });
    const G = __th.G;
    G.queue[G.qi] = 'eldrael'; G.cur.id = 'eldrael'; G.cur.known = { mark: true, name: true };
    __th.ui.render(G);
    __th.view.shown = { id: 'eldrael', t: 1, mode: 'in', act: null };
    __th.view.leaving = null;
    document.getElementById('toasts').innerHTML = '';
});
await page.waitForTimeout(1800);
await page.evaluate(() => { document.getElementById('toasts').innerHTML = ''; });
const out = path.join(ROOT, 'garden/img/games/game-155.jpg');
await page.screenshot({ path: out, type: 'jpeg', quality: 86 });
console.log('wrote', path.relative(process.cwd(), out));
await browser.close();
