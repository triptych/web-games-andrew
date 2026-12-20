/**
 * shot-gallery.mjs — screenshot dev/gallery.html: every family's monster and every part on a neutral
 * background (and, with MIX=1, a dozen random mash-ups). Judge the parts here, not under the battle's effects.
 *
 *   node game-183/dev/shot-gallery.mjs          # → dev/shots/gallery.png (and gallery-mix.png)
 */
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8183';
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
for (const [q, name] of [['', 'gallery'], ['?mix=1', 'gallery-mix']]) {
    await page.goto(`${BASE}/game-183/dev/gallery.html${q}`);
    await page.waitForFunction(() => window.ready, null, { timeout: 30000 });
    await page.screenshot({ path: path.join(HERE, 'shots', name + '.png'), fullPage: true });
    console.log('shot', name);
}
await browser.close();
