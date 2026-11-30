/**
 * preview.mjs — the 1200×630 picture the Garden's Library and share links show: a busy moment on Neon Prime with
 * defenders out, set up through the debug hooks.  node game-153/dev/preview.mjs   (server on 8153)
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../../garden/img/games/game-153.jpg');
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
await page.goto('http://127.0.0.1:8153/game-153/index.html?debug=1');
await page.waitForFunction(() => window.__sf);
await page.evaluate(() => { __sf.start(11); __sf.ff(3 * 3600, 1, 0.1); });
await page.waitForFunction(() => __sf.G.enemies.length > 12, null, { timeout: 60000 }).catch(() => {});
await page.evaluate(() => { document.getElementById('caption').hidden = true; document.getElementById('toasts').hidden = true; });
await page.waitForTimeout(1500);
await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
console.log('wrote', OUT, await page.evaluate(() => [__sf.G.planet, __sf.G.wave, __sf.G.enemies.length]));
await browser.close();
