/**
 * preview.mjs — the 1200×630 Garden preview: a run set up through the debug hooks (towers built, wave 4 in full swing).
 *   node game-159/dev/preview.mjs   → garden/img/games/game-159.jpg (and dev/shots/preview.png)
 *
 *   node game-159/dev/play.mjs <name> "<js run after boot>" [waitMs] [w h] [touch]
 *   node game-159/dev/play.mjs start "__nm.start(3); __nm.ff(5); return __nm.G.score" 800
 *   node game-159/dev/play.mjs phone "__nm.start(3)" 800 390 844 touch
 *
 * The snippet runs with ?debug=1, so window.__nm is there (see dev/README.md). It is the body of
 * an async function: `return` a value to print it. Q='&fast=4' adds URL parameters.
 * Screenshot: game-159/dev/shots/<name>.png.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8159';
const [w, h] = [1200, 630];
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });

const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const isTouch = false;
const page = await (await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DSF || 1), hasTouch: isTouch, isMobile: isTouch, serviceWorkers: 'block' })).newPage();
if (PKG) {
    await page.route('https://unpkg.com/**', (route) => {
        const file = path.join(PKG, new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, ''));
        if (!fs.existsSync(file)) return route.abort();
        route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
    });
}
await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-159/index.html?debug=1&fast=1`);
await page.waitForFunction(() => window.__nm, null, { timeout: 60000 });
await page.evaluate(`(async () => {
  __nm.start(7);
  const G = __nm.G;
  G.ship.inv = 99999;
  for (const [slot, kind] of [[1,'blaster'],[2,'rail'],[3,'scatter'],[4,'cryo'],[5,'arc'],[6,'mortar'],[7,'rail'],[8,'blaster']]) { G.gold = 9999; __nm.cmd({ t: 'build', slot, kind }); __nm.ff(0.05); }
  G.wave = 3; G.gold = 500;
})()`);
await page.evaluate(() => { __nm.ff(14); });
await page.waitForTimeout(1800);
await page.screenshot({ path: path.join(HERE, 'shots', 'preview.png') });
const out = path.join(HERE, '../../garden/img/games/game-159.jpg');
await page.screenshot({ path: out, type: 'jpeg', quality: 86 });
console.log('wrote', out);
await browser.close();
