/**
 * preview.mjs — the 1200×630 picture the Garden's Library and share links use: a battle on the tilt-shift
 * stage with three of the party against Hollowed foes, at full graphics.
 *
 *   python3 -m http.server 8157 &      # repo root
 *   node game-157/dev/preview.mjs      # writes garden/img/games/game-157.jpg
 *
 * PARTY=n picks how many must have joined (default 3); SEED, WAIT (ms to let the stage settle).
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(HERE, '../../dev/package')].find((p) => fs.existsSync(p));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8157';
const OUT = process.env.OUT ?? path.join(HERE, '../../garden/img/games/game-157.jpg');
const PARTY = +(process.env.PARTY ?? 3);

const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage();
if (PKG) {
    await page.route('https://unpkg.com/**', (route) => {
        const file = path.join(PKG, new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, ''));
        if (!fs.existsSync(file)) return route.abort();
        route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
    });
}
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-157/index.html?debug=1`);
await page.waitForFunction(() => window.__eb, null, { timeout: 60000 });
const info = await page.evaluate(async (n) => {
    __eb.start(+(new URLSearchParams(location.search).get('seed') || 7));
    __eb.ff(4000, (G) => G.mode === 'battle' && G.joined.length >= n && !G.battle.boss);
    return { mode: __eb.G.mode, ch: __eb.G.ch, joined: __eb.G.joined, foes: __eb.G.battle?.units.filter((u) => u.side === 'foe').map((u) => u.key) };
}, PARTY);
console.log(info);
await page.waitForFunction(() => !__eb.busy, null, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(+(process.env.WAIT ?? 6000));
await page.evaluate(() => { document.getElementById('toasts').textContent = ''; document.getElementById('command').style.visibility = 'hidden'; });
await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
console.log('wrote', path.relative(process.cwd(), OUT));
await browser.close();
