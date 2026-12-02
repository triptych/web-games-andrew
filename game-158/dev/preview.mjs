/**
 * preview.mjs: the 1200x630 picture the Garden's Library and share links show (garden/img/games/game-158.jpg).
 * It sets a good moment up through the debug hooks: a four-hero party mid-quest on the Door screen.
 *
 *   python3 -m http.server 8158          # repo root
 *   node game-158/dev/preview.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8158';
const OUT = path.join(HERE, '..', '..', 'garden', 'img', 'games', 'game-158.jpg');
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
await ctx.addInitScript(() => { try { localStorage.clear(); } catch { /* */ } });
const page = await ctx.newPage();
await page.goto(`${BASE}/game-158/index.html?debug=1`);
await page.waitForFunction(() => window.__cd);
await page.evaluate(async () => {
    __cd.start({ name: 'NightOwl', cls: 'knight', seed: 12 });
    const G = __cd.G;
    G.gold = 9000;
    for (let i = 0; i < 3; i++) { G.tavern[0].cost = 10; __cd.dispatch('go:inn'); __cd.S.sel = 0; __cd.dispatch('n:hire'); }
    __cd.ff(3 * 3600 + 777);
    __cd.go('door');
    for (let i = 0; i < 200 && !(G.last && G.last.foes.length >= 2 && G.last.won); i++) { __cd.ff(8); }
    __cd.ff(3);
    document.getElementById('toasts').innerHTML = '';
});
await page.waitForTimeout(500);
await page.screenshot({ path: OUT, type: 'jpeg', quality: 88 });
console.log('wrote', path.relative(process.cwd(), OUT));
await browser.close();
