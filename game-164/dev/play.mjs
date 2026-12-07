/**
 * play.mjs — open the real game, run a snippet, take a screenshot. For iterating on visuals.
 *
 *   node game-164/dev/play.mjs <name> "<js run after boot>" [waitMs] [w h] [touch]
 *   node game-164/dev/play.mjs book "__sc.start(1)" 800
 *   node game-164/dev/play.mjs auto "__sc.start(7); __sc.autoplay(true, 40)" 20000 390 844 touch
 *
 * The snippet runs with ?debug=1, so window.__sc is there (see dev/README.md). It is the body of an async function:
 * `return` a value to print it. Several snippets separated by ' ;; ' each get their own wait and screenshot
 * (<name>-1.png, <name>-2.png, ...). Files are served from disk (dev/serve.mjs) unless BASE is set.
 * Screenshots: game-164/dev/shots/<name>.png.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, serveFromDisk } from './serve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [name = 'shot', code = '', wait = '1000', w = '1440', h = '900', touch = ''] = process.argv.slice(2);
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });

const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const isTouch = touch === 'touch';
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: isTouch, isMobile: isTouch });
await serveFromDisk(ctx);
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('response', (r) => { if (r.status() >= 400) console.log(`[HTTP ${r.status()}]`, r.url()); });
await page.goto(`${BASE}/game-164/index.html?debug=1${process.env.Q || ''}`);
await page.waitForFunction(() => window.__sc, null, { timeout: 60000 });
await page.waitForTimeout(300);
const parts = code ? code.split(' ;; ') : [''];
for (let i = 0; i < parts.length; i++) {
    if (parts[i]) {
        const out = await page.evaluate(`(async () => { ${parts[i]} })()`);
        if (out !== undefined) console.log(JSON.stringify(out, null, 1));
    }
    await page.waitForTimeout(+wait);
    const file = parts.length > 1 ? `${name}-${i + 1}.png` : `${name}.png`;
    await page.screenshot({ path: path.join(HERE, 'shots', file) });
    console.log('shot', path.join('dev/shots', file));
}
await browser.close();
