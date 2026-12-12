/**
 * preview.mjs — the 1200×630 picture the Garden's Library and share links use (garden/img/games/game-172.jpg).
 * Sets up a rich hoard through the debug hooks: six painted dice in the Neon Pinball tray, a hot streak,
 * and a throw caught as the dice come to rest and the hand's banner goes up.
 *
 *   python3 -m http.server 8172    # repo root
 *   node game-172/dev/preview.mjs
 *   SHOT=mid node game-172/dev/preview.mjs     # catch the dice in the air instead
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../..');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8172';
const SHOT = process.env.SHOT ?? 'rest';
// three.js from a local copy when one is unpacked (dev/package), else from the CDN
const PKG = process.env.THREE_PKG ?? [path.join(HERE, 'package'), path.join(ROOT, 'dev/package')].find((p) => fs.existsSync(p));
const OUT = process.env.OUT ?? path.join(ROOT, 'garden/img/games/game-172.jpg');

const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => { try { localStorage.clear(); } catch { /* blocked */ } });
const page = await ctx.newPage();
if (PKG) {
    await page.route('https://unpkg.com/**', (route) => {
        const file = path.join(PKG, new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, ''));
        if (!fs.existsSync(file)) return route.abort();
        route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
    });
}
await page.goto(`${BASE}/game-172/index.html?debug=1`);
await page.waitForFunction(() => window.__cdd && __cdd.mode === 'title', null, { timeout: 60000 });
await page.evaluate(() => {
    __cdd.start(172);
    const G = __cdd.G;
    G.gold = 1e9;
    for (let i = 0; i < 3; i++) __cdd.act({ t: 'glob', id: 'cap' });
    __cdd.act({ t: 'buyTray', id: 'arcade' });
    for (const s of ['candy', 'cobalt', 'toxic', 'sunset', 'violet']) __cdd.act({ t: 'buySkin', skin: s });
    for (let i = 0; i < 3; i++) __cdd.act({ t: 'buyDie', die: 'd6' });
    for (let i = 0; i < 2; i++) __cdd.act({ t: 'buyDie', die: 'd4' });
    __cdd.act({ t: 'skin', die: 'd6', skin: 'candy' });
    __cdd.act({ t: 'skin', die: 'd4', skin: 'toxic' });
    G.gold = 4.27e6;
    G.streak = 7;
    document.getElementById('toasts').textContent = '';
});
await page.waitForTimeout(2500);                        // the tray's painting and env map load
await page.evaluate(() => { document.getElementById('toasts').textContent = ''; __cdd.throwAt(0, 0); });
if (SHOT === 'mid') await page.waitForTimeout(450);
else await page.waitForFunction(() => __cdd.seen.roll >= 1, null, { timeout: 30000, polling: 16 });
await page.waitForTimeout(SHOT === 'mid' ? 0 : 350);
await page.evaluate(() => { document.getElementById('toasts').textContent = ''; document.getElementById('subtitle').hidden = true; });
await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
console.log('wrote', path.relative(process.cwd(), OUT), 'dice', await page.evaluate(() => __cdd.G.dice.length));
await browser.close();
