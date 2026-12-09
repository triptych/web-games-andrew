/**
 * play.mjs — open the real game, run a snippet, take a screenshot. For iterating on visuals.
 *
 *   node game-167/dev/play.mjs <name> "<js run after boot>" [waitMs] [w h] [touch]
 *   node game-167/dev/play.mjs fight "__wb.fight([['c001','c028','c137'],['c022','c064','c014']], { stage: 'castle', bot: 6 })" 4000
 *   node game-167/dev/play.mjs phone "__wb.fight([['c001'],['c002']], { bot: 5 })" 4000 844 390 touch
 *
 * The snippet runs with ?debug=1, so window.__wb is there (see dev/README.md). It is the body of an
 * async function: `return` a value to print it. Q='&fast=4' adds URL parameters. With no BASE the repo
 * is served from disk (no server needed). Screenshot: game-167/dev/shots/<name>.png.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const BASE = process.env.BASE || 'http://wb.local';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
const [name = 'shot', code = '', wait = '1000', w = '1280', h = '720', touch = ''] = process.argv.slice(2);
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });

const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const isTouch = touch === 'touch';
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: isTouch, isMobile: isTouch });
if (!process.env.BASE) {
    await ctx.route('http://wb.local/**', (r) => {
        let p = decodeURIComponent(new URL(r.request().url()).pathname);
        if (p.endsWith('/')) p += 'index.html';
        const file = path.join(ROOT, p);
        if (!file.startsWith(ROOT) || !fs.existsSync(file)) return r.fulfill({ status: 404, body: '' });
        r.fulfill({ status: 200, contentType: TYPES[path.extname(p)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
}
await ctx.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-167/index.html?debug=1${process.env.Q || ''}`);
await page.waitForFunction(() => window.__wb, null, { timeout: 30000 });
await page.waitForTimeout(300);
if (code) {
    const out = await page.evaluate(`(async () => { ${code} })()`);
    if (out !== undefined) console.log(JSON.stringify(out, null, 1));
}
await page.waitForTimeout(+wait);
await page.screenshot({ path: path.join(HERE, 'shots', `${name}.png`) });
console.log('shot', path.join('game-167/dev/shots', `${name}.png`));
await browser.close();
