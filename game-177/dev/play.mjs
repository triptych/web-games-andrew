/**
 * play.mjs — one screenshot after a snippet, for iterating on visuals.
 *
 *   python3 -m http.server 8177                       # from the REPO ROOT
 *   node game-177/dev/play.mjs "__wr.start(3); __wr.enter(0)" out.png
 *   W=390 H=844 TOUCH=1 node game-177/dev/play.mjs "__wr.start(3); __wr.ff(10)" phone.png
 *
 * The snippet runs in the page with the debug hooks (window.__wr). Message boxes it opens are answered, then the page
 * gets WAIT ms (default 700) to draw. The picture goes to dev/shots/<name>.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8177';
const [snippet = '__wr.start(1)', name = 'play.png'] = process.argv.slice(2);
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const touch = !!process.env.TOUCH;
const page = await browser.newPage({ viewport: { width: +(process.env.W || 1280), height: +(process.env.H || 760) }, hasTouch: touch, isMobile: touch, deviceScaleFactor: +(process.env.DPR || 1) });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
await page.goto(`${BASE}/game-177/index.html?debug=1&fast=${process.env.FAST || 4}`);
await page.waitForFunction(() => window.__wr && __wr.mode === 'title');
await page.evaluate(snippet);
if (!process.env.KEEPMSG) await page.evaluate(() => { for (let i = 0; i < 20 && __wr.ui.top() === 'msg'; i++) __wr.ui.msgDefault(); });
await page.waitForTimeout(+(process.env.WAIT || 700));
await page.screenshot({ path: path.join(HERE, 'shots', name) });
console.log('wrote', path.join('dev/shots', name));
await browser.close();
