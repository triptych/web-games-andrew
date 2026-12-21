/**
 * preview.mjs — the 1200x630 Garden and share preview.
 *
 *   python3 -m http.server 8187          # repo root
 *   node game-187/dev/preview.mjs
 *
 * The party against the Chaos Lord as the goddess's Divine Intervention lands.
 * Writes dev/shots/preview.png and garden/img/games/game-187.jpg (ImageMagick `convert`).
 */
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../../garden/img/games/game-187.jpg');
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
await page.goto(`${process.env.BASE ?? 'http://127.0.0.1:8187'}/game-187/index.html?debug=1`);
await page.waitForFunction(() => window.__ag && __ag.mode === 'title');

await page.evaluate(() => {
    __ag.ready(11, 9, 400);
    __ag.G.level = 7;
    __ag.fight(['lord1'], 'chaos', 'lord');
    __ag.ui.skipDialogs();
});
await page.waitForFunction(() => { __ag.ui.skipDialogs(); return !__ag.busy && __ag.G.battle?.await !== null; }, null, { timeout: 30000, polling: 100 });
await page.evaluate(() => { __ag.ui.skipDialogs(); __ag.act({ type: 'battle', act: 'divine' }); });
// the moment the light column falls on the field
await page.waitForTimeout(1500);
const png = path.join(HERE, 'shots', 'preview.png');
await page.screenshot({ path: png });
await browser.close();
execFileSync('convert', [png, '-quality', '86', OUT]);
console.log('wrote', png, 'and', OUT);
