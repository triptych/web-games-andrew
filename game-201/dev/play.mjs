/**
 * play.mjs: open the game with ?debug=1, run a snippet, take a screenshot.
 *   python3 -m http.server 8201     (repo root)
 *   node game-201/dev/play.mjs <name> "<js run after boot>" [waitMs] [w h] [touch]
 * window.__tm is the debug handle (see dev/README.md). `return` a value to print it. Picture: game-201/dev/shots/<name>.png
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const [name = 'shot', code = '', wait = '800', w = '1366', h = '800', touch = ''] = process.argv.slice(2);
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });
const b = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: !!touch, isMobile: !!touch })).newPage();
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${process.env.BASE ?? 'http://127.0.0.1:8201'}/game-201/index.html?debug=1`);
await page.waitForFunction(() => window.__tm);
const out = await page.evaluate(`(async () => { ${code} })()`);
if (out !== undefined) console.log(JSON.stringify(out, null, 1));
await page.waitForTimeout(+wait);
await page.screenshot({ path: path.join(HERE, 'shots', `${name}.png`) });
await b.close();
