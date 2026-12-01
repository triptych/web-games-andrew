/**
 * preview.mjs: the 1200x630 picture the Garden's Library and share links use.
 *
 *   python3 -m http.server 8156          # repo root
 *   node game-156/dev/preview.mjs [scene]   # scene: fire (default) | boss
 *
 * Sets a moment up through the debug hooks (the courier on fire on Chrome Downtown, or the boss van
 * mid-volley), waits for the models, and writes ../garden/img/games/game-156.jpg (quality 86).
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../../garden/img/games/game-156.jpg');
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8156';
const scene = process.argv[2] || 'fire';

const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
if (PKG) {
    await page.route('https://unpkg.com/**', (route) => {
        const file = path.join(PKG, new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, ''));
        if (!fs.existsSync(file)) return route.abort();
        route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
    });
}
await page.goto(`${BASE}/game-156/index.html?debug=1`);
await page.waitForFunction(() => window.__hh && __hh.models.state.loaded === 6, null, { timeout: 90000 });
await page.evaluate(([sc]) => {
    if (sc === 'boss') {
        __hh.start(5, 3); __hh.warp(1649.5); __hh.G.hearts = 99; __hh.ff(5.5); __hh.G.hearts = 3;
    } else {
        __hh.start(14, 3); __hh.ff(16);
        __hh.G.heat = 4; __hh.G.combo = 7; __hh.G.ammo = 5;
        __hh.view.shake = 0;
    }
    document.getElementById('banner').classList.remove('show');
    document.getElementById('toasts').replaceChildren();
    document.getElementById('popups').replaceChildren();
}, [scene]);
await page.waitForTimeout(1200);
await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
console.log('wrote', path.relative(process.cwd(), OUT));
await browser.close();
