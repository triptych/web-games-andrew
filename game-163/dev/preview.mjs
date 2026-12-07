/**
 * preview.mjs — the 1200×630 Garden preview and share picture: the Last Page machine mid-run.
 *
 *   python3 -m http.server 8163          # from the REPO ROOT
 *   node game-163/dev/preview.mjs        # writes garden/img/games/game-163.jpg
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8163';
const OUT = process.env.OUT ?? path.join(HERE, '../../garden/img/games/game-163.jpg');

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-163/index.html?debug=1`);
await page.waitForFunction(() => window.__pf);
await page.evaluate(() => {
    __pf.start(1); __pf.autoplay(true);
    __pf.open('aether'); __pf.solve('aether');
    document.getElementById('mira-ok').click();
    __pf.toggleRun(); __pf.ff(4.5);
});
await page.waitForTimeout(1500);
await page.evaluate(() => { document.getElementById('toasts').textContent = ''; document.getElementById('status').textContent = ''; });
await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
console.log('wrote', path.relative(process.cwd(), OUT));
await browser.close();
