/**
 * play.mjs — open the real game, run a snippet, take a screenshot. For iterating on visuals.
 *
 *   node game-162/dev/play.mjs <name> "<js run after boot>" [waitMs] [w h] [touch]
 *   node game-162/dev/play.mjs town "__sb.start(3); while (__sb.mode === 'scene') __sb.act({ t: 'scene' }); __sb.act({ t: 'create', name: 'Ash', cls: 'mage', look: 'mage_f' }); while (__sb.mode === 'scene') __sb.act({ t: 'scene' }); return __sb.mode" 800
 *   node game-162/dev/play.mjs auto "__sb.start(7); __sb.autoplay(true, 30)" 20000 390 844 touch
 *
 * The snippet runs with ?debug=1, so window.__sb is there (see dev/README.md). It is the body of
 * an async function: `return` a value to print it. Q='&x=1' adds URL parameters.
 * Screenshot: game-162/dev/shots/<name>.png.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8162';
const [name = 'shot', code = '', wait = '1000', w = '1280', h = '760', touch = ''] = process.argv.slice(2);
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });

const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const isTouch = touch === 'touch';
const page = await (await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: isTouch, isMobile: isTouch })).newPage();
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${BASE}/game-162/index.html?debug=1${process.env.Q || ''}`);
await page.waitForFunction(() => window.__sb, null, { timeout: 60000 });
if (code) {
    const out = await page.evaluate(`(async () => { ${code} })()`);
    if (out !== undefined) console.log(JSON.stringify(out, null, 1));
}
await page.waitForTimeout(+wait);
await page.screenshot({ path: path.join(HERE, 'shots', `${name}.png`) });
console.log('shot', path.join('dev/shots', `${name}.png`));
await browser.close();
