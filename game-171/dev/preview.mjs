/**
 * preview.mjs — the 1200×630 picture the Garden's Library and share links use (garden/img/games/game-171.jpg).
 * Sets up a moment through the debug hooks: seed 141, a storm armed after two memories, and the spin that follows
 * paying on two lines in the rain (found by searching the sim in Node; the bot and the sim are deterministic).
 *
 *   python3 -m http.server 8171    # repo root
 *   node game-171/dev/preview.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../..');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8171';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
await page.goto(`${BASE}/game-171/index.html?debug=1`);
await page.waitForFunction(() => window.__oms && __oms.mode === 'title', null, { timeout: 60000 });
const ok = await page.evaluate(() => {
    __oms.start(141);
    __oms.ff(1000, {}, (G) => G.haunt?.kind === 'storm' && G.phase === 'idle' && G.memory >= 2);
    return __oms.G.haunt?.kind === 'storm';
});
if (!ok) throw new Error('seed 141 no longer reaches a storm: search again (see the header)');
await page.waitForTimeout(1500);                       // the storm's rain and the armed shelf settle in
await page.evaluate(() => { document.getElementById('toasts').textContent = ''; __oms.act({ t: 'spin' }); });
await page.waitForFunction(() => __oms.D.phase === 'pending', null, { timeout: 30000, polling: 16 });   // the win event has played
await page.evaluate(() => {                            // the +36 ×2 banner is up for about a second from here
    document.getElementById('toasts').textContent = '';
    __oms.ui.whisper('Thunder, far out at sea. Hold fast, sailor!', 10);
});
await page.waitForTimeout(600);
const out = path.join(ROOT, 'garden/img/games/game-171.jpg');
await page.screenshot({ path: out, type: 'jpeg', quality: 86 });
console.log('wrote', path.relative(process.cwd(), out));
await browser.close();
